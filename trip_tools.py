"""
Trip-planning tools for the flight agent.

- nearby_places:        real places near a city/town (Wikipedia geosearch, free, no key)
- get_ground_transport: how to get between two places by cab / bus / train, with rough
                        distance and time (estimated from coordinates, not live data)

Wired into the agent at the bottom of flight_tools_duffel.py.
"""
import math

import requests

UA = {"User-Agent": "RedeyeFlights/1.0 (student project)"}


def _geocode(place, country_code=None):
    params = {"name": place, "count": 1}
    if country_code:
        params["countryCode"] = country_code.upper()
    r = requests.get("https://geocoding-api.open-meteo.com/v1/search",
                     params=params, timeout=15).json()
    return (r.get("results") or [None])[0]


def _km(a, b):
    """Straight-line distance in km (haversine)."""
    la1, lo1, la2, lo2 = map(math.radians,
                             (a["latitude"], a["longitude"], b["latitude"], b["longitude"]))
    h = math.sin((la2 - la1) / 2) ** 2 + math.cos(la1) * math.cos(la2) * math.sin((lo2 - lo1) / 2) ** 2
    return 6371 * 2 * math.asin(math.sqrt(h))


def _hm(hours):
    m = round(hours * 60)
    return f"{m // 60}h {m % 60}m" if m >= 60 else f"{m} min"


def get_ground_transport(from_place, to_place, country_code=None):
    a, b = _geocode(from_place, country_code), _geocode(to_place, country_code)
    if not a or not b:
        return {"error": "Could not find one of the places. Try just the town name."}

    straight = _km(a, b)
    road = straight * 1.3  # roads are rarely straight
    if road <= 25:
        opts = [("cab / auto / bike taxi", road / 25), ("local bus", road / 18)]
    elif road <= 250:
        opts = [("cab", road / 45), ("bus", road / 35)]
        if road > 60:
            opts.append(("train (if a line connects them)", road / 50))
    elif road <= 800:
        opts = [("train", road / 50), ("bus (often overnight)", road / 40),
                ("cab (long and costly)", road / 45)]
        if road > 500:
            opts.append(("flight", None))
    else:
        opts = [("flight", None)]
        if road < 3000:
            opts.append(("train (very long)", road / 50))

    if a.get("country_code") == "IN" and b.get("country_code") == "IN":
        book = {"cab": "Ola, Uber or Rapido",
                "bus": "redBus, or the state transport bus service",
                "train": "IRCTC (website or app)"}
    else:
        book = {"cab": "a local taxi or ride-hailing app (for example Uber where available)",
                "bus": "the local bus or coach operator",
                "train": "the national rail operator's website",
                "compare": "rome2rio.com to compare every option"}

    return {
        "from": a["name"], "to": b["name"],
        "straight_line_km": round(straight), "approx_road_km": round(road),
        "options": [{"mode": m, "approx_time": _hm(h) if h else "check flight times"}
                    for m, h in opts],
        "book_with": book,
        "note": "Distances and times are rough estimates. Check the app for live fares and "
                "timings. The assistant cannot book these for the user.",
    }


def nearby_places(place, country_code=None, radius_km=10):
    p = _geocode(place, country_code)
    if not p:
        return {"error": "Could not find that place. Try just the town name."}
    radius = int(min(max(float(radius_km), 1), 10) * 1000)  # Wikipedia allows up to 10 km
    r = requests.get("https://en.wikipedia.org/w/api.php", params={
        "action": "query", "list": "geosearch", "format": "json",
        "gscoord": f"{p['latitude']}|{p['longitude']}",
        "gsradius": radius, "gslimit": 15}, headers=UA, timeout=15).json()
    items = r.get("query", {}).get("geosearch", [])
    return {
        "around": p["name"], "radius_km": radius // 1000,
        "places": [{"name": i["title"], "distance_km": round(i["dist"] / 1000, 1)} for i in items],
        "note": "From Wikipedia. Not every entry is a tourist attraction, so pick the notable ones.",
    }


TRIP_FUNCS = {"nearby_places": nearby_places, "get_ground_transport": get_ground_transport}

TRIP_TOOLS = [
    {"name": "nearby_places",
     "description": "Real places within 10 km of a city or town (from Wikipedia). "
                    "Use it to suggest what to visit.",
     "input_schema": {"type": "object", "properties": {
         "place": {"type": "string", "description": "Town or city name only, e.g. 'Puri'"},
         "country_code": {"type": "string", "description": "Optional 2-letter code, e.g. 'IN'"},
         "radius_km": {"type": "number", "description": "1 to 10, default 10"}},
         "required": ["place"]}},
    {"name": "get_ground_transport",
     "description": "Rough distance, travel time and options (cab, bus, train) between two "
                    "places, plus where to book. Use it whenever you suggest a place that "
                    "needs travelling to.",
     "input_schema": {"type": "object", "properties": {
         "from_place": {"type": "string", "description": "Town or city name only"},
         "to_place": {"type": "string", "description": "Town or city name only"},
         "country_code": {"type": "string", "description": "Optional 2-letter code, e.g. 'IN'"}},
         "required": ["from_place", "to_place"]}},
]

TRIP_SYSTEM = """

Trip planning: if the user asks to plan a holiday or asks about visiting a place, do not list
flight options unless they ask for flights. Give a short day-by-day plan (Day 1, Day 2, ...),
using nearby_places for real places near the destination.
Whenever you suggest a place that is a short trip from a city or airport (a day trip or a nearby
town), tell the user they can reach it by cab or bus (train for longer distances). Use
get_ground_transport for the approximate distance and time, and name where to book (for India:
Ola, Uber, Rapido, redBus, IRCTC). You cannot book anything yourself, so say "you can book on ...".
Times are approximate and fares are not available, so tell them to check the app for the live fare.
Present places as suggestions, and mention weather when relevant (get_destination_weather).
Reply in plain text only: no markdown symbols and no tables."""