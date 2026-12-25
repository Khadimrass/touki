import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { Home } from "./Home";

const OPTIONS = {
  passports: [
    { code: "SN", name: "Sénégal" },
    { code: "TR", name: "Turquie" },
  ],
  origins: [
    { code: "IST", city: "Istanbul", country: "Turquie", country_code: "TR" },
    { code: "DSS", city: "Dakar", country: "Sénégal", country_code: "SN" },
  ],
  currencies: ["TRY", "EUR"],
  interests: [
    { code: "mer", label: "La mer" },
    { code: "chaleur", label: "La chaleur" },
    { code: "fraicheur", label: "La fraîcheur" },
  ],
  months: ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"],
};

function Where() {
  const loc = useLocation();
  return <p data-testid="where">{loc.pathname + loc.search}</p>;
}

function setup() {
  vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(OPTIONS), { headers: { "Content-Type": "application/json" } })));
  localStorage.clear();
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/resultats" element={<Where />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

afterEach(() => vi.unstubAllGlobals());

it("envoie la recherche dans l'adresse des résultats", async () => {
  setup();
  const user = userEvent.setup();
  await waitFor(() => expect(screen.getByText(/2 pays comparés/)).toBeInTheDocument());
  await user.click(screen.getByRole("button", { name: "Ville de départ : Istanbul (Turquie)" }));
  await user.keyboard("sene{Enter}"); // on peut chercher par pays, sans accent
  expect(screen.getByRole("button", { name: "Ville de départ : Dakar (Sénégal)" })).toHaveFocus();
  await user.click(screen.getByRole("button", { name: /^Mois/ }));
  await user.click(screen.getByRole("option", { name: "avril" }));
  await user.clear(screen.getByLabelText("Budget total"));
  await user.type(screen.getByLabelText("Budget total"), "900");
  await user.click(screen.getByRole("button", { name: /^Monnaie/ }));
  await user.click(screen.getByRole("option", { name: /EUR/ }));
  await user.click(screen.getByLabelText("La mer"));
  await user.click(screen.getByRole("button", { name: /Trouver où partir/ }));
  const url = new URL(`http://x${screen.getByTestId("where").textContent}`);
  expect(url.pathname).toBe("/resultats");
  expect(Object.fromEntries(url.searchParams)).toMatchObject({ o: "DSS", r: "SN", m: "4", b: "900", c: "EUR", i: "mer" });
});

it("garde la chaleur et la fraîcheur exclusives", async () => {
  setup();
  const user = userEvent.setup();
  await user.click(await screen.findByLabelText("La chaleur"));
  await user.click(screen.getByLabelText("La fraîcheur"));
  expect(screen.getByLabelText("La chaleur")).not.toBeChecked();
  expect(screen.getByLabelText("La fraîcheur")).toBeChecked();
});

it("refuse un budget vide", async () => {
  setup();
  const user = userEvent.setup();
  await user.clear(screen.getByLabelText("Budget total"));
  expect(screen.getByRole("button", { name: /Trouver où partir/ })).toBeDisabled();
  expect(screen.getByText(/Indique ton budget total/)).toBeInTheDocument();
});

it("montre toute la recherche avant la réponse du serveur", () => {
  localStorage.clear();
  vi.stubGlobal("fetch", vi.fn(() => new Promise(() => {}))); // le serveur ne répond pas encore
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <Home />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  expect(screen.getByRole("button", { name: "Ville de départ : Istanbul (Turquie)" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: /^Mois : [a-zûé]+$/ })).toBeInTheDocument();
  expect(screen.getByText("Passeport : Sénégal")).toBeInTheDocument();
  expect(screen.getByLabelText("La mer")).toBeInTheDocument();
});

it("retrouve les listes de la visite précédente", () => {
  localStorage.clear();
  localStorage.setItem("touki:options", JSON.stringify(OPTIONS));
  localStorage.setItem("touki:search", JSON.stringify({ origin: "DSS", passport: "TR" }));
  vi.stubGlobal("fetch", vi.fn(() => new Promise(() => {})));
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <Home />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  expect(screen.getByRole("button", { name: "Ville de départ : Dakar (Sénégal)" })).toBeInTheDocument();
  expect(screen.getByText("Passeport : Turquie")).toBeInTheDocument();
});

it("remplace le budget d'un seul geste, puis le remet en forme", async () => {
  setup();
  const user = userEvent.setup();
  const budget = screen.getByLabelText<HTMLInputElement>("Budget total");
  expect(budget.value.replace(/\s/g, " ")).toBe("60 000");
  await user.click(budget);
  await user.keyboard("1250000");
  await user.tab();
  expect(budget.value.replace(/\s/g, " ")).toBe("1 250 000");
});
