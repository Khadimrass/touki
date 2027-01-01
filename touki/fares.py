"""Ordre de grandeur du prix d'un vol aller-retour, pour comparer toutes les destinations au budget.

Google Flights n'est interrogé que destination par destination (quota gratuit). Pour classer 192 pays,
on utilise donc le prix relevé quand le trajet fait partie des relevés, sinon une estimation réglée
sur ces relevés (voir scripts/calibrer_vols.py). Son erreur moyenne est publiée dans fares.json.
"""

from __future__ import annotations

from . import store


def sub_saharan(country: str | None) -> bool:
    c = store.countries().get(country or "")
    return bool(c) and c.get("region") == "Africa" and c.get("subregion") != "Northern Africa"


def formula(model: dict, km: float, africa: bool) -> float:
    return model["a"] * max(km, 300.0) ** model["b"] * (model["africa"] if africa else 1.0)


def round_trip(origin: dict, dest: str, km: float) -> dict:
    """{eur, kind} où kind vaut « releve » ou « estimation »."""
    data = store.fares()
    to = store.countries()[dest]["airport"]["code"]
    for r in data["routes"]:
        if (r["from"], r["to"]) == (origin["code"], to):
            return {"eur": float(r["eur"]), "kind": "releve"}
    home = origin.get("country") or store.airport(origin["code"]).get("country")
    return {"eur": round(formula(data["model"], km, sub_saharan(home) or sub_saharan(dest))), "kind": "estimation"}
