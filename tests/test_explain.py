import asyncio

from touki import engine, explain

IST = {"code": "IST", "lat": 41.275, "lon": 28.752}


def result(code="GE"):
    return engine.evaluate(code, engine.Query("SN", "TR", IST, 4, 7, 1200))


def test_template_without_ai():
    texts, origin = asyncio.run(explain.explain([result()], 4))
    assert origin == "modele"
    assert texts["GE"]["why"].endswith(".") and "de la liste" not in texts["GE"]["why"]  # seule, elle ne se compare à rien
    assert texts["GE"]["note"].startswith("L'autorisation d'entrée se demande avant de partir")


def test_sentences_compare_the_results():
    results = [result(c) for c in ("GE", "MA", "MG")]
    texts, _ = asyncio.run(explain.explain(results, 4))
    cheapest = min(results, key=lambda r: r["criteria"]["budget"]["total_eur"])["code"]
    assert [c for c in texts if "le moins cher" in texts[c]["why"]] == [cheapest]
    assert "sans visa" in texts["MA"]["why"]


def test_over_budget_is_said_first():
    poor = engine.evaluate("MA", engine.Query("SN", "TR", IST, 4, 7, 100))
    assert explain.template(poor, 4)["note"].startswith("Le voyage dépasse ton budget")


def test_invented_comparison_is_rejected():
    f = explain.facts(result(), 4)
    assert not explain.grounded("C'est le voyage le moins cher de la liste.", f)
    assert explain.grounded("C'est le voyage le moins cher.", f | {"atouts": ["c'est le voyage le moins cher de la liste"]})


def test_grounding_rejects_invented_numbers():
    f = explain.facts(result(), 4)
    assert explain.grounded("Avril y est doux, 17 °C, à 1 349 km d'Istanbul.", f | {"distance_km": 1349})
    assert not explain.grounded("Le visa coûte 25 € et il fait 17 °C.", f)


def test_gemini_answer_is_checked(monkeypatch):
    async def fake(prompt):
        assert "avril" in prompt
        return {
            "GE": {"why": "Le visa se demande en ligne et avril y est doux.", "note": "Son prix n'est pas compté."},
            "MA": {"why": "Il y fait 40 °C.", "note": "Il pleut souvent en avril."},
        }

    monkeypatch.setenv("GEMINI_API_KEY", "x")
    monkeypatch.setattr(explain, "_ask_gemini", fake)
    explain._cache.clear()
    texts, origin = asyncio.run(explain.explain([result("GE"), result("MA")], 4))
    assert texts["GE"]["why"].startswith("Le visa se demande")
    assert texts["MA"] == explain.template(result("MA"), 4, [result("GE"), result("MA")])  # 40 °C inventé : rejeté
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
