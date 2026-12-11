from touki.build import build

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
        {"Title": "Côte d'Ivoire - Level 1: Exercise Normal Precautions"},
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
    assert build.build_prices(
        [{"countryiso3code": "MAR", "value": 0.3712, "date": "2024"}, {"countryiso3code": "MAR", "value": None, "date": "2024"}], COUNTRIES
    ) == {"MA": {"pli": 0.3712, "year": 2024}}
    daily = {
        "time": ["2023-04-01", "2023-04-02", "2024-04-01", "2024-05-01"],
        "temperature_2m_max": [20.0, 22.0, 24.0, 30.0],
        "precipitation_sum": [0.0, 5.0, 2.0, None],
    }
    m = build.monthly_climate(daily)
    assert m["tmax"][3] == 22.0 and m["tmax"][4] == 30.0 and m["tmax"][0] is None
    assert m["precip"][3] == 4 and m["wet_days"][3] == 1.0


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
