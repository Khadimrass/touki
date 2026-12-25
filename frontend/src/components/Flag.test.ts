import { flagUrl } from "./Flag";

// Lu sans « import » : l'image Docker construit le site sans le dossier touki/
const DATA = import.meta.glob<{ code: string }[]>("../../../touki/data/countries.json", { eager: true, import: "default" });

it("a un drapeau pour chaque destination", () => {
  const countries = Object.values(DATA).flat();
  expect(countries.length).toBeGreaterThan(150);
  expect(countries.filter((c) => !flagUrl(c.code)).map((c) => c.code)).toEqual([]);
});
