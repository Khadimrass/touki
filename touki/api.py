"""API de TOUKI : recommandations, fiche destination, vols, sources, et le site React."""

from __future__ import annotations

import os
import time
from collections import defaultdict, deque
from datetime import date
from pathlib import Path

from fastapi import Depends, FastAPI, HTTPException, Query, Request
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field, field_validator

from . import engine, explain, flights, langue, names, store
from .langue import t
from .rates import convert, eur_rates

ROOT = Path(__file__).resolve().parent.parent
WEB_DIR = Path(os.environ.get("WEB_DIR", ROOT / "frontend" / "dist"))
CURRENCIES = ["TRY", "EUR", "USD", "XOF", "MAD", "GBP", "CHF", "MGA"]
RATE_LIMIT = int(os.environ.get("RECOMMEND_RATE_LIMIT", "30"))
_hits: dict[str, deque] = defaultdict(deque)

app = FastAPI(title="TOUKI", version="1.0", dependencies=[Depends(langue.choisir)])


class Search(BaseModel):
    passport: str = Field(..., min_length=2, max_length=2)
    residence: str = Field(..., min_length=2, max_length=2)
    origin: str = Field(..., min_length=3, max_length=3, description="Code IATA de l'aéroport de départ")
    month: int = Field(..., ge=1, le=12)
    days: int = Field(7, ge=2, le=60)
    budget: float = Field(..., gt=0)
    currency: str = "TRY"
    style: str = Field("petit_budget", pattern="^(petit_budget|confort)$")
    interests: list[str] = Field(default_factory=list, max_length=4)
    include_embassy_visa: bool = False
    limit: int = Field(5, ge=1, le=10)

    @field_validator("passport", "residence", "origin", "currency")
    @classmethod
    def upper(cls, v: str) -> str:
        return v.upper()

    @field_validator("currency")
    @classmethod
    def known_currency(cls, v: str) -> str:
        if v not in CURRENCIES:
            raise ValueError(f"Monnaie non prise en charge : {v}")
        return v

    @field_validator("interests")
    @classmethod
    def known_interests(cls, v: list[str]) -> list[str]:
        bad = [i for i in v if i not in engine.INTERESTS]
        if bad:
            raise ValueError(f"Envie inconnue : {bad[0]}")
        return v


def _check_rate(request: Request) -> None:
    fwd = request.headers.get("x-forwarded-for")
    ip = fwd.split(",")[0].strip() if fwd else (request.client.host if request.client else "?")
    q, now = _hits[ip], time.time()
    while q and now - q[0] > 600:
        q.popleft()
    if len(q) >= RATE_LIMIT:
        raise HTTPException(
            429,
            t("Trop de recherches d'affilée. Réessaie dans quelques minutes.", "Too many searches in a row. Try again in a few minutes."),
        )
    q.append(now)


OLD_AIRPORTS = {"DKR": "DSS"}  # anciens codes encore présents dans des liens partagés


def _airport(code: str) -> dict:
    code = OLD_AIRPORTS.get(code, code)
    if found := store.airport(code):
        return found
    raise HTTPException(422, t(f"Aéroport de départ inconnu : {code}", f"Unknown departure airport: {code}"))


def _passport(code: str) -> None:
    if code not in store.visas():
        raise HTTPException(422, t(f"Passeport inconnu : {code}", f"Unknown passport: {code}"))


async def _query(s: Search) -> tuple[engine.Query, dict]:
    _passport(s.passport)
    rates = await eur_rates()
    budget_eur = convert(s.budget, s.currency, "EUR", rates)
    q = engine.Query(
        passport=s.passport,
        home_country=s.residence,
        home_airport=_airport(s.origin),
        month=s.month,
        days=s.days,
        budget_eur=budget_eur,
        style=s.style,
        interests=set(s.interests),
        include_embassy_visa=s.include_embassy_visa,
    )
    return q, rates


def _money(r: dict, s: Search, rates: dict) -> dict:
    """Ajoute les montants dans la monnaie de l'utilisateur."""
    b = r["criteria"]["budget"]
    if b.get("daily_eur") is not None:
        b["daily"] = round(convert(b["daily_eur"], "EUR", s.currency, rates))
        b["onsite"] = round(convert(b["onsite_eur"], "EUR", s.currency, rates))
        b["total"] = round(convert(b["total_eur"], "EUR", s.currency, rates))
    b["flight"] = round(convert(b["flight_eur"], "EUR", s.currency, rates))
    return r


def _flight_estimate() -> dict:
    """D'où vient le prix du vol utilisé pour le classement, et son erreur moyenne."""
    f = store.fares()
    return {
        "collected_on": f.get("collected_on"),
        "outbound": f.get("outbound"),
        "routes": len(f["routes"]),
        "error": f["model"].get("error"),
    }


