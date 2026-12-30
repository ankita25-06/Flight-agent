import os
import re
import sqlite3
from datetime import date as _date, datetime, timezone

import requests

DUFFEL_URL = "https://api.duffel.com/air/offer_requests"

HEADERS = {
    "Authorization" : f"Bearer {os.environ.get('DUFFEL_TOKEN',' ')}",
    "Duffel-Version" : "v2",
    "Accept" : "application/json",
    "Content-Type" : "application/json",
}

#price history
DB_PATH = "/tmp/price_history.db" if os.environ.get("VERCEL") else "price_history.db"
db = sqlite3.connect(DB_PATH, check_same_thread=False)
db.execute("CREATE TABLE IF NOT EXISTS prices (route TEXT, price REAL, currency TEXT, seen_at TEXT)")
# Older databases lack these columns. Their old rows stay NULL and are ignored.
_cols = {row[1] for row in db.execute("PRAGMA table_info(prices)")}
for _name, _type in (("cabin", "TEXT"), ("adults", "INTEGER")):
    if _name not in _cols:
        db.execute(f"ALTER TABLE prices ADD COLUMN {_name} {_type}")
db.commit()
_last_search_prices: list[float] = []


def _fmt_duration(iso: str | None) -> str | None:
    """'PT14H25M' -> '14h 25m'"""
    m = re.match(r"P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?", iso or "")
    if not m:
        return None
    d, h, mi = (int(x or 0) for x in m.groups())
    return f"{d * 24 + h}h {mi}m"

#Tool 1 : Flight Search -> rich details per offer

def search_flights(origin, destination, date, cabin_class="economy", adults=1):
    body = {"data": {
        "slices": [{"origin": origin.upper(), "destination": destination.upper(),
                    "departure_date": date}],
        "passengers": [{"type": "adult"} for _ in range(adults)],
        "cabin_class": cabin_class,
    }}
    r = requests.post(DUFFEL_URL, params={"return_offers": "true"},
                      headers=HEADERS, json=body, timeout=45)
    if r.status_code >= 400:
        return {"error": r.text[:300]}

    offers = r.json()["data"]["offers"]
    offers.sort(key=lambda o: float(o["total_amount"]))
    results = []
    for o in offers[:6]:
        sl = o["slices"][0]
        segs = sl["segments"]
        seg_pax = (segs[0].get("passengers") or [{}])[0]
        cond = o.get("conditions") or {}

        def allowed(key):
            return (cond.get(key) or {}).get("allowed")

        results.append({
            "id": o["id"],
            "airline": o["owner"]["name"],
            "flight_numbers": [s["marketing_carrier"]["iata_code"] + s["marketing_carrier_flight_number"]
                               for s in segs],
            "depart": segs[0]["departing_at"],
            "arrive": segs[-1]["arriving_at"],
            "duration": _fmt_duration(sl.get("duration")),
            "stops": len(segs) - 1,
            "via": [s["destination"]["iata_code"] for s in segs[:-1]],
            "aircraft": [(s.get("aircraft") or {}).get("name") for s in segs],
            "cabin": seg_pax.get("cabin_class_marketing_name"),
            "baggage": {b["type"]: b["quantity"] for b in seg_pax.get("baggages", [])},
            "wifi": ((seg_pax.get("cabin") or {}).get("amenities") or {}).get("wifi", {}).get("available"),
            "refundable": allowed("refund_before_departure"),
            "changeable": allowed("change_before_departure"),
            "co2_kg": o.get("total_emissions_kg"),
            "price": float(o["total_amount"]),
            "currency": o["total_currency"],
            "offer_expires": o.get("expires_at"),
        })

    if results:
        _last_search_prices[:] = [x["price"] for x in results]
        cheapest = results[0]
        db.execute("INSERT INTO prices (route, price, currency, seen_at, cabin, adults) "
                   "VALUES (?,?,?,?,?,?)",
                   (f"{origin.upper()}-{destination.upper()}", cheapest["price"],
                    cheapest["currency"], datetime.now(timezone.utc).isoformat(),
                    cabin_class, adults))
        db.commit()
    return results

