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


WORLD_BANK = "https://api.worldbank.org/v2/country/all/indicator/{ind}"


def world_bank(c: httpx.Client, indicator: str, years: str = "2015:2025") -> list[dict]:
    """Toutes les valeurs d'un indicateur de la Banque mondiale, toutes pages confondues."""
    rows: list[dict] = []
    page, pages = 1, 1
    while page <= pages:
        r = c.get(WORLD_BANK.format(ind=indicator), params={"format": "json", "date": years, "per_page": 20000, "page": page})
        r.raise_for_status()
        payload = r.json()
        if not isinstance(payload, list) or len(payload) < 2:
            raise ValueError(f"réponse inattendue pour {indicator} : {str(payload)[:200]}")
        pages = int(payload[0].get("pages") or 1)
        rows.extend(payload[1] or [])
        page += 1
    return rows


def latest(rows: list[dict]) -> dict[str, tuple[float, int]]:
    """Dernière valeur connue par pays (code ISO3) : (valeur, année)."""
    out: dict[str, tuple[float, int]] = {}
    for r in rows:
        iso3, v = r.get("countryiso3code"), r.get("value")
        if not iso3 or v is None:
            continue
        year = int(r["date"])
        if iso3 not in out or year > out[iso3][1]:
            out[iso3] = (float(v), year)
    return out


def price_levels(c: httpx.Client) -> dict[str, tuple[float, int]]:
    """Niveau des prix (PPA / taux de change) par pays.

    L'indicateur publié PA.NUS.PPPC.RF est pris en premier ; s'il est vide, le ratio est recalculé
    à partir de ses deux composantes : facteur de conversion PPA (PA.NUS.PPP) et taux de change officiel (PA.NUS.FCRF).
    """
    direct = latest(world_bank(c, "PA.NUS.PPPC.RF"))
    if len(direct) > 50:
        return direct
    ppp = {(r["countryiso3code"], r["date"]): r["value"] for r in world_bank(c, "PA.NUS.PPP") if r.get("value") is not None}
    fx = {(r["countryiso3code"], r["date"]): r["value"] for r in world_bank(c, "PA.NUS.FCRF") if r.get("value")}
    ratio = [{"countryiso3code": k[0], "date": k[1], "value": ppp[k] / fx[k]} for k in ppp.keys() & fx.keys() if k[0]]
    return latest(ratio)


class RateLimited(Exception):
    """Quota d'Open-Meteo atteint ; `scope` vaut minute, hour ou day."""

    def __init__(self, scope: str, message: str):
        super().__init__(message)
        self.scope = scope


def climate_point(c: httpx.Client, lat: float, lon: float, start: str, end: str) -> dict:
    """Relevés quotidiens (maximale, pluie) d'un point. Réessaie les coupures réseau."""
    params = {
        "latitude": f"{lat:.3f}",
        "longitude": f"{lon:.3f}",
        "start_date": start,
        "end_date": end,
        "daily": "temperature_2m_max,precipitation_sum",
        "timezone": "GMT",
    }
    for attempt in range(4):
        try:
            r = c.get(OPEN_METEO_ARCHIVE, params=params, timeout=120)
        except httpx.TransportError:
            if attempt == 3:
                raise
            time.sleep(15 * (attempt + 1))
            continue
        if r.status_code == 429:
            reason = r.text[:300]
            low = reason.lower()
            scope = "day" if "daily" in low else "hour" if "hourly" in low else "minute"
            raise RateLimited(scope, reason)
        if r.status_code >= 500 and attempt < 3:
            time.sleep(15 * (attempt + 1))
            continue
        r.raise_for_status()
        return r.json().get("daily", {})
    raise RuntimeError("Open-Meteo injoignable")
