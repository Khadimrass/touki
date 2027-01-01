import { langue, t } from "./langue";

/** La recherche telle que l'API l'attend, et sa forme dans l'adresse de la page (partageable). */
export type Search = {
  passport: string;
  residence: string;
  origin: string;
  month: number;
  days: number;
  budget: number;
  currency: string;
  style: "petit_budget" | "confort";
  interests: string[];
  include_embassy_visa: boolean;
  limit: number;
};

const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
export const months = () => t(MOIS, MONTHS);

export function defaultSearch(today = new Date()): Search {
  return {
    passport: "SN",
    residence: "TR",
    origin: "IST",
    month: ((today.getMonth() + 1) % 12) + 1,
    days: 7,
    budget: 60000,
    currency: "TRY",
    style: "petit_budget",
    interests: [],
    include_embassy_visa: false,
    limit: 5,
  };
}

export function toParams(s: Search): URLSearchParams {
  const p = new URLSearchParams({
    p: s.passport,
    r: s.residence,
    o: s.origin,
    m: String(s.month),
    d: String(s.days),
    b: String(s.budget),
    c: s.currency,
    s: s.style,
  });
  if (s.interests.length) p.set("i", s.interests.join(","));
  if (s.include_embassy_visa) p.set("v", "1");
  return p;
}

const int = (v: string | null, lo: number, hi: number, fallback: number) => {
  const n = Number(v);
  return Number.isInteger(n) && n >= lo && n <= hi ? n : fallback;
};

export function fromParams(p: URLSearchParams, base = defaultSearch()): Search {
  const code = (v: string | null, len: number, fallback: string) => (v && v.length === len ? v.toUpperCase() : fallback);
  const budget = Number(p.get("b"));
  return {
    passport: code(p.get("p"), 2, base.passport),
    residence: code(p.get("r"), 2, base.residence),
    origin: code(p.get("o"), 3, base.origin),
    month: int(p.get("m"), 1, 12, base.month),
    days: int(p.get("d"), 2, 60, base.days),
    budget: Number.isFinite(budget) && budget > 0 ? budget : base.budget,
    currency: p.get("c")?.toUpperCase() || base.currency,
    style: p.get("s") === "confort" ? "confort" : "petit_budget",
    interests: (p.get("i") || "").split(",").filter(Boolean).slice(0, 4),
    include_embassy_visa: p.get("v") === "1",
    limit: base.limit,
  };
}

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** Dates de vol proposées : le 15 du mois choisi (cette année ou la suivante), retour après la durée du séjour. */
export function tripDates(month: number, days: number, today = new Date()): { outbound: string; inbound: string } {
  let year = today.getFullYear();
  const candidate = new Date(year, month - 1, 15);
  if (candidate.getTime() <= today.getTime() + 2 * 86_400_000) year += 1;
  const out = new Date(year, month - 1, 15);
  const back = new Date(year, month - 1, 15 + days);
  return { outbound: iso(out), inbound: iso(back) };
}

/** Une phrase placée après deux points : « À savoir : il pleut ». Un sigle garde ses capitales. */
export const afterColon = (text: string) => (/^\p{Lu}\p{Lu}/u.test(text) ? text : text.charAt(0).toLowerCase() + text.slice(1));

const [FR, EN] = ["fr-FR", "en-GB"].map((l) => new Intl.NumberFormat(l, { maximumFractionDigits: 0 }));
export const num = (n: number) => t(FR, EN).format(n);
/** Une espace insécable : la monnaie ne passe jamais seule à la ligne. */
export const money = (n: number, currency: string) => `${num(n)}\u00a0${currency}`;
/** La virgule en français, le point en anglais. */
export const decimal = (n: number) => t(String(n).replace(".", ","), String(n));
export const daysText = (n: number) => t(`${n} jours`, `${n} days`);

/** « 60 000 », « 60,000 » ou « 899,5 » : une virgule suivie de trois chiffres sépare des milliers, dans les deux langues. */
export const parseAmount = (text: string) => Number(text.replace(/\s/g, "").replace(/,(?=\d{3}(\D|$))/g, "").replace(",", "."));

export function longDate(isoDate: string): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const text = new Intl.DateTimeFormat(t("fr-FR", "en-GB"), { day: "numeric", month: "long", year: "numeric" }).format(new Date(y, m - 1, d));
  return langue() === "fr" ? text.replace(/^1 /, "1er ") : text;
}

/** Position d'une destination sur la rose des distances (nord en haut, cap en degrés). */
export function rosePoint(bearing: number, km: number, maxKm: number, radius: number, center: number) {
  const r = (Math.min(km, maxKm) / maxKm) * radius;
  const a = (bearing * Math.PI) / 180;
  return { x: +(center + r * Math.sin(a)).toFixed(1), y: +(center - r * Math.cos(a)).toFixed(1) };
}

/** Rayon extérieur de la rose : multiple de 2 000 km, au moins 4 000 km. */
export const roseMax = (kms: number[]) => Math.max(4000, Math.ceil(Math.max(0, ...kms) / 2000) * 2000);

const EN_DIRECTIONS = ["to the north", "to the north-east", "to the east", "to the south-east", "to the south", "to the south-west", "to the west", "to the north-west"];
const DIRECTIONS = ["au nord", "au nord-est", "à l'est", "au sud-est", "au sud", "au sud-ouest", "à l'ouest", "au nord-ouest"];
export const direction = (bearing: number) => t(DIRECTIONS, EN_DIRECTIONS)[Math.round((((bearing % 360) + 360) % 360) / 45) % 8];

/** « de Istanbul » devient « d'Istanbul » ; « from Istanbul » en anglais. */
export const de = (place: string) => {
  if (langue() === "en") return `from ${place}`;
  if (place.startsWith("Le ")) return `du ${place.slice(3)}`; // du Caire
  const elides = /^[aeiouyhâéèêîïôû]/i.test(place) && !/^y[aeiou]/i.test(place); // d'Athènes, mais de Yaoundé
  return elides ? `d'${place}` : `de ${place}`;
};

/** « à Dakar », « au Caire » */
export const at = (place: string) => (langue() === "en" ? `in ${place}` : place.startsWith("Le ") ? `au ${place.slice(3)}` : `à ${place}`);
