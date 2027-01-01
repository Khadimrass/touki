"""« Pourquoi y aller » et « À savoir » : deux phrases par destination, rédigées par Gemini à partir des faits calculés.

Gemini ne reçoit que les faits du classement et doit s'y tenir : une explication qui contient
un nombre ou une comparaison absents des faits est rejetée et remplacée par une phrase construite sans IA.
Sans clé Gemini, ou si Gemini ne répond pas, ce sont aussi ces phrases-là qui s'affichent.
"""

from __future__ import annotations

import json
import os
import re
import time

from .langue import courante, t

MONTHS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"]
MONTHS_EN = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]
_cache: dict[str, tuple[float, dict]] = {}
CACHE_SECONDS = 24 * 3600
_models: list[str] | None = None
_EXCLUDED = ("image", "tts", "audio", "live", "embedding", "thinking", "exp", "robotics", "computer", "learnlm", "8b")


def _mois(month: int) -> str:
    return t(MONTHS, MONTHS_EN)[month - 1]


def _month_in(month: int) -> str:
    return f"{t('en', 'in')} {_mois(month)}"


def strengths(r: dict, results: list[dict], month: int) -> list[str]:
    """Les raisons d'y aller, de la plus parlante à la moins parlante. « De la liste » : comparé aux autres résultats."""
    c, others, out = r["criteria"], [x for x in results if x["code"] != r["code"]], []
    b, w = c["budget"], c["weather"]

    def first(value) -> bool:
        """Vrai si cette destination a seule la plus petite valeur, et si toutes les valeurs sont connues."""
        mine, rest = value(r), [value(x) for x in others]
        return bool(rest) and mine is not None and None not in rest and mine < min(rest)

    cheapest, nearest = first(lambda x: x["criteria"]["budget"].get("total_eur")), first(lambda x: x["km"])
    if cheapest and nearest:
        out.append(t("c'est le voyage le moins cher et le plus proche de la liste", "it is the cheapest and nearest trip on the list"))
    elif cheapest:
        out.append(t("c'est le voyage le moins cher de la liste", "it is the cheapest trip on the list"))
    if c["visa"]["kind"] == "visa_free":
        out.append(t("tu entres sans visa", "you enter without a visa"))
    if nearest and not cheapest:
        out.append(t("c'est la destination la plus proche de la liste", "it is the nearest destination on the list"))
    if first(lambda x: -x["criteria"]["weather"]["score"] if x["criteria"]["weather"].get("tmax") is not None else None):
        out.append(t(f"c'est la meilleure météo de la liste {_month_in(month)}", f"it has the best weather on the list {_month_in(month)}"))
    elif w.get("tmax") is not None and 20 <= w["tmax"] <= 32 and w["wet_days"] < 4:
        out.append(t(f"il fait bon et il pleut peu {_month_in(month)}", f"it is pleasantly warm and mostly dry {_month_in(month)}"))
    if first(lambda x: x["criteria"]["budget"].get("onsite_eur")):
        out.append(t("la vie sur place y est la moins chère de la liste", "daily life there is the cheapest on the list"))
    if b.get("share") is not None and b["share"] <= 0.5:
        out.append(t("le voyage prend moins de la moitié de ton budget", "the trip takes less than half of your budget"))
    elif b.get("share") is not None and b["share"] <= 2 / 3:
        out.append(t("il te reste plus d'un tiers de ton budget", "you keep more than a third of your budget"))
    if c["safety"].get("level") == 1:
        out.append(t("les conseils aux voyageurs ne signalent pas de risque particulier", "the travel advisory reports no particular risk"))
    return out or [t("elle passe tous tes filtres", "it passes all your filters")]


