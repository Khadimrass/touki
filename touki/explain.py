"""« Pourquoi ce choix » : une ou deux phrases par destination, rédigées par Gemini à partir des faits calculés.

Gemini ne reçoit que les faits du classement et doit s'y tenir : une explication qui contient
un nombre absent des faits est rejetée et remplacée par une phrase construite sans IA.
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


def facts(r: dict, month: int) -> dict:
    c = r["criteria"]
    return {
        "pays": r["name"],
        "ville": r["city"],
        "distance_km": r["km"],
        "visa": c["visa"]["label"],
        "securite": c["safety"]["label"],
        "meteo": f"{c['weather']['label']} {t('en', 'in')} {_mois(month)}",
        "cout_par_jour_eur": round(c["budget"]["daily_eur"]) if c["budget"].get("daily_eur") is not None else None,
    }


def template(r: dict, month: int) -> str:
    """Phrases construites sans IA, à partir des mêmes faits."""
    c = r["criteria"]
    if courante() == "en":
        return _template_en(r, month)
    km = f"{r['km']:,}".replace(",", "\u202f")
    out = [f"{c['visa']['label']} pour ton passeport, à {km} km."]
    if c["safety"].get("level"):
        out.append(f"Conseils aux voyageurs : niveau {c['safety']['level']} sur 4.")
    if c["weather"].get("tmax") is not None:
        out.append(f"En {MONTHS[month - 1]} : {c['weather']['label']}.")
    if c["budget"].get("daily_eur") is not None:
        out.append(f"Sur place, environ {c['budget']['daily_eur']:.0f} € par jour.")
    return " ".join(out)


def _template_en(r: dict, month: int) -> str:
    c = r["criteria"]
    out = [f"{c['visa']['label']} for your passport, {r['km']:,} km away."]
    if c["safety"].get("level"):
        out.append(f"Travel advisory: level {c['safety']['level']} of 4.")
    if c["weather"].get("tmax") is not None:
        out.append(f"In {_mois(month)}: {c['weather']['label']}.")
    if c["budget"].get("daily_eur") is not None:
        out.append(f"On the ground, about €{c['budget']['daily_eur']:.0f} a day.")
    return " ".join(out)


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


def grounded(text: str, fact: dict) -> bool:
    """Chaque nombre du texte doit figurer dans les faits, écrit en chiffres."""
    if t(NUMBER_WORDS, NUMBER_WORDS_EN).search(text):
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


PROMPT = """Tu aides un voyageur à choisir une destination. Pour chaque destination ci-dessous, écris une ou deux phrases courtes, en français, en tutoyant, qui expliquent pourquoi elle lui convient pour {mois}.
Règles : n'utilise que les faits donnés ; écris les nombres en chiffres, tels qu'ils figurent dans les faits ; n'ajoute aucun chiffre, aucun lieu, aucune activité qui n'y figure pas ; pas de superlatifs ; ne répète pas le nom du pays au début.
Réponds uniquement en JSON : un objet dont les clés sont les codes de pays et les valeurs les textes.

Faits :
{faits}"""

PROMPT_EN = """You help a traveller choose a destination. For each destination below, write one or two short sentences, in plain English, speaking to the traveller as "you", that explain why it suits them for {mois}.
Rules: use only the facts given; write numbers as digits, exactly as they appear in the facts; add no figure, place or activity that is not there; no superlatives; do not repeat the country name at the start.
Reply only in JSON: an object whose keys are the country codes and whose values are the texts.

Facts:
{faits}"""


async def explain(results: list[dict], month: int, use_ai: bool = True) -> tuple[dict[str, str], str]:
    """Renvoie ({code: texte}, origine) où origine vaut « gemini », « mixte » ou « modele »."""
    base = {r["code"]: template(r, month) for r in results}
    if not use_ai or not os.environ.get("GEMINI_API_KEY") or not results:
        return base, "modele"
    all_facts = {r["code"]: facts(r, month) for r in results}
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
        text = answer.get(code) if isinstance(answer, dict) else None
        if isinstance(text, str) and 20 <= len(text) <= 400 and grounded(text, all_facts[code]):
            out[code] = text.strip()
            from_ai += 1
        else:
            out[code] = fallback
    origin = "gemini" if from_ai == len(base) else "mixte" if from_ai else "modele"
    _cache[key] = (time.time(), (out, origin))
    return out, origin
