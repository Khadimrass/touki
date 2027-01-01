"""Chargement des données construites par touki/build (fichiers JSON dans touki/data/)."""

from __future__ import annotations

import json
import math
from functools import lru_cache
from pathlib import Path

from .langue import Langue, courante
from .names import in_english, in_french

DATA = Path(__file__).resolve().parent / "data"


def _read(name: str, default):
    p = DATA / name
    return json.loads(p.read_text(encoding="utf-8")) if p.exists() else default


def countries() -> dict[str, dict]:
    return _countries(courante())


@lru_cache(maxsize=2)
def _countries(langue: Langue) -> dict[str, dict]:
    nommer = in_english if langue == "en" else in_french
    return {c["code"]: nommer(c) for c in _read("countries.json", [])}


@lru_cache(maxsize=1)
def visas() -> dict[str, dict[str, dict]]:
    return _read("visas.json", {})


@lru_cache(maxsize=1)
def safety() -> dict[str, dict]:
    return _read("safety.json", {})


@lru_cache(maxsize=1)
def prices() -> dict[str, dict]:
    return _read("prices.json", {})


@lru_cache(maxsize=1)
def climate() -> dict[str, dict]:
    return _read("climate.json", {})


@lru_cache(maxsize=1)
def fares() -> dict:
    return _read("fares.json", {"routes": [], "model": {}})


def airport(code: str) -> dict:
    """L'aéroport principal d'un pays, avec sa ville et son pays ; {} s'il est inconnu."""
    for c in countries().values():
        if c["airport"]["code"] == code:
            return {**c["airport"], "city": c["city"], "country": c["code"]}
    return {}


@lru_cache(maxsize=1)
def meta() -> dict:
    return _read("meta.json", {"sources": {}})


def reload() -> None:
    for f in (_countries, visas, safety, prices, climate, fares, meta):
        f.cache_clear()


def distance_km(a: dict, b: dict) -> float:
    """Distance à vol d'oiseau entre deux aéroports ({lat, lon})."""
    la1, lo1, la2, lo2 = map(math.radians, (a["lat"], a["lon"], b["lat"], b["lon"]))
    h = math.sin((la2 - la1) / 2) ** 2 + math.cos(la1) * math.cos(la2) * math.sin((lo2 - lo1) / 2) ** 2
    return 6371 * 2 * math.asin(math.sqrt(h))


def bearing(a: dict, b: dict) -> float:
    """Cap initial de a vers b, en degrés (0 = nord, 90 = est)."""
    la1, lo1, la2, lo2 = map(math.radians, (a["lat"], a["lon"], b["lat"], b["lon"]))
    dl = lo2 - lo1
    y = math.sin(dl) * math.cos(la2)
    x = math.cos(la1) * math.sin(la2) - math.sin(la1) * math.cos(la2) * math.cos(dl)
    return (math.degrees(math.atan2(y, x)) + 360) % 360
