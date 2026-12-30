
import os
import time
import json


from dotenv import load_dotenv

load_dotenv()  # must run BEFORE the imports below: they read the keys at import time

import requests
from fastapi import Depends, FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from auth import chat_user
from flight_agent import client, MODEL, OAI_TOOLS
from flight_tools_duffel import (
    HEADERS, SYSTEM, TOOL_FUNCS, get_price_insight, search_flights,
)

ORIGINS = ["http://localhost:5173"] + [
    o.strip() for o in os.environ.get("FRONTEND_ORIGIN", "").split(",") if o.strip()
]

_rates: dict[str, tuple[float, float]] = {}  # currency -> (rate to INR, fetched_at)


def rate_to_inr(currency: str):
    """Cached currency -> INR rate (refreshed hourly). None if unavailable."""
    currency = (currency or "").upper()
    if currency == "INR":
        return 1.0
    hit = _rates.get(currency)
    if hit and time.time() - hit[1] < 3600:
        return hit[0]
    for url, params in [
        ("https://api.frankfurter.dev/v1/latest", {"base": currency, "symbols": "INR"}),
        (f"https://api.frankfurter.dev/v2/rate/{currency.lower()}/inr", None),
    ]:
        try:
            data = requests.get(url, params=params, timeout=8).json()
            rate = (data.get("rates") or {}).get("INR") or data.get("rate")
            if rate:
                _rates[currency] = (float(rate), time.time())
                return float(rate)
        except Exception:
            continue
    return hit[0] if hit else None


def add_inr(flights):
    """Add an approximate rupee price (price_inr) to each flight."""
    if isinstance(flights, list):
        for f in flights:
            rate = rate_to_inr(f.get("currency"))
            if rate:
                f["price_inr"] = round(f["price"] * rate)
    return flights


_search = TOOL_FUNCS["search_flights"]
TOOL_FUNCS["search_flights"] = lambda **kw: add_inr(_search(**kw))  # chat searches get ₹ too

app = FastAPI(title="Flight Agent API")
app.add_middleware(
    CORSMiddleware,
    allow_origins=ORIGINS,
    allow_methods=["*"],
    allow_headers=["*"],
)


class Msg(BaseModel):
    role: str
    content: str


class ChatRequest(BaseModel):
    message: str
    history: list[Msg] = []
    context: dict | None = None  # the search the user just ran


FALLBACK_MODELS = [m.strip() for m in os.getenv("AI_FALLBACK_MODELS", "").split(",") if m.strip()]

def _llm(messages):
    """Call the LLM; if a model is overloaded (503/429), retry briefly, then try the next model."""
    models = [MODEL] + [m for m in FALLBACK_MODELS if m != MODEL]
    last = None
    for model in models:
        for attempt in range(2):
            try:
                return client.chat.completions.create(
                    model=model, messages=messages, tools=OAI_TOOLS,
                    tool_choice="auto", max_tokens=2000,
                )
            except Exception as e:
                last = e
                if "503" not in str(e) and "429" not in str(e):
                    raise
                time.sleep(1.5 * (attempt + 1))
    raise last


@app.get("/health")
def health():
    return {"ok": True}


@app.post("/chat")
def chat(req: ChatRequest, uid: str = Depends(chat_user)):
    messages = [{"role": "system", "content": SYSTEM}]
    if req.context:
        messages.append({"role": "system", "content":
            "The user just searched on the website. Use these results instead of "
            "searching again, unless they ask about a different trip. Reply in plain "
            "text with short lines and no markdown tables. Quote prices in both the "
            "original currency and Indian rupees (price_inr, approximate).\n"
            + json.dumps(req.context)[:12000]})
        
    messages += [{"role": m.role, "content": m.content}
                 for m in req.history if m.role in ("user", "assistant")]
    messages.append({"role": "user", "content": req.message})
    used: list[str] = []
    try:
        for _ in range(10):
            msg = _llm(messages).choices[0].message
            if not msg.tool_calls:
                return {"reply": msg.content or "", "tools_used": used}

            calls = []
            for tc in msg.tool_calls:
                item = {"id": tc.id, "type": "function",
                        "function": {"name": tc.function.name,
                                     "arguments": tc.function.arguments}}
                extra = (tc.model_extra or {}).get("extra_content")  # Gemini thought_signature
                if extra:
                    item["extra_content"] = extra
                calls.append(item)
            messages.append({"role": "assistant", "content": msg.content or "",
                             "tool_calls": calls})

            for tc in msg.tool_calls:
                try:
                    args = json.loads(tc.function.arguments or "{}")
                    result = TOOL_FUNCS[tc.function.name](**args)
                except Exception as e:  # let the model see the error and recover
                    result = {"error": str(e)}
                used.append(tc.function.name)
                messages.append({"role": "tool", "tool_call_id": tc.id,
                                 "content": json.dumps(result)})
    except Exception as e:
        busy = "503" in str(e) or "429" in str(e)
        raise HTTPException(
            status_code=503 if busy else 502,
            detail="The AI is very busy right now. Please try again in a minute." if busy else f"AI service error: {e}",
        )
    return {"reply": "I couldn't finish that request. Please try again.", "tools_used": used}


@app.get("/flights/search")
def flights(
    origin: str = Query(..., min_length=3, max_length=3),
    destination: str = Query(..., min_length=3, max_length=3),
    date: str = Query(..., description="YYYY-MM-DD"),
    adults: int = Query(1, ge=1, le=9),
    cabin: str = "economy",
):
    try:
        result = search_flights(origin, destination, date, cabin_class=cabin, adults=adults)
    except requests.RequestException as e:
        raise HTTPException(status_code=502, detail=f"Flight provider unreachable: {e}")
    if isinstance(result, dict) and "error" in result:
        raise HTTPException(status_code=502, detail=result["error"])
    add_inr(result)
    cheapest = min((f["price"] for f in result), default=0)
    for f in result:
        f["price_insight"] = get_price_insight(
            origin, destination, f["price"], cheapest, f["currency"], cabin, adults)
    return result


@app.get("/locations")
def locations(query: str = Query(..., min_length=2)):
    try:
        r = requests.get("https://api.duffel.com/places/suggestions",
                         params={"query": query}, headers=HEADERS, timeout=15)
    except requests.RequestException as e:
        raise HTTPException(status_code=502, detail=f"Airport lookup failed: {e}")
    if r.status_code >= 400:
        raise HTTPException(status_code=502, detail=r.text[:200])
    out = []
    for p in r.json().get("data", []):
        if p.get("iata_code"):
            out.append({"iata": p["iata_code"], "name": p.get("name"),
                        "city": p.get("city_name") or p.get("name"),
                        "country": p.get("iata_country_code"), "type": p.get("type")})
    return out[:8]