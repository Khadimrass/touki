import countries from "../../../touki/data/countries.json";
import { flagUrl } from "./Flag";

it("a un drapeau pour chaque destination", () => {
  const missing = (countries as { code: string }[]).filter((c) => !flagUrl(c.code)).map((c) => c.code);
  expect(missing).toEqual([]);
});