def _sources() -> dict:
    meta = store.meta().get("sources", {})
    out = {}
    for key, (title, url) in engine.SOURCES.items():
        built = meta.get({"climate": "climate", "prices": "prices", "safety": "safety", "visa": "visas"}.get(key, ""), {})
        out[key] = {"title": t(title, engine.SOURCES_EN.get(key, title)), "url": url, "built_on": built.get("built_on")}
    return out


@app.get("/api/health")
def health():
    meta = store.meta()
    return {
        "ok": True,
        "countries": len(store.countries()),
        "data": {
            k: {"ok": v.get("ok"), "built_on": v.get("built_on"), "count": v.get("count")} for k, v in meta.get("sources", {}).items()
        },
        "explanations": bool(os.environ.get("GEMINI_API_KEY")),
        "flights": flights.available(),
        "version": os.environ.get("RENDER_GIT_COMMIT", "")[:7] or None,
    }


@app.get("/api/options")
def options():
    cs = store.countries()
    passports = sorted(({"code": p, "name": names.passport(p, cs)} for p in store.visas()), key=lambda x: explain_fold(x["name"]))
    origins = sorted(
        ({"code": c["airport"]["code"], "city": c["city"], "country": c["name"], "country_code": c["code"]} for c in cs.values()),
        key=lambda x: explain_fold(x["city"]),
    )
    return {
        "passports": passports,
        "origins": origins,
        "currencies": CURRENCIES,
        "interests": [{"code": k, "label": t(*v)} for k, v in engine.INTERESTS.items()],
        "months": engine.months(),
    }


def explain_fold(s: str) -> str:
    import unicodedata

    return "".join(ch for ch in unicodedata.normalize("NFKD", s.lower()) if not unicodedata.combining(ch))


@app.post("/api/recommend")
async def recommend(s: Search, request: Request):
    _check_rate(request)
    q, rates = await _query(s)
    results = [_money(r, s, rates) for r in engine.rank(q, s.limit)]
    texts, origin = await explain.explain(results, s.month)
    for r in results:
        r.update(texts[r["code"]])
    return {
        "origin": {**q.home_airport},
        "month": engine.months()[s.month - 1],
        "results": results,
        "explanations": origin,
        "within_budget": any(r["criteria"]["budget"]["fits"] for r in results),
        "flights": _flight_estimate(),
        "rates": {"date": rates["date"], "live": rates["live"]},
        "sources": _sources(),
    }


@app.post("/api/preview")
async def preview(s: Search):
    """Aperçu de la page d'accueil : les mêmes destinations, sans phrase d'explication, donc sans appel à l'IA."""
    q, _ = await _query(s)
    keep = ("code", "name", "city", "km", "bearing")
    return {
        "origin": {"city": q.home_airport["city"]},
        "month": engine.months()[s.month - 1],
        "results": [{**{k: r[k] for k in keep}, "visa": r["criteria"]["visa"]["label"]} for r in engine.rank(q, s.limit)],
    }


@app.post("/api/destination/{code}")
async def destination(code: str, s: Search):
    q, rates = await _query(s)
    r = engine.evaluate(code.upper(), q)
    if not r:
        raise HTTPException(
            404, t("Cette destination n'est pas proposée pour ce profil.", "This destination is not offered for this profile.")
        )
    _money(r, s, rates)
    texts, origin = await explain.explain([r], s.month)
    r.update(texts[r["code"]])
    clim = engine.monthly(r["code"])
    return {
        **r,
        "explanations": origin,
        "climate": clim,
        "flights": _flight_estimate(),
        "origin": {**q.home_airport},
        "month": engine.months()[s.month - 1],
        "rates": {"date": rates["date"], "live": rates["live"]},
        "sources": _sources(),
    }


@app.get("/api/flights")
async def flight_prices(
    origin: str = Query(..., min_length=3, max_length=3),
    destination: str = Query(..., min_length=3, max_length=3),
    outbound: date = Query(...),
    inbound: date | None = None,
    currency: str = "TRY",
):
    try:
        return await flights.search(
            origin.upper(), destination.upper(), outbound.isoformat(), inbound.isoformat() if inbound else None, currency.upper()
        )
    except flights.FlightsError as e:
        raise HTTPException(503, str(e)) from e


@app.get("/api/sources")
def sources():
    return {"sources": _sources(), "build": store.meta()}


@app.get("/{path:path}", include_in_schema=False)
def spa(path: str):
    if path.startswith("api/"):
        raise HTTPException(404)
    target = (WEB_DIR / path).resolve()
    if path and target.is_file() and WEB_DIR.resolve() in target.parents:
        return FileResponse(target)
    index = WEB_DIR / "index.html"
    if not index.exists():
        raise HTTPException(404, "Le site n'est pas compilé (npm run build dans frontend/).")
    # La page est revérifiée à chaque visite : une nouvelle version se voit tout de suite.
    return FileResponse(index, headers={"Cache-Control": "no-cache"})
