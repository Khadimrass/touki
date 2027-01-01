"""Règle l'estimation du prix des vols sur les prix relevés dans touki/data/fares.json.

Modèle : prix = a × km^b, multiplié par un coefficient quand la liaison touche l'Afrique subsaharienne,
où les vols sont plus chers à distance égale. L'erreur est mesurée en cachant chaque trajet à son tour.

Usage : python scripts/calibrer_vols.py   (réécrit la partie « model » du fichier)
"""

from __future__ import annotations

import json
import math
import sys
from datetime import date
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from touki import fares, store  # noqa: E402


def solve(m: list[list[float]], y: list[float]) -> list[float]:
    """Résout un petit système linéaire (pivot de Gauss)."""
    n = len(y)
    a = [[*row, v] for row, v in zip(m, y, strict=True)]
    for i in range(n):
        p = max(range(i, n), key=lambda r: abs(a[r][i]))
        a[i], a[p] = a[p], a[i]
        for r in range(n):
            if r != i:
                f = a[r][i] / a[i][i]
                a[r] = [x - f * z for x, z in zip(a[r], a[i], strict=True)]
    return [a[i][n] / a[i][i] for i in range(n)]


def fit(points: list[tuple[float, bool, float]]) -> dict:
    """Moindres carrés sur les logarithmes. points : (km, Afrique subsaharienne, prix en euros)."""
    rows = [(1.0, math.log(km), 1.0 if africa else 0.0) for km, africa, _ in points]
    ys = [math.log(p) for *_, p in points]
    m = [[sum(r[i] * r[j] for r in rows) for j in range(3)] for i in range(3)]
    v = [sum(r[i] * y for r, y in zip(rows, ys, strict=True)) for i in range(3)]
    a, b, c = solve(m, v)
    return {"a": round(math.exp(a), 4), "b": round(b, 4), "africa": round(math.exp(c), 4)}


def main() -> None:
    data = store.fares()
    points = []
    for r in data["routes"]:
        o, d = (store.airport(r[k]) for k in ("from", "to"))
        points.append((store.distance_km(o, d), fares.sub_saharan(o["country"]) or fares.sub_saharan(d["country"]), r["eur"]))
    errors = []
    for i, (km, africa, price) in enumerate(points):
        model = fit(points[:i] + points[i + 1 :])
        errors.append(abs(fares.formula(model, km, africa) - price) / price)
    data["model"] = {
        **fit(points),
        "error": round(sum(errors) / len(errors), 2),
        "routes": len(points),
        "fitted_on": date.today().isoformat(),
    }
    path = store.DATA / "fares.json"
    path.write_text(json.dumps(data, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(data["model"])


if __name__ == "__main__":
    main()
