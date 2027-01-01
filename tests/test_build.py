from touki.build import build, sources

COUNTRIES = [
    {
        "cca2": "MM",
        "cca3": "MMR",
        "name": {"common": "Myanmar", "official": "Republic of the Union of Myanmar"},
        "altSpellings": ["MM", "Burma"],
    },
    {"cca2": "MA", "cca3": "MAR", "name": {"common": "Morocco", "official": "Kingdom of Morocco"}, "altSpellings": ["MA"]},
    {"cca2": "CI", "cca3": "CIV", "name": {"common": "Ivory Coast", "official": "Republic of Côte d'Ivoire"}, "altSpellings": ["CI"]},
]


def test_requirements():
    assert build.normalize_requirement("90") == {"kind": "visa_free", "days": 90}
    assert build.normalize_requirement("e-visa") == {"kind": "e_visa"}
    assert build.normalize_requirement("-1") == {"kind": "home"}


def test_advisory_titles_are_matched_to_countries():
    items = [
        {"Title": "Burma (Myanmar) - Level 4: Do Not Travel", "Published": "2026-05-08T00:00:00"},
        {"Title": "Morocco - Level 2: Exercise Increased Caution", "Published": "2026-09-04T10:00:00"},
        {"Title": "The Côte d\u2019Ivoire Travel Advisory - Level 1: Exercise Normal Precautions"},
        {"Title": "Atlantis - Level 1: Exercise Normal Precautions"},
        {"Title": "Worldwide Caution"},
    ]
    out, unmatched = build.build_safety(items, COUNTRIES)
    assert out["MM"]["level"] == 4 and out["MA"] == {
        "level": 2,
        "date": "2026-09-04",
        "title": "Morocco - Level 2: Exercise Increased Caution",
    }
    assert out["CI"]["level"] == 1
    assert unmatched == ["Atlantis"]


def test_prices_and_climate():
    rows = [
        {"countryiso3code": "MAR", "value": 0.35, "date": "2023"},
        {"countryiso3code": "MAR", "value": 0.3712, "date": "2024"},
        {"countryiso3code": "MAR", "value": None, "date": "2025"},
        {"countryiso3code": "", "value": 1.0, "date": "2024"},
    ]
    levels = sources.latest(rows)
    assert levels == {"MAR": (0.3712, 2024)}
    assert build.build_prices(levels, COUNTRIES) == {"MA": {"pli": 0.3712, "year": 2024}}
    daily = {
        "time": ["2023-04-01", "2023-04-02", "2024-04-01", "2024-05-01"],
        "temperature_2m_max": [20.0, 22.0, 24.0, 30.0],
        "precipitation_sum": [0.0, 5.0, 2.0, None],
    }
    m = build.monthly_climate(daily)
    assert m["tmax"][3] == 22.0 and m["tmax"][4] == 30.0 and m["tmax"][0] is None
    assert m["precip"][3] == 4 and m["wet_days"][3] == 1.0


def test_absurd_price_levels_are_left_out():
    # Valeurs réelles de la Banque mondiale le 31 décembre 2026, calculées avec des taux de change officiels trompeurs.
    raw = [{"cca2": a, "cca3": b} for a, b in (("LR", "LBR"), ("IR", "IRN"), ("SO", "SOM"), ("NG", "NGA"), ("CH", "CHE"))]
    levels = {"LBR": (0.0024, 2024), "IRN": (2.2448, 2023), "SOM": (0.00001, 2017), "NGA": (0.1284, 2025), "CHE": (1.12, 2025)}
    assert set(build.build_prices(levels, raw)) == {"NG", "CH"}


def test_dakar_uses_the_airport_airlines_fly_to():
    airports = {"SN": [("DKR", {"city": "Dakar", "name": "Leopold Sedar Senghor International Airport"}), ("DSS", {"city": "Diass"})]}
    assert build.pick_gateway({"cca2": "SN", "capital": ["Dakar"]}, airports)[0] == "DSS"


def test_gateway_prefers_capital_international_and_overrides():
    country = {"cca2": "GB", "capital": ["London"]}
    airports = {
        "GB": [
            ("BQH", {"city": "London", "name": "London Biggin Hill Airport"}),
            ("LHR", {"city": "London", "name": "London Heathrow Airport"}),
        ]
    }
    assert build.pick_gateway(country, airports)[0] == "LHR"
    ge = {"cca2": "GE", "capital": ["Tbilisi"]}
    assert (
        build.pick_gateway(
            ge,
            {
                "GE": [
                    ("BUS", {"city": "Batumi", "name": "Batumi International Airport"}),
                    ("TBS", {"city": "Tbilisi", "name": "Tbilisi International Airport"}),
                ]
            },
        )[0]
        == "TBS"
    )


def _country(code):
    return {"code": code, "airport": {"lat": 1.0, "lon": 2.0}}


def test_climate_is_incremental_and_stops_on_daily_quota(monkeypatch):
    daily = {"time": ["2024-04-01"], "temperature_2m_max": [25.0], "precipitation_sum": [0.0]}
    calls = []

    def fake_point(c, lat, lon, start, end):
        calls.append(1)
        if len(calls) == 2:
            raise sources.RateLimited("minute", "Minutely API request limit exceeded")
        if len(calls) == 4:
            raise sources.RateLimited("day", "Daily API request limit exceeded")
        return daily

    monkeypatch.setattr(sources, "climate_point", fake_point)
    slept = []
    existing = {"MA": {"tmax": [1] * 12}, "XX": {"tmax": [0] * 12}}
    out, missing = build.build_climate(None, [_country(k) for k in ["MA", "GE", "MY", "SC"]], existing, sleep=slept.append, clock=lambda: 0)
    assert set(out) == {"MA", "GE", "MY"}  # MA gardé, XX retiré, GE et MY ajoutés
    assert out["MA"] == {"tmax": [1] * 12}
    assert missing == ["SC"]
    assert 65 in slept  # pause après le quota par minute


def test_climate_stops_when_time_is_up(monkeypatch):
    monkeypatch.setattr(sources, "climate_point", lambda *a: {"time": [], "temperature_2m_max": [], "precipitation_sum": []})
    ticks = iter([0, 0, 10**9, 10**9])
    out, missing = build.build_climate(None, [_country(k) for k in ["MA", "GE", "MY"]], {}, sleep=lambda s: None, clock=lambda: next(ticks))
    assert list(out) == ["MA"]
    assert missing == ["GE", "MY"]
