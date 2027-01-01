"""Construit les données de TOUKI à partir des sources publiques.

Usage : python -m touki.build.build [--only countries,visas,safety,prices,climate]

Chaque source est indépendante : si une source ne répond pas, son fichier précédent est gardé
et l'échec est noté dans meta.json. Les fichiers produits vont dans touki/data/.
"""

from __future__ import annotations

import argparse
import json
import os
import re
import sys
import time
import unicodedata
from collections import defaultdict
from datetime import UTC, date, datetime
from pathlib import Path

from . import sources

DATA = Path(__file__).resolve().parent.parent / "data"
# Trois ans de relevés : 192 points × 3 ans pèsent environ 15 000 appels dans le décompte d'Open-Meteo,
# soit deux jours de quota gratuit. La construction est donc incrémentale (voir build_climate).
CLIMATE_YEARS = (2022, 2024)
CLIMATE_PAUSE = float(os.environ.get("CLIMATE_PAUSE", "9"))
CLIMATE_MAX_MINUTES = float(os.environ.get("CLIMATE_MAX_MINUTES", "150"))

# Exigences du Passport Index ramenées à cinq catégories.
REQUIREMENT = {
    "visa free": "visa_free",
    "eta": "eta",
    "e-visa": "e_visa",
    "visa on arrival": "on_arrival",
    "visa required": "required",
    "no admission": "no_admission",
    "-1": "home",
}

# Noms du Département d'État qui ne correspondent à aucun nom du jeu de données des pays.
ADVISORY_ALIASES = {
    "burma": "MM",
    "myanmar": "MM",
    "cabo verde": "CV",
    "cote divoire": "CI",
    "democratic republic of the congo": "CD",
    "drc": "CD",
    "republic of the congo": "CG",
    "republic of congo": "CG",
    "israel the west bank and gaza": "IL",
    "mainland china": "CN",
    "china": "CN",
    "turkiye": "TR",
    "turkey": "TR",
    "kyrgyz republic": "KG",
    "north korea": "KP",
    "south korea": "KR",
    "laos": "LA",
    "russia": "RU",
    "syria": "SY",
    "iran": "IR",
    "vietnam": "VN",
    "bolivia": "BO",
    "venezuela": "VE",
    "tanzania": "TZ",
    "moldova": "MD",
    "micronesia": "FM",
    "the gambia": "GM",
    "gambia": "GM",
    "the bahamas": "BS",
    "bahamas": "BS",
    "timor leste": "TL",
    "east timor": "TL",
    "eswatini": "SZ",
    "swaziland": "SZ",
    "brunei": "BN",
    "czechia": "CZ",
    "czech republic": "CZ",
    "north macedonia": "MK",
    "vatican city": "VA",
    "holy see": "VA",
    "saint vincent and the grenadines": "VC",
    "sao tome and principe": "ST",
    "macau": "MO",
    "hong kong": "HK",
    "palestinian territories": "PS",
}


def fold(text: str) -> str:
    text = unicodedata.normalize("NFKD", text.lower())
    text = "".join(ch for ch in text if not unicodedata.combining(ch))
    return " ".join(re.sub(r"[^a-z0-9 ]+", " ", text.replace("'", "").replace("\u2019", "")).split())


# --------------------------------------------------------------------------- visas


def normalize_requirement(value: str) -> dict:
    v = (value or "").strip().lower()
    if v.isdigit():
        return {"kind": "visa_free", "days": int(v)}
    return {"kind": REQUIREMENT.get(v, "unknown")}


def build_visas(rows: list[dict]) -> dict:
    out: dict[str, dict[str, dict]] = defaultdict(dict)
    for r in rows:
        out[r["Passport"]][r["Destination"]] = normalize_requirement(r["Requirement"])
    return dict(out)


# --------------------------------------------------------------------------- pays et aéroports