def cautions(r: dict, results: list[dict], month: int) -> list[str]:
    """Ce qui peut gêner, du plus important au moins important."""
    c, others, out = r["criteria"], [x for x in results if x["code"] != r["code"]], []
    b, w = c["budget"], c["weather"]

    def last(value) -> bool:
        mine, rest = value(r), [value(x) for x in others]
        return len(rest) >= 2 and mine is not None and None not in rest and mine > max(rest)

    if b.get("fits") is False:
        out.append(t("le voyage dépasse ton budget", "the trip is over your budget"))
    if c["safety"].get("level") == 3:
        out.append(
            t("les conseils aux voyageurs demandent de réfléchir avant de partir", "the travel advisory asks you to reconsider going")
        )
    if c["safety"].get("level") is None:
        out.append(t("aucun conseil aux voyageurs n'est publié pour ce pays", "no travel advisory is published for this country"))
    kind = c["visa"]["kind"]
    if kind == "required":
        out.append(
            t(
                "le visa se demande à l'ambassade, et son prix n'est pas compté",
                "the visa is requested at the embassy, and its price is not included",
            )
        )
    elif kind in ("e_visa", "eta"):
        out.append(
            t(
                "l'autorisation d'entrée se demande avant de partir, et son prix n'est pas compté",
                "you apply for entry before leaving, and the fee is not included",
            )
        )
    elif kind == "on_arrival":
        out.append(t("le prix du visa à l'arrivée n'est pas compté", "the price of the visa on arrival is not included"))
    if b.get("daily_eur") is None:
        out.append(t("le coût sur place est inconnu", "the cost on the ground is unknown"))
    if w.get("tmax") is not None:
        tmax = w["tmax"]
        heat = t("froid", "cold") if tmax < 12 else t("frais", "cool") if tmax < 18 else t("très chaud", "very hot") if tmax >= 35 else None
        rain = (
            t("c'est la saison des pluies", "it is the rainy season")
            if w["wet_days"] >= 12
            else t("il pleut souvent", "it often rains")
            if w["wet_days"] >= 6
            else None
        )
        signs = [x for x in (heat and t(f"il fait {heat}", f"it is {heat}"), rain) if x]
        if signs:
            out.append(f"{t(' et ', ' and ').join(signs)} {_month_in(month)}")
    if last(lambda x: x["criteria"]["budget"].get("total_eur")):
        out.append(t("c'est le voyage le plus cher de la liste", "it is the most expensive trip on the list"))
    if last(lambda x: x["km"]):
        out.append(t("c'est la destination la plus lointaine de la liste", "it is the farthest destination on the list"))
    if b.get("flight_kind") == "estimation":
        out.append(
            t(
                "le prix du vol est une estimation : cherche le prix du jour sur la fiche",
                "the flight price is an estimate: search today's price on the details page",
            )
        )
    return out or [
        t("le prix du vol change chaque jour : cherche-le sur la fiche", "the flight price changes daily: search it on the details page")
    ]


def facts(r: dict, month: int, results: list[dict] | None = None) -> dict:
    """Ce que Gemini reçoit. Les montants restent dehors : la carte les montre déjà, dans la monnaie du voyageur."""
    c, results = r["criteria"], results or [r]
    return {
        "pays": r["name"],
        "ville": r["city"],
        "distance_km": r["km"],
        "visa": c["visa"]["label"],
        "securite": c["safety"]["label"],
        "meteo": f"{c['weather']['label']} {_month_in(month)}",
        "atouts": strengths(r, results, month),
        "limites": cautions(r, results, month),
    }


def _sentence(parts: list[str]) -> str:
    """Les deux premiers points, une phrase chacun."""
    return " ".join(f"{p[0].upper()}{p[1:]}." for p in parts[:2])


def template(r: dict, month: int, results: list[dict] | None = None) -> dict[str, str]:
    """Une raison d'y aller et une chose à savoir, construites sans IA à partir des mêmes faits."""
    f = facts(r, month, results)
    return {"why": _sentence(f["atouts"]), "note": _sentence(f["limites"])}


def numbers(text: str) -> set[str]:
    if courante() == "en":
        text = re.sub(r"(?<=\d),(?=\d{3}\b)", "", text)  # 1,349 km : la virgule sépare les milliers
    return {n.replace(" ", "").replace(" ", "").replace(",", ".") for n in re.findall(r"\d[\d\s ]*(?:[.,]\d+)?", text)}


# Un nombre écrit en lettres échapperait à la vérification : il fait rejeter la phrase.
NUMBER_WORDS = re.compile(
    r"\b(deux|trois|quatre|cinq|six|sept|huit|dix|onze|douze|treize|quatorze|quinze|seize|vingt|trente|quarante|cinquante|soixante|cents?|mille)\b",
    re.I,
)


NUMBER_WORDS_EN = re.compile(
    r"\b(two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|(?:thir|four|fif|six|seven|eigh|nine)teen|"
    r"twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundreds?|thousands?)\b",
    re.I,
)


# « Le moins cher », « the warmest » : une comparaison n'est permise que si elle figure dans les faits.
COMPARISONS = re.compile(r"\b(?:le|la|les) (?:plus|moins) (\w{4,})|\b(meilleure?)s?\b", re.I)
COMPARISONS_EN = re.compile(
    r"\b(?:most|least) (\w+)|\b(cheapest|nearest|closest|farthest|furthest|warmest|hottest|coldest|driest|safest|best)\b", re.I
)


def grounded(text: str, fact: dict) -> bool:
    """Chaque nombre du texte doit figurer dans les faits, écrit en chiffres, et chaque comparaison aussi."""
    if t(NUMBER_WORDS, NUMBER_WORDS_EN).search(text):
        return False
    compared = {(a or b).lower()[:5] for a, b in t(COMPARISONS, COMPARISONS_EN).findall(json.dumps(fact, ensure_ascii=False))}
    if not {(a or b).lower()[:5] for a, b in t(COMPARISONS, COMPARISONS_EN).findall(text)} <= compared:
        return False
    known = numbers(json.dumps(fact, ensure_ascii=False)) | {str(int(float(v))) for v in fact.values() if isinstance(v, int | float)}
    known |= {n.split(".")[0] for n in known}
    return all(n.split(".")[0] in known or n in known for n in numbers(text))


