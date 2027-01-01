# TOUKI : où partir avec ton passeport

**Français** | [English](README.en.md)

TOUKI répond à une question simple : « Je pars de telle ville, tel mois, pour tant de jours, avec tel budget. Où aller ? » Il compare tous les pays du monde pour ton passeport et classe les destinations selon quatre critères : le visa, le budget, la météo du mois choisi et la sécurité.

L'idée vient d'un passeport sénégalais : avec lui, la plupart des comparateurs proposent des pays où l'on ne peut pas entrer sans passer des semaines à l'ambassade. TOUKI part du passeport, pas de la destination.

**En ligne, en français et en anglais : https://touki-gob8.onrender.com** (offre gratuite de Render : le premier chargement peut prendre une minute.)

![Résultats : cinq destinations classées et la rose des distances](docs/resultats.png)

Les captures viennent du site lancé en local avec les données du 1er janvier 2027 ; en local, les phrases d'explication sont celles construites sans IA, et les taux de change sont ceux de secours.

| Accueil | Fiche destination | Sur téléphone |
|---|---|---|
| ![La phrase de recherche](docs/accueil.png) | ![Visa, sécurité, météo des douze mois et budget](docs/fiche.png) | ![Version mobile](docs/mobile.png) |

## Ce que fait le site

- **Une phrase de recherche.** « Je pars d'Istanbul en avril pour 7 jours avec 60 000 TRY vol compris », plus des envies (la mer, la chaleur, la fraîcheur, pas trop loin).
- **Cinq destinations classées**, chacune avec le vol, le séjour et leur total, ce qu'il reste du budget, une raison d'y aller et une chose à savoir. Si rien ne tient dans le budget, le site dit combien il manque et propose un budget qui marche.
- **La rose des distances** : chaque destination placée dans sa direction depuis la ville de départ, à sa distance à vol d'oiseau.
- **La fiche destination** : régime de visa, niveau de sécurité et date de l'avis, maximales des douze mois, budget avec le vol. Le bouton « Chercher les vols » interroge Google Flights et remplace le prix relevé ou estimé par celui du jour.
- **La comparaison** de trois destinations, avec la moins chère et la plus chaude dans le titre ; sur téléphone, les trois restent visibles pour chaque critère.
- **Des phrases d'explication** rédigées par Gemini, puis vérifiées : chaque nombre et chaque comparaison (« le moins cher ») doit venir des données. Sinon, une phrase construite sans IA la remplace.

## Les données

Toutes les données sont publiques et reconstruites automatiquement par le workflow **Données** (chaque jour, ou à la main).

