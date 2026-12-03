# Flight Booking Agent

An AI agent that finds flights for you, tells you whether the price looks low, and adds the weather at your destination, all in one clear answer.

## What I made

I built a **ReAct-style AI agent** in Python. ReAct means the agent works in a loop of *Reason → Act → Observe*, instead of just guessing an answer:

```
User question → Agent reasons → Agent calls a tool → Observation → Agent reasons → Final answer
```

If you ask *"I want to book a flight from Austin to Zurich on 2026-12-15"*, the agent:

1. **Searches flights** and collects the details: airline, flight numbers, departure and arrival times, duration, stops and layover cities, aircraft, cabin, baggage, wifi, refund and change rules, CO₂ emissions and price.
2. **Checks the price** of every option and says whether it is low, typical or high for that route.
3. **Looks up the weather** at the destination on the arrival day.
4. **Writes a final answer** with a recommendation (best value, fastest, most flexible) and asks if you want to proceed.

You can watch every step in the terminal (`[Agent Action]`, `[Observation]`), so you can see how the agent reached its answer.

## Why I made it

- To learn how AI agents actually work: an LLM that decides *which tool to use and when*, rather than only chatting.
- Flight search sites show prices but rarely tell you clearly if a price is good. I wanted an agent that gives the details **and** an honest opinion on the price.
- To build something with real APIs, using only free tiers and test modes, so anyone can try it at no cost.

## APIs and tools used, and why

| What | Used for | Why I chose it |
|---|---|---|
| **[Duffel API](https://duffel.com)** | Searching flight offers | Gives rich details per offer (baggage, refund and change rules, aircraft, CO₂), has instant self-serve signup, and a free **test mode**. I did not use Amadeus because its Self-Service developer portal was shut down on 17 July 2026. |
| **[Google Gemini API](https://aistudio.google.com)** (the "brain") | Deciding which tool to call and writing the final answer | It has a free tier that needs no credit card. The code talks to it through the OpenAI-compatible endpoint. |
| **[Open-Meteo](https://open-meteo.com)** | Weather at the destination | Free and needs no API key. The forecast covers about 16 days ahead. |
| **SQLite** (built into Python) | Saving the cheapest fare of every search | Duffel has no price-history endpoint, so I build my own history. Once there are about 20 searches on a route, the "low / typical / high" verdict is based on real past prices. |
| **OpenAI Python SDK** | Calling the LLM | One code path works with Gemini, Groq or Ollama just by changing the base URL, so I'm not locked into one provider. |

## How it works (project files)

| File | Purpose |
|---|---|
| `flight_agent.py` | The agent loop: sends messages to the LLM, runs the tools it asks for, feeds the results back. |
| `flight_tools_duffel.py` | The three tools (`search_flights`, `get_price_insight`, `get_destination_weather`), their schemas and the system prompt. |
| `requirements.txt` | Python dependencies. |

## How to use it

**You need:** Python 3.10 or newer, a free Duffel account and a free Gemini API key.

### 1. Install

```bash
git clone https://github.com/<your-username>/<your-repo>.git
cd <your-repo>
pip install -r requirements.txt
```

### 2. Get your keys

- **Duffel test token:** sign up at duffel.com, keep **Test mode** on, then go to *Developers → Tokens → Create token*. Test tokens start with `duffel_test_`.
- **Gemini API key:** create one in [Google AI Studio](https://aistudio.google.com).

> **Never put keys inside your code or commit them to GitHub.** This project only reads them from environment variables. If a key is ever exposed, delete it in the provider's dashboard and create a new one.

### 3. Set environment variables

**Windows (PowerShell):**

```powershell
$env:LLM_PROVIDER="gemini"
$env:GEMINI_API_KEY="your_gemini_key"
$env:DUFFEL_TOKEN="your_duffel_test_token"
$env:LLM_MODEL="gemini-3.1-flash-lite"
```

**macOS / Linux:**

```bash
export LLM_PROVIDER=gemini
export GEMINI_API_KEY="your_gemini_key"
export DUFFEL_TOKEN="your_duffel_test_token"
export LLM_MODEL="gemini-3.1-flash-lite"
```

| Variable | Required | Meaning |
|---|---|---|
| `LLM_PROVIDER` | Recommended | `gemini`, `groq` or `ollama` (the code defaults to `groq`) |
| `GEMINI_API_KEY` / `GROQ_API_KEY` | Yes, for the provider you chose | Your LLM API key (not needed for `ollama`) |
| `DUFFEL_TOKEN` | Yes | Your Duffel access token |
| `LLM_MODEL` | Recommended | The model name. Free model names change often. |

To see which Gemini models your key can use:

```bash
python -c "import os; from openai import OpenAI; c=OpenAI(base_url='https://generativelanguage.googleapis.com/v1beta/openai/', api_key=os.environ['GEMINI_API_KEY']); [print(m.id) for m in c.models.list()]"
```

Pick a name containing `flash` and drop the `models/` prefix.

### 4. Run

```bash
python flight_agent.py
```

To search a different trip, change the question at the bottom of `flight_agent.py`. Always include a date in `YYYY-MM-DD` format.

## Things to know

- **Test mode uses simulated airlines and prices.** Results such as "Duffel Airways" are fake, and no real money or bookings are involved.
- **The price verdict is honest about its limits.** With little history, the agent says the basis is weak and compares only against the other offers from the same search. Delete `price_history.db` before using live data, so test prices don't skew the results.
- **Free tiers have limits.** A `503` error means the model is busy, so retry or try another model. A `429` means you hit a rate limit.
- **Free models are less reliable than paid ones** at following multi-step instructions, so check the final answer against the raw tool output.

## Roadmap

- [ ] Chat loop with conversation memory
- [ ] `book_flight` tool with an explicit confirmation step (test mode first)
- [ ] Web interface in TypeScript
- [ ] Round trips and multiple passengers

## License

Add a license of your choice (for example MIT) before sharing publicly.