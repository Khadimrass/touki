from fastapi.testclient import TestClient

from touki import api, flights

client = TestClient(api.app)
BODY = {"passport": "SN", "residence": "TR", "origin": "IST", "month": 4, "days": 7, "budget": 60000, "currency": "TRY"}


def test_recommend():
    api._hits.clear()
    r = client.post("/api/recommend", json=BODY)
    assert r.status_code == 200
    data = r.json()
    codes = [x["code"] for x in data["results"]]
    assert len(codes) == 5 and "FR" not in codes
    first = data["results"][0]
    assert first["why"] and data["explanations"] == "modele"
    assert first["criteria"]["budget"]["daily"] > 0  # converti en TRY
    assert data["origin"]["code"] == "IST" and data["month"] == "avril"
    assert data["sources"]["safety"]["url"].startswith("https://travel.state.gov")


def test_recommend_includes_the_flight():
    api._hits.clear()
    data = client.post("/api/recommend", json=BODY).json()
    b = data["results"][0]["criteria"]["budget"]
    assert abs(b["total"] - b["flight"] - b["onsite"]) <= 60  # arrondis au passage en TRY
    assert data["within_budget"] is True and data["flights"]["routes"] == 9 and data["flights"]["error"] == 0.25
    poor = client.post("/api/recommend", json={**BODY, "budget": 500}).json()
    assert poor["within_budget"] is False and poor["results"]


def test_old_dakar_code_still_works(monkeypatch):
    monkeypatch.setattr(api.store, "airport", lambda c: {"code": c} if c == "DSS" else {})
    assert api._airport("DKR")["code"] == "DSS"


def test_validation():
    assert client.post("/api/recommend", json={**BODY, "month": 13}).status_code == 422
    assert client.post("/api/recommend", json={**BODY, "interests": ["ski"]}).status_code == 422
    assert client.post("/api/recommend", json={**BODY, "origin": "XXX"}).status_code == 422
    assert client.post("/api/recommend", json={**BODY, "passport": "ZZ"}).status_code == 422


def test_destination_and_options():
    r = client.post("/api/destination/ge", json=BODY).json()
    assert r["code"] == "GE" and len(r["climate"]["tmax"]) == 12 and r["why"]
    assert client.post("/api/destination/FR", json=BODY).status_code == 404
    o = client.get("/api/options").json()
    assert {"code": "SN", "name": "Sénégal"} in o["passports"]
    assert any(x["code"] == "IST" and x["city"] == "Istanbul" for x in o["origins"])


def test_flights_without_key():
    r = client.get("/api/flights", params={"origin": "IST", "destination": "TBS", "outbound": "2030-04-10"})
    assert r.status_code == 503 and "configurée" in r.json()["detail"]


def test_flights_parse():
    data = {
        "best_flights": [
            {
                "price": 9000,
                "total_duration": 150,
                "flights": [{"airline": "Pegasus", "departure_airport": {"id": "SAW", "time": "2030-04-10 07:00"}}],
                "layovers": [],
            },
        ],
        "other_flights": [{"price": 7000, "flights": [{"airline": "AJet"}], "layovers": [{"id": "ESB"}]}, {"flights": []}],
    }
    offers = flights.parse(data)
    assert [o["price"] for o in offers] == [7000, 9000] and offers[0]["stops"] == ["ESB"]


def test_health_and_sources():
    h = client.get("/api/health").json()
    assert h["ok"] and h["countries"] == 10 and h["flights"] is False
    assert client.get("/api/sources").status_code == 200


def test_preview_same_places_without_ai(monkeypatch):
    from touki import explain

    async def boom(*_):
        raise AssertionError("l'aperçu ne doit pas appeler l'IA")

    full = client.post("/api/recommend", json=BODY).json()
    monkeypatch.setattr(explain, "explain", boom)
    r = client.post("/api/preview", json=BODY)
    assert r.status_code == 200
    assert [x["code"] for x in r.json()["results"]] == [x["code"] for x in full["results"]]
