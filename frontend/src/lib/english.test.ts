import { changerLangue } from "./langue";
import { at, daysText, de, direction, money, months, parseAmount } from "./search";

afterEach(() => changerLangue("fr"));

it("écrit les lieux, les mois et les nombres en anglais", () => {
  changerLangue("en");
  expect([de("Istanbul"), at("Cairo"), direction(85)]).toEqual(["from Istanbul", "in Cairo", "to the east"]);
  expect([months()[3], daysText(7), money(60000, "TRY")]).toEqual(["April", "7 days", "60,000\u00a0TRY"]);
});

it("lit un budget écrit à la française ou à l'anglaise", () => {
  expect(parseAmount("60 000")).toBe(60000);
  expect(parseAmount("60\u202f000")).toBe(60000);
  expect(parseAmount("60,000")).toBe(60000);
  expect(parseAmount("1,250,000")).toBe(1250000);
  expect(parseAmount("899,5")).toBe(899.5);
  expect(parseAmount("899.5")).toBe(899.5);
});