#Tool 2 : Price verdict
def get_price_insight(origin, destination, price, currency, cabin_class="economy", adults=1):
    """History holds only the CHEAPEST fare of each search, so only a search's cheapest
    offer is judged against it. Other offers are compared with today's cheapest."""
    route = f"{origin.upper()}-{destination.upper()}"
    lo = min(_last_search_prices) if _last_search_prices else None

    if lo is not None and price > lo:
        gap = round((price - lo) / lo * 100, 1)
        return {"verdict": f"{gap}% above today's cheapest option",
                "basis": "compared with the cheapest offer in this search"}

    hist = [row[0] for row in db.execute(
        "SELECT price FROM prices WHERE route=? AND currency=? AND cabin=? AND adults=?",
        (route, currency, cabin_class, adults))]

    if len(hist) >= 20:
        cheaper = sum(p < price for p in hist)
        same = sum(p == price for p in hist)
        pct = (cheaper + same / 2) / len(hist) * 100  # ties count as half
        verdict = "LOW - good deal" if pct <= 25 else "HIGH" if pct >= 75 else "TYPICAL"
        avg = sum(hist) / len(hist)
        return {"verdict": verdict,
                "basis": f"cheapest fares from {len(hist)} searches on this route, "
                         "same cabin and passenger count",
                "route_average": round(avg, 2),
                "vs_average_percent": round((price - avg) / avg * 100, 1)}

    if lo is not None:
        return {"verdict": "CHEAPEST of today's options",
                "basis": f"only {len(hist)} comparable searches - too few to call it low or high"}
    return {"verdict": "unknown", "basis": "not enough comparable history"}


#Tool 3 : Destination Weather
def get_destination_weather(city, date):
    g = requests.get("https://geocoding-api.open-meteo.com/v1/search",
                     params={"name": city, "count": 1}, timeout=15).json()
    if not g.get("results"):
        return {"error": "city not found"}
    p = g["results"][0]
    w = requests.get("https://api.open-meteo.com/v1/forecast", params={
        "latitude": p["latitude"], "longitude": p["longitude"],
        "daily": "temperature_2m_max,temperature_2m_min,precipitation_sum",
        "timezone": "auto", "start_date": date, "end_date": date}, timeout=15).json()
    if "daily" not in w:
        return {"note": "Forecast not available for that date (only ~16 days ahead)"}
    d = w["daily"]
    return {"city": p["name"], "date": date, "max_c": d["temperature_2m_max"][0],
            "min_c": d["temperature_2m_min"][0], "rain_mm": d["precipitation_sum"][0]}


TOOL_FUNCS = {
    "search_flights": search_flights,
    "get_price_insight": get_price_insight,
    "get_destination_weather": get_destination_weather,
}

TOOLS = [
    {"name": "search_flights",
     "description": "Search real flight offers (cheapest first). Use IATA airport codes. Date is required.",
     "input_schema": {"type": "object", "properties": {
         "origin": {"type": "string"}, "destination": {"type": "string"},
         "date": {"type": "string", "description": "YYYY-MM-DD"},
         "cabin_class": {"type": "string", "enum": ["economy", "premium_economy", "business", "first"]},
         "adults": {"type": "integer"}},
         "required": ["origin", "destination", "date"]}},
    {"name": "get_price_insight",
     "description": "Say whether a flight price is low/typical/high for the route. Call for each offer.",
     "input_schema": {"type": "object", "properties": {
         "origin": {"type": "string"}, "destination": {"type": "string"},
         "price": {"type": "number"},
         "currency": {"type": "string"},
         "cabin_class": {"type": "string", "enum": ["economy", "premium_economy", "business", "first"]},
         "adults": {"type": "integer"}},
         "required": ["origin", "destination", "price", "currency", "cabin_class", "adults"]}},
    {"name": "get_destination_weather",
     "description": "Weather forecast for the destination city on the arrival date.",
     "input_schema": {"type": "object", "properties": {
         "city": {"type": "string"}, "date": {"type": "string", "description": "YYYY-MM-DD"}},
         "required": ["city", "date"]}},
]

SYSTEM = f"""You are a flight booking assistant. Today is {_date.today().isoformat()}.
If the user has not given a travel date, ask for it before searching.
Work step by step and briefly state your reasoning before each tool call.
1. Search flights. 2. Call get_price_insight for EVERY offer. 3. Call get_destination_weather
for the arrival date.
Final answer, per option: airline + flight numbers, depart/arrive, duration, stops and via
cities, aircraft, cabin, baggage, wifi, refundable/changeable, CO2, price + currency, and the
price verdict with its basis. If the verdict basis is weak (little history), say so plainly.
Finish with a clear recommendation (best value / fastest / most flexible) plus the weather
note, then ask whether to proceed. Never invent data - use tool results only."""

# --- trip planning tools (nearby places, cab/bus/train) ---
from trip_tools import TRIP_TOOLS, TRIP_FUNCS, TRIP_SYSTEM  # noqa: E402

TOOLS += TRIP_TOOLS
TOOL_FUNCS.update(TRIP_FUNCS)
SYSTEM += TRIP_SYSTEM