# Pays dont la capitale n'est pas la porte d'entrée habituelle : on prend le principal aéroport international.
GATEWAY_OVERRIDES = {
    "AU": ("SYD", "Sydney"),
    "BR": ("GRU", "São Paulo"),
    "CA": ("YYZ", "Toronto"),
    "US": ("JFK", "New York"),
    "TR": ("IST", "Istanbul"),
    "NZ": ("AKL", "Auckland"),
    "CH": ("ZRH", "Zurich"),
    "ZA": ("JNB", "Johannesburg"),
    "MA": ("CMN", "Casablanca"),
    "GB": ("LHR", "London"),
    "DE": ("BER", "Berlin"),
    "TH": ("BKK", "Bangkok"),
    "KR": ("ICN", "Seoul"),
    "IL": ("TLV", "Tel Aviv"),
    "BO": ("LPB", "La Paz"),
    "AR": ("EZE", "Buenos Aires"),
    "CI": ("ABJ", "Abidjan"),
    "TZ": ("DAR", "Dar es Salaam"),
    "MM": ("RGN", "Yangon"),
    "QA": ("DOH", "Doha"),
    "RO": ("OTP", "Bucharest"),
    "UA": ("KBP", "Kyiv"),
    "PA": ("PTY", "Panama City"),
    "CY": ("LCA", "Larnaca"),
    "SV": ("SAL", "San Salvador"),
    "FM": ("PNI", "Pohnpei"),
    "GQ": ("SSG", "Malabo"),
    "JO": ("AMM", "Amman"),
    "SN": ("DSS", "Dakar"),  # Blaise-Diagne ; les vols de ligne ont quitté Senghor (DKR) en décembre 2017
}


def pick_gateway(country: dict, airports_by_country: dict[str, list[tuple[str, dict]]]) -> tuple[str, dict] | None:
    """L'aéroport par lequel on arrive : celui de la capitale, international de préférence."""
    cands = airports_by_country.get(country["cca2"], [])
    if not cands:
        return None
    forced = GATEWAY_OVERRIDES.get(country["cca2"], (None, None))[0]
    for code, ap in cands:
        if code == forced:
            return code, ap
    capitals = {fold(c) for c in country.get("capital", [])}

    def in_capital_city(city: str) -> bool:
        f = fold(city)
        return bool(f) and any(f == c or (len(f) > 3 and (f in c or c in f)) for c in capitals)

    def rank(item):
        code, ap = item
        in_capital = in_capital_city(ap.get("city") or "")
        international = "international" in (ap.get("name") or "").lower()
        return (not in_capital, not international, code)

    return min(cands, key=rank)


def build_countries(raw_countries: list[dict], airports: dict, destinations: set[str]) -> list[dict]:
    by_country: dict[str, list[tuple[str, dict]]] = defaultdict(list)
    for ap in airports.values():
        if ap.get("iata") and ap.get("lat") is not None:
            by_country[ap.get("country")].append((ap["iata"], ap))
    out = []
    for c in raw_countries:
        if c["cca2"] not in destinations:
            continue
        gw = pick_gateway(c, by_country)
        if not gw:
            continue
        code, ap = gw
        out.append(
            {
                "code": c["cca2"],
                "iso3": c["cca3"],
                "name_fr": c.get("translations", {}).get("fra", {}).get("common") or c["name"]["common"],
                "name_en": c["name"]["common"],
                "capital": (c.get("capital") or [ap.get("city")])[0],
                # Ville de référence pour la météo et les vols : la capitale, sauf porte d'entrée différente.
                "city": GATEWAY_OVERRIDES.get(c["cca2"], (None, None))[1] or (c.get("capital") or [ap.get("city")])[0],
                "region": c.get("region"),
                "subregion": c.get("subregion"),
                "landlocked": bool(c.get("landlocked")),
                "airport": {"code": code, "city": ap.get("city"), "name": ap.get("name"), "lat": ap["lat"], "lon": ap["lon"]},
            }
        )
    return sorted(out, key=lambda x: x["code"])


# --------------------------------------------------------------------------- sécurité


def name_index(raw_countries: list[dict]) -> dict[str, str]:
    idx: dict[str, str] = {}
    for c in raw_countries:
        names = [c["name"]["common"], c["name"]["official"], *c.get("altSpellings", [])]
        for n in names:
            if len(n) > 3:
                idx.setdefault(fold(n), c["cca2"])
    for k, v in ADVISORY_ALIASES.items():
        idx[fold(k)] = v
    return idx


def parse_advisory_title(title: str) -> tuple[str, int] | None:
    m = re.match(r"^\s*(.+?)\s*[-–—:]\s*Level\s*(\d)", title or "", flags=re.I)
    if not m:
        return None
    return m.group(1), int(m.group(2))


