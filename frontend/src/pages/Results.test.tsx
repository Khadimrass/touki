import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import Compare from "./Compare";
import { Results } from "./Results";

const place = (code: string, name: string, flight: number, onsite: number, budget: number, tmax: number) => ({
  code, name, city: name, airport: "XXX", km: 3303, bearing: 266, score: 0.8, why: "Tu entres sans visa.", note: "Il pleut souvent en février.",
  criteria: {
    visa: { score: 1, kind: "visa_free", label: "Sans visa" },
    safety: { score: 0.7, level: 2, label: "Niveau 2 sur 4 · Prudence" },
    weather: { score: 1, label: `${tmax} °C, peu de pluie`, tmax, wet_days: 3, precip: 10 },
    budget: { score: 1, label: "", daily_eur: 30, flight, flight_kind: "releve", onsite, daily: 1, total: flight + onsite, fits: flight + onsite <= budget },
  },
});
const common = {
  origin: { code: "IST", city: "Istanbul", name: "", lat: 41, lon: 28, country: "TR" }, month: "février", explanations: "modele",
  rates: { date: "2027-01-01", live: true }, flights: { collected_on: "2027-01-01", outbound: "2027-02-15", routes: 9, error: 0.25 }, sources: {},
};

function show(url: string, budget: number, page: React.ReactNode) {
  const all = [place("MA", "Maroc", 22277, 12181, budget, 21), place("TN", "Tunisie", 14376, 8834, budget, 17)];
  vi.stubGlobal("fetch", vi.fn(async (to: string) => {
    if (to.startsWith("/api/options")) return new Promise(() => {});
    const one = all.find((r) => to.startsWith(`/api/destination/${r.code}`));
    return new Response(JSON.stringify(one ? { ...common, ...one, climate: null } : { ...common, results: all, within_budget: all.some((r) => r.criteria.budget.fits) }));
  }));
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[`${url}p=SN&r=TR&o=IST&m=2&d=7&b=${budget}&c=TRY`]}>{page}</MemoryRouter>
    </QueryClientProvider>,
  );
}
afterEach(() => vi.unstubAllGlobals());
const has = (text: string) => (_: string, el: Element | null) => el?.children.length === 0 && el.textContent?.replace(/\s/g, " ") === text;

it("additionne le vol et le séjour sur chaque carte", async () => {
  show("/resultats?", 60000, <Results />);
  expect((await screen.findByRole("heading", { level: 1, name: /Deux destinations/ })).textContent?.replace(/\s/g, " ")).toBe("Deux destinations pour tes 60 000 TRY");
  const card = screen.getAllByRole("listitem")[0];
  for (const text of ["22 277", "12 181", "34 458 TRY", "Il te reste 25 542 TRY"]) expect(within(card).getByText(has(text))).toBeInTheDocument();
  expect(card).toHaveTextContent("À savoir : il pleut souvent en février.");
  expect(document.title).toBe("Où partir en février | TOUKI");
});

it("annonce les destinations qui dépassent le budget", async () => {
  show("/resultats?", 30000, <Results />);
  expect(await screen.findByText(/Une destination pour tes/)).toBeInTheDocument();
  expect(screen.getByText(/Les dernières dépassent ton budget/)).toBeInTheDocument();
  expect(screen.getByText(has("Il manque 4 458 TRY"))).toBeInTheDocument();
});

it("propose un budget qui marche quand rien ne tient", async () => {
  show("/resultats?", 8000, <Results />);
  expect(await screen.findByText(/ne suffisent pas pour ce voyage/)).toBeInTheDocument();
  expect(screen.getByRole("link", { name: /Essayer avec/ })).toHaveAttribute("href", expect.stringContaining("b=25000"));
  expect(screen.queryByText("Rose des distances")).not.toBeInTheDocument();
});

it("compare les totaux et nomme le moins cher", async () => {
  show("/comparer?codes=MA,TN&", 60000, <Compare />);
  expect(await screen.findByRole("heading", { level: 1, name: "Le moins cher : Tunisie. Le plus chaud : Maroc" })).toBeInTheDocument();
  const row = screen.getByRole("row", { name: /Prix en tout/ });
  expect(within(row).getAllByRole("cell")[1]).toHaveTextContent("Le moins cher");
  expect(within(row).getAllByRole("cell")[0]).not.toHaveTextContent("Le moins cher");
});
