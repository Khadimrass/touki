import { langue, t } from "./langue";
import type { Search } from "./search";

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function call<T>(url: string, init?: RequestInit): Promise<T> {
  const r = await fetch(langue() === "en" ? `${url}${url.includes("?") ? "&" : "?"}langue=en` : url, init);
  if (!r.ok) {
    let msg = t(`Erreur ${r.status}`, `Error ${r.status}`);
    try {
      const body = await r.json();
      if (typeof body.detail === "string") msg = body.detail;
      else if (Array.isArray(body.detail) && body.detail[0]?.msg) msg = String(body.detail[0].msg).replace(/^Value error, /, "");
    } catch {
      /* réponse sans JSON */
    }
    throw new ApiError(r.status, msg);
  }
  return (await r.json()) as T;
}

const post = <T>(url: string, body: unknown) =>
  call<T>(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

export type Origin = { code: string; city: string; country: string; country_code: string };
export type Options = {
  passports: { code: string; name: string }[];
  origins: Origin[];
  currencies: string[];
  interests: { code: string; label: string }[];
  months: string[];
};

export type SourceKey = "visa" | "safety" | "prices" | "budget" | "climate";
export type Sources = Record<SourceKey, { title: string; url: string; built_on: string | null }>;

export type VisaCriterion = { score: number; kind: "visa_free" | "eta" | "on_arrival" | "e_visa" | "required"; label: string };
export type SafetyCriterion = { score: number; level: number | null; label: string; date?: string | null };
export type WeatherCriterion = { score: number; label: string; tmax?: number; wet_days?: number; precip?: number };
export type BudgetCriterion = {
  score: number;
  label: string;
  daily_eur: number | null;
  onsite_eur?: number;
  share?: number;
  daily?: number;
  onsite?: number;
  flight: number;
  /** Un prix vu sur Google Flights pour ce trajet, ou un calcul selon la distance */
  flight_kind: "releve" | "estimation";
  total?: number;
  /** null : coût sur place inconnu */
  fits: boolean | null;
};

export type Result = {
  code: string;
  name: string;
  city: string;
  airport: string;
  km: number;
  bearing: number;
  score: number;
  why: string;
  note: string;
  criteria: { visa: VisaCriterion; budget: BudgetCriterion; weather: WeatherCriterion; safety: SafetyCriterion };
};

type Common = {
  origin: { code: string; city: string; name: string; lat: number; lon: number; country: string };
  month: string;
  explanations: "gemini" | "mixte" | "modele";
  rates: { date: string; live: boolean };
  sources: Sources;
  /** D'où vient le prix des vols du classement, et son erreur moyenne */
  flights: { collected_on: string | null; outbound: string | null; routes: number; error: number | null };
};
export type Recommendation = Common & { results: Result[]; within_budget: boolean };
export type Place = Pick<Result, "code" | "name" | "city" | "km" | "bearing">;
export type Preview = { origin: { city: string }; month: string; results: (Place & { visa: string })[] };
export type Climate = { tmax: (number | null)[]; precip: number[]; wet_days: number[] };
export type Destination = Common & Result & { climate: Climate | null };

export type FlightOffer = { price: number; airlines: string[]; stops: string[]; duration_min: number | null; departure: string | null };
export type Flights = { origin: string; destination: string; outbound: string; inbound: string | null; currency: string; offers: FlightOffer[] };

export type Health = {
  ok: boolean;
  countries: number;
  data: Record<string, { ok: boolean; built_on: string | null; count: number | null }>;
  explanations: boolean;
  flights: boolean;
  version: string | null;
};

export const api = {
  options: () => call<Options>("/api/options"),
  health: () => call<Health>("/api/health"),
  sources: () => call<{ sources: Sources }>("/api/sources"),
  preview: (s: Search) => post<Preview>("/api/preview", s),
  recommend: (s: Search) => post<Recommendation>("/api/recommend", s),
  destination: (code: string, s: Search) => post<Destination>(`/api/destination/${encodeURIComponent(code)}`, s),
  flights: (p: { origin: string; destination: string; outbound: string; inbound: string; currency: string }) =>
    call<Flights>(`/api/flights?${new URLSearchParams(p)}`),
};