def build_safety(items: list[dict], raw_countries: list[dict]) -> tuple[dict, list[str]]:
    idx = name_index(raw_countries)
    out: dict[str, dict] = {}
    unmatched: list[str] = []
    for it in items:
        title = it.get("Title") or it.get("title") or ""
        parsed = parse_advisory_title(title)
        if not parsed:
            continue
        name, level = parsed
        name = re.sub(r"\s*travel advisory\s*$", "", name, flags=re.I)
        name = re.sub(r"^the\s+", "", name, flags=re.I)
        key = fold(name)
        code = idx.get(key) or idx.get(fold(re.sub(r"\(.*?\)", "", name))) or idx.get(fold(name.split(",")[0]))
        if not code:
            m = re.search(r"\((.*?)\)", name)
            code = idx.get(fold(m.group(1))) if m else None
        if not code:
            unmatched.append(name)
            continue
        published = it.get("Published") or it.get("Updated") or it.get("published") or ""
        entry = {"level": level, "date": published[:10] or None, "title": title.strip()}
        # Plusieurs avis pour un même pays : on garde le plus prudent.
        if code not in out or level > out[code]["level"]:
            out[code] = entry
    return out, sorted(set(unmatched))


# --------------------------------------------------------------------------- prix


# Niveau des prix par rapport aux États-Unis (1,0). En dehors de ces bornes, le calcul est faussé par le taux de
# change officiel : au Liberia, les deux séries ne sont pas dans la même monnaie ; en Iran, le taux officiel est fictif.
PLI_RANGE = (0.1, 1.5)


def build_prices(levels: dict[str, tuple[float, int]], raw_countries: list[dict]) -> dict:
    """Garde les niveaux de prix crédibles. Un pays écarté est affiché « coût inconnu », pas à un prix absurde."""
    iso3_to_2 = {c["cca3"]: c["cca2"] for c in raw_countries}
    lo, hi = PLI_RANGE
    return {iso3_to_2[k]: {"pli": round(v, 4), "year": y} for k, (v, y) in sorted(levels.items()) if k in iso3_to_2 and lo <= v <= hi}


# --------------------------------------------------------------------------- météo


def monthly_climate(daily: dict) -> dict:
    """Moyennes mensuelles : maximale (°C), pluie (mm par mois), jours de pluie (≥ 1 mm)."""
    times = daily.get("time", [])
    tmax = daily.get("temperature_2m_max", [])
    rain = daily.get("precipitation_sum", [])
    temps: dict[int, list[float]] = defaultdict(list)
    totals: dict[tuple[int, int], float] = defaultdict(float)
    wet: dict[tuple[int, int], int] = defaultdict(int)
    years: set[int] = set()
    for t, tx, pr in zip(times, tmax, rain, strict=False):
        y, m = int(t[:4]), int(t[5:7])
        years.add(y)
        if tx is not None:
            temps[m].append(tx)
        if pr is not None:
            totals[(y, m)] += pr
            if pr >= 1.0:
                wet[(y, m)] += 1
    n_years = max(len(years), 1)
    months = range(1, 13)
    return {
        "tmax": [round(sum(temps[m]) / len(temps[m]), 1) if temps[m] else None for m in months],
        "precip": [round(sum(v for (y, mm), v in totals.items() if mm == m) / n_years) for m in months],
        "wet_days": [round(sum(v for (y, mm), v in wet.items() if mm == m) / n_years, 1) for m in months],
    }


def build_climate(c, countries: list[dict], existing: dict, sleep=time.sleep, clock=time.monotonic) -> tuple[dict, list[str]]:
    """Complète les moyennes mensuelles des pays qui n'en ont pas encore, dans la limite du quota.

    Un point à la fois, avec une pause entre deux appels (quota par minute). Quota horaire atteint :
    attente d'une heure si le temps le permet. Quota du jour atteint : arrêt, la suite au prochain passage.
    Renvoie les données (anciennes et nouvelles) et la liste des pays encore manquants.
    """
    start, end = f"{CLIMATE_YEARS[0]}-01-01", f"{CLIMATE_YEARS[1]}-12-31"
    codes = {x["code"] for x in countries}
    out = {k: v for k, v in existing.items() if k in codes}
    todo = [x for x in countries if x["code"] not in out]
    deadline = clock() + CLIMATE_MAX_MINUTES * 60
    i = 0
    while i < len(todo):
        if clock() > deadline:
            print(f"     climat : temps écoulé, reprise au prochain passage ({i} pays ajoutés)", flush=True)
            break
        x = todo[i]
        try:
            daily = sources.climate_point(c, x["airport"]["lat"], x["airport"]["lon"], start, end)
        except sources.RateLimited as e:
            wait = {"minute": 65, "hour": 3605}.get(e.scope)
            if wait is None or clock() + wait > deadline:
                print(f"     climat : quota ({e.scope}) atteint, reprise au prochain passage", flush=True)
                break
            print(f"     climat : quota ({e.scope}), pause de {wait} s", flush=True)
            sleep(wait)
            continue
        out[x["code"]] = monthly_climate(daily)
        i += 1
        if i % 10 == 0:
            print(f"     climat : {i}/{len(todo)}", flush=True)
        if i < len(todo):
            sleep(CLIMATE_PAUSE)
    missing = [x["code"] for x in countries if x["code"] not in out]
    return out, missing


