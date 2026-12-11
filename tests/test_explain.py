import asyncio

from touki import engine, explain

IST = {"code": "IST", "lat": 41.275, "lon": 28.752}


def result(code="GE"):
    return engine.evaluate(code, engine.Query("SN", "TR", IST, 4, 7, 1200))


def test_template_without_ai():
    texts, origin = asyncio.run(explain.explain([result()], 4))
    assert origin == "modele"
    assert texts["GE"].startswith("E-visa en ligne pour ton passeport, à ")
    assert "niveau 1 sur 4" in texts["GE"] and "  " not in texts["GE"]
    assert "17 °C" in texts["GE"] and "avril" in texts["GE"]


def test_grounding_rejects_invented_numbers():
    f = explain.facts(result(), 4)
    assert explain.grounded("Avril y est doux, 17 °C, à 1 349 km d'Istanbul.", f | {"distance_km": 1349})
    assert not explain.grounded("Le visa coûte 25 € et il fait 17 °C.", f)


def test_gemini_answer_is_checked(monkeypatch):
    async def fake(prompt):
        assert "avril" in prompt
        return {"GE": "Le visa se demande en ligne et avril y est doux, avec 17 °C.", "MA": "Il y fait 40 °C."}

    monkeypatch.setenv("GEMINI_API_KEY", "x")
    monkeypatch.setattr(explain, "_ask_gemini", fake)
    explain._cache.clear()
    texts, origin = asyncio.run(explain.explain([result("GE"), result("MA")], 4))
    assert texts["GE"].startswith("Le visa se demande")
    assert texts["MA"] == explain.template(result("MA"), 4)  # 40 °C inventé : rejeté
    assert origin == "mixte"


def test_rank_models():
    assert explain.rank_models(["gemini-3.5-flash", "gemini-3.5-flash-lite", "gemini-2.5-flash-image"]) == [
        "gemini-3.5-flash-lite",
        "gemini-3.5-flash",
    ]


def test_grounding_rejects_numbers_written_in_words():
    f = explain.facts(result(), 4)
    assert not explain.grounded("Tu peux rester quatre-vingt-dix jours sans visa.", f)
    assert explain.grounded("Un e-visa suffit, et tu restes sur place une semaine.", f)
