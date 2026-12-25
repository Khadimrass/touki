import json
from pathlib import Path

from touki import names, store

DATA = Path(__file__).resolve().parent.parent / "touki" / "data"


def test_every_passport_has_a_name(monkeypatch):
    """Sur les vraies données : aucun passeport n'est affiché sous la forme d'un code de deux lettres."""
    monkeypatch.setattr(store, "DATA", DATA)
    store.reload()
    codes = [p for p in store.visas() if names.passport(p, store.countries()) == p]
    assert codes == []


def test_translations_match_the_source():
    """Chaque ville traduite existe bien dans les données : une faute de frappe la laisserait en anglais."""
    source = {c["code"]: c["city"] for c in json.loads((DATA / "countries.json").read_text(encoding="utf-8"))}
    assert {k: source.get(k) for k in names.CITIES} == {k: v[0] for k, v in names.CITIES.items()}


def test_city_changed_by_the_source_is_kept():
    c = {"code": "EG", "city": "Alexandria", "name_fr": "Égypte"}
    assert names.in_french(c)["city"] == "Alexandria"
    assert names.in_french({**c, "city": "Cairo"})["city"] == "Le Caire"
