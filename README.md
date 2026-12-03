# Flight Booking Agent

An AI agent that searches real flight offers, tells you whether the price looks low, and adds destination weather, all in one answer. It follows the **ReAct** pattern (Reason → Act → Observe → repeat):

```
User question → Agent reasons → Agent calls a tool → Observation → Agent reasons → Final answer
```

## What it does

For a request like *"I want to book a flight from Austin to Zurich on 2026-12-15"* the agent:

1. **Searches flights** through the [Duffel API](https://duffel.com) and collects airline, flight numbers, times, duration, stops, aircraft, cabin, baggage, wifi, refund/change rules, CO₂ and price.
2. **Checks the price** for every offer: low / typical / high, based on your own saved search history. With little history it says so and compares against the other offers from the same search.
3. **Fetches the weather** for the arrival day from [Open-Meteo](https://open-meteo.com) (free, no key, forecast about 16 days ahead).
4. **Writes a final answer** with a recommendation (best value, fastest, most flexible).

## Project structure

| File | Purpose |
|---|---|
| `flight_agent.py` | The agent loop. Talks to the LLM and runs the tools. |
| `flight_tools_duffel.py` | The three tools, their schemas and the system prompt. |
| `requirements.txt` | Python dependencies. |

## Setup

**Requirements:** Python 3.10 or newer.

```bash
git clone https://github.com/<your-username>/<your-repo>.git
cd <your-repo>
pip install -r requirements.txt
```

### Get your keys

- **Duffel test token:** sign up at duffel.com, keep **Test mode** on, then go to *Developers → Tokens → Create token*. Test tokens start with `duffel_test_`.
- **Gemini API key (free tier):** create one in [Google AI Studio](https://aistudio.google.com).

> **Never commit keys.** The code only reads them from environment variables. If a key is ever exposed, delete it in the provider's dashboard and create a new one.

### Set environment variables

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
| `LLM_PROVIDER` | No (default `groq` in code) | `gemini`, `groq` or `ollama` |
| `GEMINI_API_KEY` / `GROQ_API_KEY` | Yes, for the chosen provider | Your LLM API key (not needed for `ollama`) |
| `DUFFEL_TOKEN` | Yes | Duffel access token |
| `LLM_MODEL` | Recommended | Overrides the default model name |

Free model names change often. To list the models your Gemini key can use:

```bash
python -c "import os; from openai import OpenAI; c=OpenAI(base_url='https://generativelanguage.googleapis.com/v1beta/openai/', api_key=os.environ['GEMINI_API_KEY']); [print(m.id) for m in c.models.list()]"
```

Pick a name containing `flash` and drop the `models/` prefix.

### Run

```bash
python flight_agent.py
```

You will see each step printed: `[Agent Action]`, `[Observation]`, then the final answer.

## Good to know

- **Test mode uses simulated airlines and prices.** Results such as "Duffel Airways" are fake. No real money or bookings are involved.
- **Price history** is saved in a local `price_history.db` (ignored by git). The "low / typical / high" verdict becomes meaningful after roughly 20 searches on a route. Delete the file before switching to live data so test prices don't skew the results.
- **Free tiers have limits.** A `503` means the model is busy, so retry or try another model. A `429` means you hit a rate limit.
- **Free models are less reliable than paid ones** at following multi-step tool instructions. Always check the answer against the raw tool output.

## Roadmap

- [ ] Chat loop with conversation memory
- [ ] `book_flight` tool with an explicit confirmation step (test mode first)
- [ ] Web interface (TypeScript)
- [ ] Round trips and multiple passengers

## License

Add a license of your choice (for example MIT) before sharing publicly.