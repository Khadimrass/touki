import { defaultSearch, direction, fromParams, roseMax, rosePoint, toParams, tripDates } from "./search";

describe("adresse de la recherche", () => {
  it("fait l'aller-retour sans perte", () => {
    const s = { ...defaultSearch(new Date(2026, 11, 11)), interests: ["mer", "proche"], include_embassy_visa: true, style: "confort" as const };
    expect(fromParams(toParams(s))).toEqual(s);
  });

  it("ignore les valeurs invalides", () => {
    const base = defaultSearch(new Date(2026, 11, 11));
    const s = fromParams(new URLSearchParams("m=13&d=1&b=-5&p=XYZ"), base);
    expect(s.month).toBe(base.month);
    expect(s.days).toBe(base.days);
    expect(s.budget).toBe(base.budget);
    expect(s.passport).toBe(base.passport);
  });

  it("propose le mois suivant par défaut", () => {
    expect(defaultSearch(new Date(2026, 11, 11)).month).toBe(1);
    expect(defaultSearch(new Date(2026, 3, 2)).month).toBe(5);
  });
});

describe("dates de vol", () => {
  it("prend le 15 du mois, l'année suivante si le mois est passé", () => {
    expect(tripDates(4, 7, new Date(2026, 11, 11))).toEqual({ outbound: "2027-04-15", inbound: "2027-04-22" });
    expect(tripDates(12, 7, new Date(2026, 11, 1))).toEqual({ outbound: "2026-12-15", inbound: "2026-12-22" });
  });
});

describe("rose des distances", () => {
  it("place le nord en haut et l'est à droite", () => {
    expect(rosePoint(0, 4000, 8000, 164, 210)).toEqual({ x: 210, y: 128 });
    expect(rosePoint(90, 8000, 8000, 164, 210)).toEqual({ x: 374, y: 210 });
  });
  it("arrondit le rayon au multiple de 2 000 km", () => {
    expect(roseMax([1349, 3433])).toBe(4000);
    expect(roseMax([8387])).toBe(10000);
  });
  it("nomme la direction", () => {
    expect(direction(85)).toBe("à l'est");
    expect(direction(350)).toBe("au nord");
  });
});

describe("élision", () => {
  it("écrit d'Istanbul et de Dakar", async () => {
    const { at, de } = await import("./search");
    expect(de("Istanbul")).toBe("d'Istanbul");
    expect(de("Dakar")).toBe("de Dakar");
    expect(de("Le Caire")).toBe("du Caire");
    expect(de("La Havane")).toBe("de La Havane");
    expect(de("Yaoundé")).toBe("de Yaoundé");
    expect([at("Dakar"), at("Le Caire")]).toEqual(["à Dakar", "au Caire"]);
  });
});
