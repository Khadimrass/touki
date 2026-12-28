"""Classement des destinations selon quatre critères : visa, budget, météo du mois, sécurité.

Chaque critère donne un score de 0 à 1, accompagné d'un texte lisible et de sa source.
Les règles sont volontairement simples et écrites ici, pour pouvoir les expliquer :

- visa : sans visa 1 ; autorisation électronique (ETA) 0,9 ; visa à l'arrivée 0,85 ; e-visa 0,75 ;
  visa à demander à l'ambassade 0,2 (exclu par défaut) ; entrée refusée : exclu.
- sécurité : niveau 1 → 1 ; 2 → 0,7 ; 3 → 0,3 ; 4 → exclu ; inconnu → 0,5.
- météo : maximale moyenne du mois dans la plage visée (20 à 29 °C par défaut), puis pénalité
  selon le nombre de jours de pluie.
- budget : coût de la vie sur place estimé à partir du niveau des prix de la Banque mondiale,
  ramené au repère sourcé de Madagascar (23 € par jour en petit budget, 41 € en confort),
  comparé au budget du voyage ; la distance du vol compte pour 30 %.
"""

from __future__ import annotations

from dataclasses import dataclass, field

from . import store
from .langue import t

WEIGHTS = {"visa": 0.30, "budget": 0.25, "weather": 0.25, "safety": 0.20}

VISA_SCORE = {"visa_free": 1.0, "eta": 0.9, "on_arrival": 0.85, "e_visa": 0.75, "required": 0.2}
VISA_LABEL = {
    "visa_free": ("Sans visa", "Visa-free"),
    "eta": ("Autorisation en ligne (ETA)", "Online authorisation (ETA)"),
    "on_arrival": ("Visa à l'arrivée", "Visa on arrival"),
    "e_visa": ("E-visa en ligne", "Online e-visa"),
    "required": ("Visa à demander à l'ambassade", "Visa from the embassy"),
}
SAFETY_SCORE = {1: 1.0, 2: 0.7, 3: 0.3}
SAFETY_LABEL = {
    1: ("Précautions normales", "Exercise normal precautions"),
    2: ("Prudence renforcée", "Exercise increased caution"),
    3: ("Voyage à reconsidérer", "Reconsider travel"),
    4: ("Voyage déconseillé", "Do not travel"),
}

# Repère de budget sourcé (Le Mag Voyage, Madagascar) : euros par jour et par personne.
BUDGET_ANCHOR = {"country": "MG", "petit_budget": 23.0, "confort": 41.0}
BUDGET_SOURCE = "https://www.lemagvoyage.fr/madagascar/mois-moins-cher-partir-madagascar/"

TEMP_BANDS = {"default": (20.0, 29.0), "chaleur": (26.0, 33.0), "fraicheur": (14.0, 22.0)}
INTERESTS = {
    "mer": ("La mer", "The sea"),
    "chaleur": ("La chaleur", "Warm weather"),
    "fraicheur": ("La fraîcheur", "Cool weather"),
    "proche": ("Pas trop loin", "Not too far"),
}
MONTHS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"]

MONTHS_EN = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]


def months() -> list[str]:
    return t(MONTHS, MONTHS_EN)


SOURCES_EN = {
    "safety": "US Department of State: travel advisories",
    "prices": "World Bank: PPP conversion factor (PA.NUS.PPP) and official exchange rate (PA.NUS.FCRF)",
    "budget": "Le Mag Voyage: budget for Madagascar (in French)",
    "climate": "Open-Meteo: weather archives 2022 to 2024",
}
SOURCES = {
    "visa": ("Passport Index dataset", "https://github.com/ilyankou/passport-index-dataset"),
    "safety": (
        "Département d'État des États-Unis : conseils aux voyageurs",
        "https://travel.state.gov/en/international-travel/travel-advisories.html",
    ),
    "prices": (
        "Banque mondiale : facteur de conversion PPA (PA.NUS.PPP) et taux de change officiel (PA.NUS.FCRF)",
        "https://data.worldbank.org/indicator/PA.NUS.PPP",
    ),
    "budget": ("Le Mag Voyage : budget à Madagascar", BUDGET_SOURCE),
    "climate": ("Open-Meteo : archives météo 2022 à 2024", "https://open-meteo.com/en/docs/historical-weather-api"),
}


@dataclass
class Query:
    passport: str
    home_country: str  # pays de résidence : exclu des résultats
    home_airport: dict  # {code, city, lat, lon}
    month: int  # 1 à 12
    days: int
    budget_eur: float  # budget total du voyage, converti en euros
    style: str = "petit_budget"
    interests: set[str] = field(default_factory=set)
    include_embassy_visa: bool = False


def clamp(x: float, lo: float = 0.0, hi: float = 1.0) -> float:
    return max(lo, min(hi, x))


def visa_criterion(passport: str, dest: str) -> dict | None:
    req = store.visas().get(passport, {}).get(dest)
    if not req or req["kind"] not in VISA_SCORE:
        return None
    label = t(*VISA_LABEL[req["kind"]])
    if req["kind"] == "visa_free" and req.get("days"):
        label = t(f"Sans visa, {req['days']} jours", f"Visa-free, {req['days']} days")
    return {"score": VISA_SCORE[req["kind"]], "kind": req["kind"], "label": label, "source": "visa"}


