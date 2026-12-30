# Redeye: AI flight agent

A web app that searches flights, says how each price compares, and helps plan trips with an AI agent.

Live: https://redeye-flights.vercel.app

## Features

- Flight search with price (and approximate INR), duration, stops, baggage, refund and change rules, and CO₂
- Sorting by price, duration, stops or departure time
- A price verdict for each offer
- AI chat about your search results
- Trip planner: nearby places and rough cab, bus or train options
- Email and Google sign-in (Firebase)

## How it works

```
React app ──> FastAPI ──> Duffel (flights)
                 │──────> Gemini (chooses and calls tools)
                 │──────> Open-Meteo, Wikipedia, Frankfurter (weather, places, exchange rates)
                 └──────> Postgres or SQLite (price history, rate limit)
```

In `/chat`, the model asks for a tool, the server runs it and returns the result, and this repeats for up to 10 steps until the model answers.

| Tool | What it does |
|---|---|
| `search_flights` | Searches Duffel offers |
| `get_price_insight` | Compares a price |
| `get_destination_weather` | Forecast for the arrival date |
| `nearby_places` | Places within 10 km, from Wikipedia |
| `get_ground_transport` | Estimated distance and time by cab, bus or train |

## Price verdict

Each search saves its cheapest fare. A search's cheapest offer is rated LOW, TYPICAL or HIGH against past searches with the same route, currency, cabin and passenger count, once there are at least 20. Other offers show how far they are above the cheapest.

## Run locally

You need Python 3.10+, Node 20.19+ or 22.12+, and keys for Duffel (test mode), Gemini and Firebase.

`.env` in the project root:

```
LLM_PROVIDER=gemini
GEMINI_API_KEY=
DUFFEL_TOKEN=
FIREBASE_PROJECT_ID=
# Optional. Remove the # to use a line.
# Needed if the frontend is not on http://localhost:5173
# FRONTEND_ORIGIN=
# Postgres. Without it, a local SQLite file is used.
# DATABASE_URL=
# LLM_MODEL=
# AI_FALLBACK_MODELS=model-a,model-b
```

`flight-frontend/.env.local`:

```
VITE_API_URL=http://localhost:8000
VITE_FIREBASE_API_KEY=
VITE_FIREBASE_AUTH_DOMAIN=
VITE_FIREBASE_PROJECT_ID=
VITE_FIREBASE_APP_ID=
# Optional: Apps Script URL that logs sign-ins (src/Code.gs)
# VITE_SHEET_URL=
```

Backend:

```bash
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
uvicorn server:app --reload --port 8000
```

Frontend, in a second terminal:

```bash
cd flight-frontend
npm install
npm run dev
```

In GitHub Codespaces, use the forwarded `app.github.dev` addresses for `VITE_API_URL` and `FRONTEND_ORIGIN`, make port 8000 public, and add the frontend domain to Firebase's authorized domains.

## Tests

```bash
pip install -r requirements-dev.txt
pytest
```

The tests cover the price verdict, `/chat` login and the rate limit. They run offline.

## API

| Endpoint | Login | Purpose |
|---|---|---|
| `GET /health` | No | Health check |
| `GET /locations` | No | Airport and city suggestions |
| `GET /flights/search` | No | Flight offers with price verdicts |
| `POST /chat` | Yes, 20 per minute per user | AI agent |

## Limitations

- Duffel test mode: prices and offers are not real, and nothing can be booked.
- The verdict ignores travel date and days until departure, and repeated searches all count.
- `/flights/search` and `/locations` are open and not rate limited.
- Chat message size is not capped.
- Ground transport figures are estimates, not timetables.
