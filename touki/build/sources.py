"""Téléchargement des sources publiques. Chaque fonction renvoie des données brutes ou lève une exception."""

from __future__ import annotations

import csv
import io
import time

import httpx

PASSPORT_CSV = "https://raw.githubusercontent.com/ilyankou/passport-index-dataset/master/passport-index-tidy-iso2.csv"
COUNTRIES_JSON = "https://raw.githubusercontent.com/mledoze/countries/master/countries.json"
AIRPORTS_JSON = "https://raw.githubusercontent.com/mwgg/Airports/master/airports.json"
ADVISORIES_JSON = "https://cadataapi.state.gov/api/TravelAdvisories"
ADVISORIES_PAGE = "https://travel.state.gov/en/international-travel/travel-advisories.html"
WORLD_BANK_PLI = "https://api.worldbank.org/v2/country/all/indicator/PA.NUS.PPPC.RF?format=json&mrnev=1&per_page=400"
OPEN_METEO_ARCHIVE = "https://archive-api.open-meteo.com/v1/archive"

HEADERS = {"User-Agent": "TOUKI/1.0 (projet etudiant ; https://github.com/Khadimrass/touki)"}


def client() -> httpx.Client:
    return httpx.Client(headers=HEADERS, timeout=60, follow_redirects=True)


def passport_requirements(c: httpx.Client) -> list[dict]:
    r = c.get(PASSPORT_CSV)
    r.raise_for_status()
    return list(csv.DictReader(io.StringIO(r.text)))


def countries(c: httpx.Client) -> list[dict]:
    r = c.get(COUNTRIES_JSON)
    r.raise_for_status()
    return r.json()


def airports(c: httpx.Client) -> dict:
    r = c.get(AIRPORTS_JSON)
    r.raise_for_status()
    return r.json()


def advisories(c: httpx.Client) -> list[dict]:
    r = c.get(ADVISORIES_JSON, headers={"Accept": "application/json"})
    r.raise_for_status()
    data = r.json()
    if isinstance(data, dict):
        data = data.get("data") or data.get("value") or data.get("items") or []
    return data


def price_levels(c: httpx.Client) -> list[dict]:
    r = c.get(WORLD_BANK_PLI)
    r.raise_for_status()
    payload = r.json()
    return payload[1] if isinstance(payload, list) and len(payload) > 1 and payload[1] else []


def climate(c: httpx.Client, points: list[tuple[float, float]], start: str, end: str, pause: float = 35.0) -> list[dict]:
    """Relevés quotidiens (maximale, pluie) pour plusieurs points, par lots de 10 (quota gratuit d'Open-Meteo)."""
    out: list[dict] = []
    for k in range(0, len(points), 10):
        batch = points[k : k + 10]
        params = {
            "latitude": ",".join(f"{lat:.3f}" for lat, _ in batch),
            "longitude": ",".join(f"{lon:.3f}" for _, lon in batch),
            "start_date": start,
            "end_date": end,
            "daily": "temperature_2m_max,precipitation_sum",
            "timezone": "GMT",
        }
        for attempt in range(4):
            r = c.get(OPEN_METEO_ARCHIVE, params=params)
            if r.status_code == 429 and attempt < 3:
                time.sleep(65)
                continue
            r.raise_for_status()
            break
        data = r.json()
        out.extend(data if isinstance(data, list) else [data])
        if k + 10 < len(points):
            time.sleep(pause)
    return out
