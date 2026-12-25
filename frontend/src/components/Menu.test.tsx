import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { filterChoices, Menu } from "./Menu";

const MONTHS = ["janvier", "février", "mars", "avril", "mai", "juin"].map((label, i) => ({ value: i + 1, label }));

function Months() {
  const [v, setV] = useState(1);
  return <Menu label="Mois" value={v} choices={MONTHS} columns={3} onChange={setV} />;
}

it("se parcourt au clavier et rend la main au bouton", async () => {
  const user = userEvent.setup();
  render(<Months />);
  await user.tab();
  await user.keyboard("{ArrowDown}"); // ouvre
  expect(screen.getByRole("option", { name: "janvier" })).toHaveAttribute("aria-selected", "true");
  await user.keyboard("{ArrowDown}{ArrowRight}{Enter}"); // une ligne plus bas, une colonne à droite
  const button = screen.getByRole("button", { name: "Mois : mai" });
  expect(button).toHaveFocus();
  await waitFor(() => expect(screen.queryByRole("listbox")).not.toBeInTheDocument());
});

it("se ferme avec Échap sans rien changer", async () => {
  const user = userEvent.setup();
  render(<Months />);
  await user.click(screen.getByRole("button", { name: /^Mois/ }));
  await user.keyboard("{ArrowRight}{Escape}");
  await waitFor(() => expect(screen.queryByRole("listbox")).not.toBeInTheDocument());
  expect(screen.getByRole("button", { name: "Mois : janvier" })).toBeInTheDocument();
});

it("cherche par ville, par pays ou par code, sans tenir compte des accents", () => {
  const cities = [
    { value: "ISB", label: "Islamabad", detail: "Pakistan", keywords: "ISB" },
    { value: "DSS", label: "Dakar", detail: "Sénégal", keywords: "DSS" },
    { value: "IST", label: "Istanbul", detail: "Turquie", keywords: "IST" },
  ];
  expect(filterChoices(cities, "senegal").map((c) => c.value)).toEqual(["DSS"]);
  expect(filterChoices(cities, "ist").map((c) => c.value)).toEqual(["IST", "ISB"]); // Istanbul avant le Pakistan
  expect(filterChoices(cities, "")).toHaveLength(3);
  expect(filterChoices(cities, "zzz")).toEqual([]);
});
