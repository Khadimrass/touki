import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { CompareButton, Segmented } from "./Buttons";

function Harness({ start = false, full = false }) {
  const [on, setOn] = useState(start);
  return <CompareButton name="Maroc" on={on} full={full} onToggle={() => setOn(!on)} />;
}

it("confirme l'ajout, puis permet de le retirer", async () => {
  const user = userEvent.setup();
  render(<Harness />);
  await user.click(screen.getByRole("button", { name: "Comparer Maroc" }));
  const added = screen.getByRole("button", { name: /Ajouté : retirer Maroc/ });
  expect(added).toHaveClass("is-done", "is-new");
  await user.click(added);
  expect(screen.getByRole("button", { name: "Comparer Maroc" })).toBeInTheDocument();
});

it("ne rejoue pas l'animation pour un pays déjà ajouté", () => {
  render(<Harness start />);
  expect(screen.getByRole("button")).not.toHaveClass("is-new");
});

it("bloque un quatrième pays", () => {
  render(<Harness full />);
  expect(screen.getByRole("button")).toBeDisabled();
});

it("se choisit aussi au clavier", async () => {
  const user = userEvent.setup();
  function Style() {
    const [v, setV] = useState("a");
    return <Segmented name="s" legend="Je voyage" value={v} options={[["a", "petit budget"], ["b", "confortablement"]]} onChange={setV} />;
  }
  render(<Style />);
  await user.click(screen.getByLabelText("petit budget"));
  await user.keyboard("{ArrowRight}");
  expect(screen.getByLabelText("confortablement")).toBeChecked();
});
