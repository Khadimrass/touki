import { placeLabels } from "../components/Rose";
import type { BudgetCriterion, Destination, Result } from "./api";
import { afterColon, longDate } from "./search";
import { conclude, leftText, onlyFirst, roundBudget, shares, wayOut } from "./trip";

const plain = (s: string | null) => s?.replace(/\s/g, " ");
const budget = (b: Partial<BudgetCriterion>) => ({ score: 1, label: "", daily_eur: 30, flight: 100, flight_kind: "releve", fits: true, ...b }) as BudgetCriterion;
const place = (name: string, total: number | undefined, tmax?: number) => ({ code: name, name, criteria: { budget: budget({ total }), weather: { score: 1, label: "", tmax } } }) as Destination;

it("partage la barre entre le vol, le séjour et le reste", () => {
  expect(shares(25, 25, 100)).toEqual({ flight: 25, onsite: 25 });
  expect(shares(300, 100, 100)).toEqual({ flight: 75, onsite: 25 }); // trop cher : la barre est pleine, sans déborder
  expect(shares(0, 0, 0)).toEqual({ flight: 0, onsite: 0 });
});

it("dit ce qui reste ou ce qui manque", () => {
  expect(plain(leftText(budget({ total: 34458 }), 60000, "TRY"))).toBe("Il te reste 25 542 TRY");
  expect(plain(leftText(budget({ total: 19150, flight_kind: "estimation" }), 8000, "TRY"))).toBe("Il manque environ 11 150 TRY");
  expect(leftText(budget({ total: undefined }), 8000, "TRY")).toBeNull();
});

it("propose un budget rond qui suffit", () => {
  expect([19150, 349, 20000, 101, 7].map(roundBudget)).toEqual([20000, 350, 20000, 150, 10]);
  const results = [19150, 19753, 20741].map((total) => place("x", total)) as Result[];
  expect(wayOut(results)).toEqual({ cheapest: 19150, budget: 20000, count: 2 });
  expect(wayOut([place("x", undefined)] as Result[])).toBeNull();
});

it("conclut la comparaison sans inventer de gagnant", () => {
  const [ma, tn, tg] = [place("Maroc", 34458, 21), place("Tunisie", 23210, 17.2), place("Togo", 37696, 31.1)];
  const c = conclude([ma, tn, tg], "TRY");
  expect(c.title).toBe("Le moins cher : Tunisie. Le plus chaud : Togo");
  expect(c.lines.map(plain)).toEqual(["Maroc : 11 248 TRY de plus, pour 4 °C de plus.", "Togo : 14 486 TRY de plus, pour 14 °C de plus."]);
  expect(conclude([tn], "TRY")).toEqual({ title: null, lines: [] });
  expect(onlyFirst([tn, place("Égalité", 23210)], (d) => d.criteria.budget.total)).toBeNull();
  expect(onlyFirst([tn, place("Inconnu", undefined)], (d) => d.criteria.budget.total)).toBeNull();
});

it("écrit les dates et la suite d'un deux-points comme en français", () => {
  expect(longDate("2027-01-01")).toBe("1er janvier 2027");
  expect(afterColon("Il pleut.")).toBe("il pleut.");
  expect(afterColon("USA")).toBe("USA");
});

it("ne superpose pas les noms de la rose", () => {
  const p = (city: string, bearing: number, km: number) => ({ code: city, name: city, city, bearing, km });
  const labels = placeLabels([p("Casablanca", 266, 3303), p("New Delhi", 92, 4567), p("Dacca", 89, 5964), p("Tunis", 259, 1667), p("Lomé", 222, 4758)], 6000);
  for (const a of labels) for (const b of labels) if (a !== b && Math.abs(a.ty - b.ty) < 13) expect(Math.abs(a.tx - b.tx)).toBeGreaterThan(20);
  for (const l of labels) expect(Math.abs(l.ty - l.y)).toBeLessThanOrEqual(37); // chaque nom reste près de son point
});
