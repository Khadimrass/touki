from pathlib import Path

import pytest

from touki import rates, store

FIXTURES = Path(__file__).parent / "fixtures"
OFFLINE_RATES = {"base": "EUR", "date": "2026-12-09", "rates": {**rates.FALLBACK["rates"], **rates.PEGGED_TO_EUR}, "live": False}


@pytest.fixture(autouse=True)
def fixture_data(monkeypatch):
    """Données de test (voir fixtures/README.md), taux hors ligne, pas de clés."""
    monkeypatch.setattr(store, "DATA", FIXTURES)
    store.reload()

    async def fake_rates():
        return OFFLINE_RATES

    monkeypatch.setattr("touki.api.eur_rates", fake_rates)
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    monkeypatch.delenv("SERPAPI_API_KEY", raising=False)
    yield
    store.reload()