def rank_models(names: list[str]) -> list[str]:
    def version(n: str) -> float:
        m = re.search(r"gemini-(\d+(?:\.\d+)?)", n)
        return float(m.group(1)) if m else 0.0

    flash = [n for n in names if "flash" in n and n.startswith("gemini-") and not any(x in n for x in _EXCLUDED)]
    return sorted(set(flash), key=lambda n: ("preview" in n, "lite" not in n, "latest" in n, -version(n), len(n), n))


async def _ask_gemini(prompt: str) -> dict:
    global _models
    from google import genai
    from google.genai import errors, types

    client = genai.Client(api_key=os.environ["GEMINI_API_KEY"])
    if _models is None:
        env = [m.strip() for m in os.environ.get("GEMINI_MODELS", "").split(",") if m.strip()]
        if env:
            _models = env
        else:
            names = []
            async for m in await client.aio.models.list():
                if "generateContent" in (m.supported_actions or []) and m.name:
                    names.append(m.name.removeprefix("models/"))
            _models = rank_models(names)[:4]
    last: Exception | None = None
    for model in _models:
        try:
            resp = await client.aio.models.generate_content(
                model=model,
                contents=prompt,
                config=types.GenerateContentConfig(response_mime_type="application/json"),
            )
            return json.loads(resp.text or "{}")
        except (errors.APIError, json.JSONDecodeError) as e:
            last = e
    raise RuntimeError(f"Gemini indisponible : {last}")


PROMPT = """Tu aides un voyageur à choisir une destination pour {mois}. Pour chaque destination ci-dessous, écris deux phrases courtes, en français, en tutoyant :
- "why" : pourquoi y aller, à partir des atouts ;
- "note" : ce qu'il faut savoir avant de choisir, à partir des limites. Elle s'affiche après « À savoir : », ne répète pas ces mots.
Règles : n'utilise que les faits donnés ; garde un ou deux atouts et une ou deux limites, les premiers sont les plus importants ; ne donne ni prix, ni distance, ni température, ils sont déjà affichés ; n'ajoute aucun lieu, aucune activité, aucune comparaison qui n'y figure pas ; 120 caractères au plus par phrase ; ne répète pas le nom du pays.
Réponds uniquement en JSON : un objet dont les clés sont les codes de pays et les valeurs des objets {{"why": "...", "note": "..."}}.

Faits :
{faits}"""

PROMPT_EN = """You help a traveller choose a destination for {mois}. For each destination below, write two short sentences, in plain English, speaking to the traveller as "you":
- "why": why go there, based on "atouts" (strengths);
- "note": what to know before choosing, based on "limites" (drawbacks). It is shown after "Good to know:", do not repeat those words.
Rules: use only the facts given; keep one or two strengths and one or two drawbacks, the first ones matter most; give no price, distance or temperature, they are already shown; add no place, activity or comparison that is not there; 120 characters at most per sentence; do not repeat the country name.
Reply only in JSON: an object whose keys are the country codes and whose values are objects {{"why": "...", "note": "..."}}.

Facts:
{faits}"""


def _accepted(answer: object, fact: dict) -> dict[str, str] | None:
    """Les deux phrases de Gemini, ou None si l'une manque, déborde ou affirme ce qui n'est pas dans les faits."""
    if not isinstance(answer, dict):
        return None
    texts = {k: answer.get(k) for k in ("why", "note")}
    if all(isinstance(v, str) and 12 <= len(v) <= 220 and grounded(v, fact) for v in texts.values()):
        return {k: v.strip() for k, v in texts.items()}
    return None


async def explain(results: list[dict], month: int, use_ai: bool = True) -> tuple[dict[str, dict[str, str]], str]:
    """Renvoie ({code: {why, note}}, origine) où origine vaut « gemini », « mixte » ou « modele »."""
    base = {r["code"]: template(r, month, results) for r in results}
    if not use_ai or not os.environ.get("GEMINI_API_KEY") or not results:
        return base, "modele"
    all_facts = {r["code"]: facts(r, month, results) for r in results}
    key = json.dumps([courante(), month, all_facts], sort_keys=True, ensure_ascii=False)
    hit = _cache.get(key)
    if hit and time.time() - hit[0] < CACHE_SECONDS:
        return hit[1]
    try:
        answer = await _ask_gemini(
            t(PROMPT, PROMPT_EN).format(mois=_mois(month), faits=json.dumps(all_facts, ensure_ascii=False, indent=1))
        )
    except Exception:  # noqa: BLE001 - toute panne de Gemini : on garde les phrases sans IA
        return base, "modele"
    out, from_ai = {}, 0
    for code, fallback in base.items():
        texts = _accepted(answer.get(code), all_facts[code]) if isinstance(answer, dict) else None
        out[code] = texts or fallback
        from_ai += texts is not None
    origin = "gemini" if from_ai == len(base) else "mixte" if from_ai else "modele"
    _cache[key] = (time.time(), (out, origin))
    return out, origin
