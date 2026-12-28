"""Prix des vols (Google Flights via SerpApi), à la demande, pour une destination à la fois.

Offre gratuite de SerpApi : 250 recherches par mois. Cache de 6 heures et plafond quotidien.
"""

from __future__ import annotations

import os
import time
from datetime import date

import httpx

from .langue import t

API_URL = "https://serpapi.com/search.json"
CACHE_SECONDS = 6 * 3600
DAILY_LIMIT = int(os.environ.get("FLIGHTS_DAILY_LIMIT", "10"))
_cache: dict[str, tuple[float, dict]] = {}
_daily: dict[str, int] = {}


class FlightsError(Exception):
    pass


def available() -> bool:
    return bool(os.environ.get("SERPAPI_API_KEY"))


def parse(data: dict) -> list[dict]:
    if data.get("error"):
        raise FlightsError(f"Google Flights : {data['error']}")
    offers = []
    for o in (data.get("best_flights") or []) + (data.get("other_flights") or []):
        legs = o.get("flights") or []
        if o.get("price") is None or not legs:
            continue
        offers.append(
            {
                "price": float(o["price"]),
                "airlines": sorted({f.get("airline") for f in legs if f.get("airline")}),
                "stops": [lay.get("id") for lay in o.get("layovers") or [] if lay.get("id")],
                "duration_min": o.get("total_duration"),
                "departure": (legs[0].get("departure_airport") or {}).get("time"),
            }
        )
    offers.sort(key=lambda x: x["price"])
    return offers


async def search(origin: str, destination: str, outbound: str, inbound: str | None, currency: str) -> dict:
    for d in filter(None, [outbound, inbound]):
        if date.fromisoformat(d) < date.today():
            raise FlightsError(t(f"La date {d} est passée.", f"The date {d} is in the past."))
    key = f"{origin}-{destination}-{outbound}-{inbound}-{currency}"
    hit = _cache.get(key)
    if hit and time.time() - hit[0] < CACHE_SECONDS:
        return hit[1]
    if not available():
        raise FlightsError(t("La recherche de vols n'est pas configurée sur ce serveur.", "Flight search is not set up on this server."))
    today = date.today().isoformat()
    if _daily.get(today, 0) >= DAILY_LIMIT:
        raise FlightsError(
            t(
                "Limite quotidienne de recherches de vols atteinte (quota gratuit). Réessaie demain.",
                "Daily limit of flight searches reached (free quota). Try again tomorrow.",
            )
        )
    params = {
        "engine": "google_flights",
        "departure_id": origin,
        "arrival_id": destination,
        "outbound_date": outbound,
        "type": "1" if inbound else "2",
        "currency": currency,
        "hl": t("fr", "en"),
        "api_key": os.environ["SERPAPI_API_KEY"],
    }
    if inbound:
        params["return_date"] = inbound
    async with httpx.AsyncClient(timeout=90) as client:
        resp = await client.get(API_URL, params=params)
    _daily[today] = _daily.get(today, 0) + 1
    if resp.status_code == 429:
        raise FlightsError(t("Quota de recherches de vols épuisé pour ce mois.", "Flight search quota used up for this month."))
    if resp.status_code >= 400:
        raise FlightsError(
            t(f"Google Flights n'a pas répondu ({resp.status_code}).", f"Google Flights did not answer ({resp.status_code}).")
        )
    offers = parse(resp.json())
    result = {
        "origin": origin,
        "destination": destination,
        "outbound": outbound,
        "inbound": inbound,
        "currency": currency,
        "offers": offers[:5],
    }
    _cache[key] = (time.time(), result)
    return result
