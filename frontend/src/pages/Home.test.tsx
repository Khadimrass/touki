import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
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
  await screen.findByRole("option", { name: "Dakar (Sénégal)" });
  await user.selectOptions(screen.getByLabelText("Ville de départ"), "DSS");
  await user.selectOptions(screen.getByLabelText("Mois"), "4");
  await user.clear(screen.getByLabelText("Budget total"));
  await user.type(screen.getByLabelText("Budget total"), "900");
  await user.selectOptions(screen.getByLabelText("Monnaie"), "EUR");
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
  await screen.findByRole("option", { name: "Istanbul (Turquie)" });
  await user.clear(screen.getByLabelText("Budget total"));
  expect(screen.getByRole("button", { name: /Trouver où partir/ })).toBeDisabled();
  expect(screen.getByText(/Indique ton budget total/)).toBeInTheDocument();
});