def safety_criterion(dest: str) -> dict:
    s = store.safety().get(dest)
    if not s:
        return {"score": 0.5, "level": None, "label": t("Pas d'avis publié", "No advisory published"), "source": "safety"}
    lvl = s["level"]
    return {
        "score": SAFETY_SCORE.get(lvl, 0.0),
        "level": lvl,
        "label": f"{t('Niveau', 'Level')} {lvl} {t('sur', 'of')} 4 · {t(*SAFETY_LABEL.get(lvl, ('', '')))}",
        "date": s.get("date"),
        "source": "safety",
    }


def temperature_score(tmax: float, band: tuple[float, float]) -> float:
    lo, hi = band
    if tmax < lo:
        return clamp(1 - (lo - tmax) * 0.08)
    if tmax > hi:
        return clamp(1 - (tmax - hi) * 0.1)
    return 1.0


def weather_criterion(dest: str, month: int, interests: set[str]) -> dict:
    c = store.climate().get(dest)
    i = month - 1
    if not c or c["tmax"][i] is None:
        return {"score": 0.5, "label": t("Pas de relevés", "No readings"), "source": "climate"}
    band = TEMP_BANDS["chaleur" if "chaleur" in interests else "fraicheur" if "fraicheur" in interests else "default"]
    tmax, wet, rain = c["tmax"][i], c["wet_days"][i], c["precip"][i]
    score = temperature_score(tmax, band) * (1 - 0.7 * clamp(wet / 20))
    if wet < 4:
        rain_text = t("peu de pluie", "little rain")
    elif wet < 12:
        rain_text = t(f"{wet:.0f} jours de pluie", f"{wet:.0f} rainy days")
    else:
        rain_text = t("saison des pluies", "rainy season")
    return {
        "score": round(score, 3),
        "tmax": tmax,
        "wet_days": wet,
        "precip": rain,
        "label": f"{tmax:.0f} °C, {rain_text}",
        "source": "climate",
    }


def daily_cost_eur(dest: str, style: str) -> float | None:
    p, anchor = store.prices().get(dest), store.prices().get(BUDGET_ANCHOR["country"])
    if not p or not anchor or anchor["pli"] <= 0:
        return None
    return BUDGET_ANCHOR[style] * p["pli"] / anchor["pli"]


def budget_criterion(dest: str, q: Query, km: float) -> dict:
    daily = daily_cost_eur(dest, q.style)
    distance_score = clamp(1 - (km - 1500) / 8500)
    if daily is None:
        return {
            "score": round(0.5 * 0.7 + 0.3 * distance_score, 3),
            "daily_eur": None,
            "label": t("Coût sur place inconnu", "Cost on the ground unknown"),
            "source": "prices",
        }
    onsite = daily * q.days
    share = onsite / q.budget_eur if q.budget_eur > 0 else 1.0
    # Sur place jusqu'à 30 % du budget : parfait ; 80 % et plus : le vol ne passera pas.
    onsite_score = clamp(1 - (share - 0.3) / 0.5)
    return {
        "score": round(0.7 * onsite_score + 0.3 * distance_score, 3),
        "daily_eur": round(daily, 1),
        "onsite_eur": round(onsite),
        "share": round(share, 3),
        "label": t(f"Environ {daily:.0f} € par jour sur place", f"About €{daily:.0f} a day on the ground"),
        "source": "prices",
    }


def evaluate(dest: str, q: Query) -> dict | None:
    """Les quatre critères d'une destination, ou None si elle est exclue."""
    country = store.countries().get(dest)
    if not country or dest in (q.passport, q.home_country):
        return None
    visa = visa_criterion(q.passport, dest)
    if not visa or (visa["kind"] == "required" and not q.include_embassy_visa):
        return None
    safety = safety_criterion(dest)
    if safety["level"] == 4:
        return None
    if "mer" in q.interests and country["landlocked"]:
        return None
    km = store.distance_km(q.home_airport, country["airport"])
    weather = weather_criterion(dest, q.month, q.interests)
    budget = budget_criterion(dest, q, km)
    criteria = {"visa": visa, "budget": budget, "weather": weather, "safety": safety}
    score = sum(WEIGHTS[k] * criteria[k]["score"] for k in WEIGHTS)
    if "proche" in q.interests:
        score *= clamp(1.15 - km / 8000, 0.4, 1.0)
    return {
        "code": dest,
        "name": country["name"],
        "city": country["city"],
        "airport": country["airport"]["code"],
        "km": round(km),
        "bearing": round(store.bearing(q.home_airport, country["airport"])),
        "score": round(score, 3),
        "criteria": criteria,
    }


def rank(q: Query, limit: int = 5) -> list[dict]:
    results = [r for r in (evaluate(code, q) for code in store.countries()) if r]
    results.sort(key=lambda r: (-r["score"], r["km"]))
    return results[:limit]


def monthly(dest: str) -> dict | None:
    return store.climate().get(dest)
