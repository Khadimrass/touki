import type { BudgetCriterion, Destination, Result } from "./api";
import { money } from "./search";
import { t } from "./langue";

/** Les trois morceaux de la barre, en pourcentage : vol, sur place, et le reste du budget s'il y en a. */
export function shares(flight: number, onsite: number, budget: number): { flight: number; onsite: number } {
  const whole = Math.max(budget, flight + onsite);
  if (!(whole > 0)) return { flight: 0, onsite: 0 };
  return { flight: (100 * flight) / whole, onsite: (100 * onsite) / whole };
}

/** « Il te reste 25 542 TRY » ou « Il manque 11 150 TRY » ; « environ » quand le vol est estimé. */
export function leftText(b: BudgetCriterion, budget: number, currency: string): string | null {
  if (b.total == null) return null;
  const left = budget - b.total;
  const about = b.flight_kind === "estimation" ? t("environ ", "about ") : "";
  return left >= 0 ? t(`Il te reste ${about}${money(left, currency)}`, `You have ${about}${money(left, currency)} left`) : t(`Il manque ${about}${money(-left, currency)}`, `You are ${about}${money(-left, currency)} short`);
}

export const flightLabel = (b: BudgetCriterion) => (b.flight_kind === "releve" ? t("Vol, prix relevé", "Flight, recorded price") : t("Vol, prix estimé", "Flight, estimated price"));

/** Le budget rond juste au-dessus d'un montant : 19 150 donne 20 000, 349 donne 350. */
export function roundBudget(amount: number): number {
  const step = 10 ** Math.max(0, Math.floor(Math.log10(Math.max(1, amount))) - 1) * 5;
  return Math.ceil(amount / step) * step;
}

/** Quand rien ne tient dans le budget : le voyage le moins cher, et un budget qui rend des destinations possibles. */
export function wayOut(results: Result[]): { cheapest: number; budget: number; count: number } | null {
  const totals = results.map((r) => r.criteria.budget.total).filter((x): x is number => x != null);
  if (!totals.length) return null;
  const cheapest = Math.min(...totals);
  const budget = roundBudget(cheapest);
  return { cheapest, budget, count: totals.filter((x) => x <= budget).length };
}

/** Le seul pays qui a la plus petite valeur ; rien en cas d'égalité ou s'il manque une valeur. */
export function onlyFirst(ds: Destination[], value: (d: Destination) => number | null | undefined): Destination | null {
  const rows = ds.map((d) => ({ d, v: value(d) }));
  if (rows.length < 2 || rows.some((r) => r.v == null)) return null;
  rows.sort((a, b) => a.v! - b.v!);
  return rows[0].v! < rows[1].v! ? rows[0].d : null;
}

/** La conclusion de la comparaison : un titre, puis ce que chaque autre pays coûte et apporte de plus. */
export function conclude(ds: Destination[], currency: string): { title: string | null; lines: string[] } {
  const cheap = onlyFirst(ds, (d) => d.criteria.budget.total);
  const warm = onlyFirst(ds, (d) => (d.criteria.weather.tmax != null ? -Math.round(d.criteria.weather.tmax) : null));
  const parts = [
    cheap && cheap === warm && t(`Le moins cher et le plus chaud : ${cheap.name}`, `Cheapest and warmest: ${cheap.name}`),
    cheap && cheap !== warm && t(`Le moins cher : ${cheap.name}`, `Cheapest: ${cheap.name}`),
    warm && cheap !== warm && t(`Le plus chaud : ${warm.name}`, `Warmest: ${warm.name}`),
  ].filter((x): x is string => Boolean(x));
  const lines = cheap
    ? ds
        .filter((d) => d !== cheap)
        .map((d) => {
          const more = money(d.criteria.budget.total! - cheap.criteria.budget.total!, currency);
          const [a, b] = [d.criteria.weather.tmax, cheap.criteria.weather.tmax];
          const gap = a != null && b != null ? Math.round(a) - Math.round(b) : 0;
          const heat = gap > 0 ? t(`, pour ${gap} °C de plus`, `, for ${gap} °C more`) : gap < 0 ? t(`, et ${-gap} °C de moins`, `, and ${-gap} °C less`) : "";
          return t(`${d.name} : ${more} de plus${heat}.`, `${d.name}: ${more} more${heat}.`);
        })
    : [];
  return { title: parts.length ? parts.join(". ") : null, lines };
}
