"""Le français et l'anglais ne se mélangent jamais, ni dans une réponse ni entre deux visiteurs."""

import re

import pytest
from fastapi.testclient import TestClient

from touki import api, engine, explain, langue

client = TestClient(api.app)
BODY = {"passport": "SN", "residence": "TR", "origin": "IST", "month": 4, "days": 7, "budget": 60000, "currency": "TRY"}
FRANCAIS = re.compile(r"\b(le|la|les|des|du|une|pour|dans|sur|jours|pluie|niveau|sans|pays|aucune?)\b|[éèêàùç]| [:;?!]", re.I)


@pytest.fixture
def anglais():
    jeton = langue._langue.set("en")
    yield
    langue._langue.reset(jeton)


def textes(x) -> list[str]:
    if isinstance(x, dict):
        return [s for v in x.values() for s in textes(v)]
    if isinstance(x, list):
        return [s for v in x for s in textes(v)]
    return [x] if isinstance(x, str) and not x.startswith("http") else []


def test_anglais_sans_francais():
    api._hits.clear()
    q = {"langue": "en"}
    reponses = [
        client.post("/api/recommend", params=q, json=BODY),
        client.post("/api/preview", params=q, json=BODY),
        client.post("/api/destination/GE", params=q, json=BODY),
        client.get("/api/options", params=q),
        client.get("/api/sources", params=q),
    ]
    assert [r.status_code for r in reponses] == [200] * 5
    # Le Mag Voyage est le nom du site cité.
    vus = [s for r in reponses for s in textes(r.json()) if FRANCAIS.search(s.replace("Le Mag Voyage", ""))]
    assert vus == []
    assert reponses[0].json()["month"] == "April"


def test_les_deux_langues_donnent_le_meme_classement():
    api._hits.clear()
    fr = client.post("/api/recommend", json=BODY).json()
    en = client.post("/api/recommend", params={"langue": "en"}, json=BODY).json()
    encore = client.post("/api/recommend", json=BODY).json()
    assert [(r["code"], r["score"]) for r in fr["results"]] == [(r["code"], r["score"]) for r in en["results"]]
    assert fr["month"] == encore["month"] == "avril"
    assert fr["results"][0]["why"] == encore["results"][0]["why"] != en["results"][0]["why"]


def test_erreurs_en_anglais():
    r = client.post("/api/recommend", params={"langue": "en"}, json={**BODY, "origin": "XXX"})
    assert r.status_code == 422 and "Unknown departure airport" in r.text
    assert client.get("/api/options", params={"langue": "tr"}).status_code == 422


def test_verification_des_chiffres_en_anglais(anglais):
    r = engine.evaluate("GE", engine.Query("SN", "TR", {"code": "IST", "lat": 41.275, "lon": 28.752}, 4, 7, 1200))
    f = explain.facts(r, 4) | {"distance_km": 1349}
    assert explain.grounded("April is mild there, 17 °C, 1,349 km from Istanbul.", f)
    assert not explain.grounded("The visa costs €25 and it is 17 °C.", f)
    assert not explain.grounded("You can stay ninety days without a visa.", f)
    assert explain.grounded("An e-visa is enough, and one week fits your budget.", f)
