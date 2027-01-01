# TOUKI: where to go with your passport

[Français](README.md) | **English**

TOUKI answers one question: "I leave from this city, that month, for so many days, with this budget. Where should I go?" It compares every country in the world for your passport and ranks destinations on four criteria: visa, budget, weather in the chosen month and safety.

The idea comes from a Senegalese passport: with it, most comparison sites suggest countries you cannot enter without spending weeks on an embassy application. TOUKI starts from the passport, not from the destination.

**Online, in English and in French: https://touki-gob8.onrender.com/?lang=en** (Render free plan: the first load can take a minute.)

![Results: five ranked destinations and the distance rose](docs/resultats.png)

The screenshots show the French version, run locally with the data of 1 January 2027. Run locally, the sentences are the ones built without AI, and the exchange rates are the fallback ones.

## What the site does

- **A search sentence.** "I'm leaving from Istanbul in April for 7 days with 60,000 TRY, flight included", plus what you like (the sea, warm weather, cool weather, not too far).
- **Five ranked destinations**, each with the flight, the stay and their total, what is left of the budget, a reason to go and one thing to know. If nothing fits the budget, the site says how much is missing and suggests a budget that works.
- **The distance rose**: each destination sits in its direction from the departure city, at its straight-line distance.
- **The destination page**: visa rules, safety level and advisory date, highs for the twelve months, budget with the flight. The "Search flights" button queries Google Flights and replaces the recorded or estimated price with today's.
- **A comparison** of three destinations, with the cheapest and the warmest in the title; on a phone, all three stay visible for each criterion.
- **Explanations** written by Gemini, then checked: every number and every comparison ("the cheapest") must come from the data, in both languages. Otherwise, a sentence built without AI replaces it.

## The data

All the data is public and rebuilt automatically by the **Données** workflow (every day, or by hand).

| Criterion | Source | File |
|---|---|---|
| Visa | [Passport Index dataset](https://github.com/ilyankou/passport-index-dataset) | `touki/data/visas.json` |
| Safety | [US Department of State](https://travel.state.gov/en/international-travel/travel-advisories.html), travel advisories | `touki/data/safety.json` |
| Cost of living | World Bank: PPP conversion factor ([PA.NUS.PPP](https://data.worldbank.org/indicator/PA.NUS.PPP)) divided by the official exchange rate (PA.NUS.FCRF) | `touki/data/prices.json` |
| Weather | [Open-Meteo](https://open-meteo.com/en/docs/historical-weather-api), daily readings 2022 to 2024 at the main airport | `touki/data/climate.json` |
| Countries and airports | [mledoze/countries](https://github.com/mledoze/countries), [mwgg/Airports](https://github.com/mwgg/Airports) | `touki/data/countries.json` |
| Exchange rates | European Central Bank, through [Frankfurter](https://www.frankfurter.app) | on the fly |
| Flights | Google Flights, through [SerpApi](https://serpapi.com) | on request |

Open-Meteo's free quota does not allow three years of readings for 192 countries in one go. The weather build is therefore incremental: each run fills in missing countries until the quota is reached, and `meta.json` lists what is left. All 192 countries have been covered since 22 December 2026.

## Scoring rules

Each criterion scores from 0 to 1. The ranking weighs them: visa 30%, budget 25%, weather 25%, safety 20%.

- **Visa**: visa-free 1; electronic authorisation 0.9; visa on arrival 0.85; e-visa 0.75; embassy visa 0.2 (left out unless requested).
- **Safety**: level 1 scores 1; level 2, 0.7; level 3, 0.3; level 4 is left out; no advisory, 0.5.
- **Weather**: the average high of the month should fall between 20 and 29 °C (26 to 33 °C with "warm weather", 14 to 22 °C with "cool weather"); rainy days take away up to 70% of the score.
- **Budget**: return flight and stay, compared with the total budget. Up to half of the budget, full marks; beyond that the score drops; above the budget it is zero, and the destination comes after all those that fit. If nothing fits, the cheapest come first.
  - The stay starts from a sourced reference, €23 a day on a small budget and €41 in comfort in Madagascar ([Le Mag Voyage](https://www.lemagvoyage.fr/madagascar/mois-moins-cher-partir-madagascar/)), adjusted to each country's price level. Price levels distorted by the official exchange rate (Liberia, Somalia, Syria, Iran) are left out.
  - The flight comes from a Google Flights reading when the route is one of them (`touki/data/fares.json`, 9 routes read on 1 January 2027 for February), otherwise from an estimate: a power of the distance, with a factor for sub-Saharan Africa, where flying costs more for the same distance. Hiding each route in turn, the estimate is off by 25% on average and 60% at worst: an order of magnitude, not a price. `scripts/calibrer_vols.py` redoes the calculation.

The rules are written in plain code in `touki/engine.py` and tested.

## Two languages

Each text is written in French and in English side by side, in the code that uses it (`t("français", "English")`), on the site as on the server. The API answers in English with `?langue=en`. Tests check that no French is left in an English answer and that both languages give the same ranking.

## Architecture

```mermaid
flowchart LR
    UI[React · TypeScript<br/>Vite, Tailwind] -- POST /api/recommend --> API[FastAPI]
    API --> EN[engine.py<br/>four criteria]
    API --> EX[explain.py<br/>Gemini + checks]
    API --> FL[flights.py<br/>SerpApi, 6 h cache]
    EN --> D[(touki/data<br/>JSON)]
    WF[Données workflow<br/>GitHub Actions] -- rebuilds --> D
```

## Run it locally

```bash
# API (Python 3.12)
pip install -e ".[dev]"
export GEMINI_API_KEY=...     # optional: without a key, sentences are built without AI
export SERPAPI_API_KEY=...    # optional: without a key, flight search is off
uvicorn touki.api:app --reload

# Site (Node 22)
cd frontend && npm install && npm run dev
```

## Tests

```bash
pytest -q && ruff check .
cd frontend && npm run lint && npm run typecheck && npm test
```

## Limits

TOUKI helps you choose, it does not replace the embassy. Visa rules change: always check before you book. The cost on the ground is an estimate from a single reference and the national price level; the weather is that of the main airport, not of the whole country. For layovers and transit visas, use [Escale](https://github.com/Khadimrass/escale-).

## Credits

Logo: [Coupon icons created by Magnific – Flaticon](https://www.flaticon.com/fr/icones-gratuites/coupon).
Flags: [flag-icons](https://github.com/lipis/flag-icons) (MIT licence).