# --------------------------------------------------------------------------- assemblage


def write(name: str, data) -> None:
    DATA.mkdir(parents=True, exist_ok=True)
    (DATA / name).write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")


def read(name: str, default=None):
    p = DATA / name
    return json.loads(p.read_text(encoding="utf-8")) if p.exists() else default


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--only", default="countries,visas,safety,prices,climate")
    args = ap.parse_args(argv)
    todo = set(args.only.split(","))
    meta = read("meta.json", {"sources": {}})
    meta.setdefault("sources", {})
    today = date.today().isoformat()

    def done(key: str, url: str, count: int, **extra):
        meta["sources"][key] = {"url": url, "built_on": today, "count": count, "ok": True, **extra}
        print(f"ok   {key:<10} {count}", flush=True)

    def failed(key: str, url: str, err: Exception):
        prev = meta["sources"].get(key, {})
        meta["sources"][key] = {**prev, "url": url, "ok": False, "error": f"{type(err).__name__}: {err}"[:300], "failed_on": today}
        print(f"FAIL {key:<10} {err}", flush=True)

    with sources.client() as c:
        raw_countries = sources.countries(c)
        rows = sources.passport_requirements(c)
        destinations = {r["Destination"] for r in rows}

        if "visas" in todo:
            visas = build_visas(rows)
            write("visas.json", visas)
            done("visas", sources.PASSPORT_CSV, len(visas))

        if "countries" in todo:
            countries = build_countries(raw_countries, sources.airports(c), destinations)
            write("countries.json", countries)
            done("countries", sources.COUNTRIES_JSON, len(countries), airports=sources.AIRPORTS_JSON)
        countries = read("countries.json", [])

        if "safety" in todo:
            try:
                items = sources.advisories(c)
                safety, unmatched = build_safety(items, raw_countries)
                if not safety:
                    raise ValueError(f"aucun avis reconnu sur {len(items)} ; exemple : {str(items[:1])[:200]}")
                write("safety.json", safety)
                done("safety", sources.ADVISORIES_PAGE, len(safety), unmatched=unmatched)
            except Exception as e:  # noqa: BLE001 - la source suivante doit quand même tourner
                failed("safety", sources.ADVISORIES_PAGE, e)

        if "prices" in todo:
            try:
                prices = build_prices(sources.price_levels(c), raw_countries)
                if not prices:
                    raise ValueError("réponse vide")
                write("prices.json", prices)
                done("prices", "https://data.worldbank.org/indicator/PA.NUS.PPP", len(prices))
            except Exception as e:  # noqa: BLE001
                failed("prices", "https://data.worldbank.org/indicator/PA.NUS.PPP", e)

        if "climate" in todo:
            url = "https://open-meteo.com/en/docs/historical-weather-api"
            try:
                clim, missing = build_climate(c, countries, read("climate.json", {}))
                write("climate.json", clim)
                if missing:
                    meta["sources"]["climate"] = {
                        "url": url,
                        "ok": True,
                        "partial": True,
                        "count": len(clim),
                        "missing": missing,
                        "built_on": today,
                        "years": list(CLIMATE_YEARS),
                    }
                    print(f"part climate    {len(clim)} (il en manque {len(missing)})", flush=True)
                else:
                    done("climate", url, len(clim), years=list(CLIMATE_YEARS))
            except Exception as e:  # noqa: BLE001
                failed("climate", url, e)

    meta["built_at"] = datetime.now(UTC).strftime("%Y-%m-%dT%H:%MZ")
    write("meta.json", meta)
    return 0 if all(s.get("ok") for s in meta["sources"].values()) else 1


if __name__ == "__main__":
    sys.exit(main())
