"""Noms français que les sources ne donnent pas : elles nomment les villes en anglais.

Appliqués à la lecture des données (store.py), pour que la reconstruction quotidienne ne les efface pas.
Une ville absente d'ici garde son nom d'origine : il s'écrit pareil en français.
"""

# Passeports présents dans Passport Index, mais pas dans les pays de destination (sans aéroport à eux)
PASSPORTS_ONLY = {
    "AD": "Andorre",
    "LI": "Liechtenstein",
    "MC": "Monaco",
    "PS": "Palestine",
    "SM": "Saint-Marin",
    "VA": "Vatican",
    "XK": "Kosovo",
}

COUNTRIES = {"PW": "Palaos", "SA": "Arabie saoudite", "SR": "Suriname"}

# Par pays, avec le nom d'origine : si la source change de ville, l'ancien nom français n'est pas collé à la nouvelle.
CITIES = {
    "AE": ("Abu Dhabi", "Abou Dabi"),
    "AF": ("Kabul", "Kaboul"),
    "AM": ("Yerevan", "Erevan"),
    "AT": ("Vienna", "Vienne"),
    "AZ": ("Baku", "Bakou"),
    "BD": ("Dhaka", "Dacca"),
    "BE": ("Brussels", "Bruxelles"),
    "BT": ("Thimphu", "Thimphou"),
    "CN": ("Beijing", "Pékin"),
    "CO": ("Bogotá", "Bogota"),
    "CU": ("Havana", "La Havane"),
    "DK": ("Copenhagen", "Copenhague"),
    "DO": ("Santo Domingo", "Saint-Domingue"),
    "DZ": ("Algiers", "Alger"),
    "EG": ("Cairo", "Le Caire"),
    "ET": ("Addis Ababa", "Addis-Abeba"),
    "GB": ("London", "Londres"),
    "GD": ("St. George's", "Saint-Georges"),
    "GE": ("Tbilisi", "Tbilissi"),
    "GR": ("Athens", "Athènes"),
    "GT": ("Guatemala City", "Guatemala"),
    "HK": ("City of Victoria", "Hong Kong"),
    "IQ": ("Baghdad", "Bagdad"),
    "IR": ("Tehran", "Téhéran"),
    "KG": ("Bishkek", "Bichkek"),
    "KI": ("South Tarawa", "Tarawa-Sud"),
    "KR": ("Seoul", "Séoul"),
    "KW": ("Kuwait City", "Koweït"),
    "LB": ("Beirut", "Beyrouth"),
    "MM": ("Yangon", "Rangoun"),
    "MN": ("Ulan Bator", "Oulan-Bator"),
    "MO": ("Taipa", "Macao"),
    "MT": ("Valletta", "La Valette"),
    "MX": ("Mexico City", "Mexico"),
    "NP": ("Kathmandu", "Katmandou"),
    "OM": ("Muscat", "Mascate"),
    "PA": ("Panama City", "Panama"),
    "PH": ("Manila", "Manille"),
    "PL": ("Warsaw", "Varsovie"),
    "PT": ("Lisbon", "Lisbonne"),
    "RO": ("Bucharest", "Bucarest"),
    "RU": ("Moscow", "Moscou"),
    "SA": ("Riyadh", "Riyad"),
    "SG": ("Singapore", "Singapour"),
    "SO": ("Mogadishu", "Mogadiscio"),
    "SS": ("Juba", "Djouba"),
    "SY": ("Damascus", "Damas"),
    "TD": ("N'Djamena", "N'Djaména"),
    "TJ": ("Dushanbe", "Douchanbé"),
    "TM": ("Ashgabat", "Achgabat"),
    "TT": ("Port of Spain", "Port-d'Espagne"),
    "UZ": ("Tashkent", "Tachkent"),
    "VN": ("Hanoi", "Hanoï"),
    "VU": ("Port Vila", "Port-Vila"),
    "YE": ("Sana'a", "Sanaa"),
    "ZA": ("Johannesburg", "Johannesbourg"),
}


def in_french(country: dict) -> dict:
    """Le même pays, avec le nom français de sa ville."""
    code = country["code"]
    source, french = CITIES.get(code, (None, None))
    city = french if country["city"] == source else country["city"]
    return {**country, "city": city, "name_fr": COUNTRIES.get(code, country["name_fr"])}


def passport(code: str, countries: dict[str, dict]) -> str:
    return countries[code]["name_fr"] if code in countries else PASSPORTS_ONLY.get(code, code)