| Critère | Source | Fichier |
|---|---|---|
| Visa | [Passport Index dataset](https://github.com/ilyankou/passport-index-dataset) | `touki/data/visas.json` |
| Sécurité | [Département d'État des États-Unis](https://travel.state.gov/en/international-travel/travel-advisories.html), conseils aux voyageurs | `touki/data/safety.json` |
| Coût de la vie | Banque mondiale : facteur de conversion PPA ([PA.NUS.PPP](https://data.worldbank.org/indicator/PA.NUS.PPP)) divisé par le taux de change officiel (PA.NUS.FCRF) | `touki/data/prices.json` |
| Météo | [Open-Meteo](https://open-meteo.com/en/docs/historical-weather-api), relevés quotidiens 2022 à 2024 à l'aéroport principal | `touki/data/climate.json` |
| Pays et aéroports | [mledoze/countries](https://github.com/mledoze/countries), [mwgg/Airports](https://github.com/mwgg/Airports) | `touki/data/countries.json` |
| Taux de change | Banque centrale européenne, via [Frankfurter](https://www.frankfurter.app) | à la volée |
| Vols | Google Flights, via [SerpApi](https://serpapi.com) | à la demande |

Le quota gratuit d'Open-Meteo ne permet pas de télécharger trois ans de relevés pour 192 pays en une fois. La construction de la météo est donc incrémentale : chaque passage complète les pays manquants jusqu'au quota, et `meta.json` liste ceux qui restent. Les 192 pays sont couverts depuis le 22 décembre 2026.

## Les règles de notation

Chaque critère donne une note de 0 à 1. Le classement les pondère : visa 30 %, budget 25 %, météo 25 %, sécurité 20 %.

- **Visa** : sans visa 1 ; autorisation électronique 0,9 ; visa à l'arrivée 0,85 ; e-visa 0,75 ; visa d'ambassade 0,2 (écarté sauf demande).
- **Sécurité** : niveau 1 vaut 1 ; niveau 2, 0,7 ; niveau 3, 0,3 ; niveau 4 écarté ; sans avis, 0,5.
- **Météo** : la maximale moyenne du mois doit tomber entre 20 et 29 °C (26 à 33 °C avec « la chaleur », 14 à 22 °C avec « la fraîcheur ») ; les jours de pluie retirent jusqu'à 70 % de la note.
- **Budget** : vol aller-retour et séjour, comparés au budget total. Jusqu'à la moitié du budget, note pleine ; au-delà, la note baisse ; au-dessus du budget, note nulle, et la destination passe après toutes celles qui y tiennent. Si rien ne tient dans le budget, les moins chères viennent d'abord.
  - Le séjour part d'un repère sourcé, 23 € par jour en petit budget et 41 € en confort à Madagascar ([Le Mag Voyage](https://www.lemagvoyage.fr/madagascar/mois-moins-cher-partir-madagascar/)), ajusté au niveau des prix de chaque pays. Les niveaux de prix faussés par le taux de change officiel (Liberia, Somalie, Syrie, Iran) sont écartés.
  - Le vol vient d'un relevé Google Flights quand le trajet en fait partie (`touki/data/fares.json`, 9 trajets relevés le 1er janvier 2027 pour février), sinon d'une estimation : une puissance de la distance, avec un coefficient pour l'Afrique subsaharienne, où voler coûte plus cher à distance égale. En cachant chaque trajet à son tour, l'estimation se trompe de 25 % en moyenne et de 60 % au pire : c'est un ordre de grandeur, pas un prix. `scripts/calibrer_vols.py` refait le calcul.

Les règles sont écrites en clair dans `touki/engine.py` et testées.

## Deux langues

Chaque texte est écrit en français et en anglais côte à côte, là où il sert (`t("français", "English")`), sur le site comme sur le serveur. L'API répond en anglais avec `?langue=en`. Des tests vérifient qu'il ne reste pas de français dans une réponse anglaise et que les deux langues donnent le même classement.

## Architecture

```mermaid
flowchart LR
    UI[React · TypeScript<br/>Vite, Tailwind] -- POST /api/recommend --> API[FastAPI]
    API --> EN[engine.py<br/>quatre critères]
    API --> EX[explain.py<br/>Gemini + vérification]
    API --> FL[flights.py<br/>SerpApi, cache 6 h]
    EN --> D[(touki/data<br/>JSON)]
    WF[Workflow Données<br/>GitHub Actions] -- reconstruit --> D
```

| Route | Rôle |
|---|---|
| `GET /api/options` | passeports, villes de départ, monnaies, envies, mois |
| `POST /api/recommend` | les destinations classées, avec leurs critères et leurs explications |
| `POST /api/destination/{code}` | la fiche d'un pays, avec la météo des douze mois |
| `GET /api/flights` | les vols aller-retour, à la demande (quota gratuit limité) |
| `GET /api/sources`, `GET /api/health` | sources, dates de construction, état du serveur |

## Lancer en local

```bash
# API (Python 3.12)
pip install -e ".[dev]"
export GEMINI_API_KEY=...     # facultatif : sans clé, les phrases sont construites sans IA
export SERPAPI_API_KEY=...    # facultatif : sans clé, la recherche de vols est désactivée
uvicorn touki.api:app --reload

# Site (Node 22)
cd frontend && npm install && npm run dev

# Reconstruire les données (réseau ouvert nécessaire)
python -m touki.build.build --only countries,visas,safety,prices
```

| Variable | Rôle |
|---|---|
| `FLIGHTS_DAILY_LIMIT` | recherches de vols par jour (10 par défaut) |
| `RECOMMEND_RATE_LIMIT` | recherches par adresse IP et par tranche de 10 minutes (30 par défaut) |
| `CLIMATE_MAX_MINUTES` | durée maximale d'un passage de construction de la météo (150 par défaut) |

## Tests

```bash
pytest -q && ruff check .                                   # moteur, construction des données, explications, routes
cd frontend && npm run lint && npm run typecheck && npm test
```

Les tests de l'API utilisent des extraits réels des fichiers de visas et de pays, et des valeurs inventées pour la sécurité, les prix et la météo (`tests/fixtures/README.md` le précise). Ils n'appellent ni Gemini ni SerpApi.

## Déploiement

Le `Dockerfile` construit le site React, puis le sert avec l'API dans une seule image (Render, offre gratuite). Les clés `GEMINI_API_KEY` et `SERPAPI_API_KEY` se mettent dans les variables d'environnement du service, jamais dans le code.

## Limites

TOUKI aide à choisir, il ne remplace pas l'ambassade. Les régimes de visa changent : vérifie toujours avant de réserver. Le coût sur place est une estimation à partir d'un seul repère et du niveau des prix national ; la météo est celle de l'aéroport principal, pas de tout le pays. Pour les escales et les visas de transit, utilise [Escale](https://github.com/Khadimrass/escale-).

## Crédits

Logo : [Coupon icônes créées par Magnific – Flaticon](https://www.flaticon.com/fr/icones-gratuites/coupon).
Drapeaux : [flag-icons](https://github.com/lipis/flag-icons) (licence MIT).
