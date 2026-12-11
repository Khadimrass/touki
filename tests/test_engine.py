from touki import engine, store

IST = {"code": "IST", "lat": 41.275, "lon": 28.752}


def q(**kw):
    base = dict(passport="SN", home_country="TR", home_airport=IST, month=4, days=7, budget_eur=1200)
    return engine.Query(**{**base, **kw})


def test_exclusions_visa_embassy_home_level4():
    codes = [r["code"] for r in engine.rank(q(), limit=10)]
    assert "FR" not in codes and "TR" not in codes  # visa à l'ambassade, pays de résidence
    assert "SN" not in codes  # pays du passeport
    assert "NP" not in codes  # niveau 4
    assert {"MA", "GE", "MY", "SC", "MG"} <= set(codes)


def test_embassy_visa_can_be_included_with_low_score():
    r = engine.evaluate("FR", q(include_embassy_visa=True))
    assert r and r["criteria"]["visa"]["score"] == 0.2


def test_scores_follow_the_rules():
    ma = engine.evaluate("MA", q())["criteria"]
    assert ma["visa"]["label"] == "Sans visa, 90 jours"
    assert ma["safety"]["score"] == 0.7 and ma["safety"]["level"] == 2
    assert ma["weather"]["score"] > 0.85  # 24 °C, peu de pluie
    my = engine.evaluate("MY", q())["criteria"]["weather"]
    assert my["score"] < 0.4 and my["label"] == "33 °C, saison des pluies"


def test_budget_scales_from_madagascar_anchor():
    b = engine.evaluate("FR", q(include_embassy_visa=True))["criteria"]["budget"]
    assert b["daily_eur"] == round(23 * 0.90 / 0.30, 1)  # 69 €
    assert engine.daily_cost_eur("UZ", "confort") == 41 * 0.25 / 0.30
    assert engine.evaluate("NP", q()) is None


def test_interests_change_the_ranking():
    assert "UZ" not in [r["code"] for r in engine.rank(q(interests={"mer"}), 10)]  # pays sans côte
    hot = engine.evaluate("MY", q(interests={"chaleur"}))["criteria"]["weather"]["score"]
    assert hot > engine.evaluate("MY", q())["criteria"]["weather"]["score"]
    near = engine.rank(q(interests={"proche"}), 10)
    assert near[0]["km"] < 3000


def test_month_matters():
    july = engine.evaluate("UZ", q(month=7))["criteria"]["weather"]
    april = engine.evaluate("UZ", q(month=4))["criteria"]["weather"]
    assert april["score"] > july["score"] and july["tmax"] == 35


def test_missing_data_is_neutral_not_fatal():
    r = engine.evaluate("NP", q(passport="FR"))
    assert r is None  # niveau 4 reste exclu
    uz = engine.evaluate("UZ", q())["criteria"]["safety"]
    assert uz["score"] == 0.5 and uz["label"] == "Pas d'avis publié"


def test_geometry():
    ge = store.countries()["GE"]["airport"]
    assert 1300 < store.distance_km(IST, ge) < 1400
    assert 75 < store.bearing(IST, ge) < 90
