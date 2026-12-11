import { defaultSearch, type Search } from "./search";

const KEY = "touki:search";

/** Dernière recherche, gardée dans ce navigateur seulement. */
export function loadSearch(): Search {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return { ...defaultSearch(), ...(JSON.parse(raw) as Partial<Search>) };
  } catch {
    /* stockage indisponible ou illisible */
  }
  return defaultSearch();
}

export function saveSearch(s: Search): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* navigation privée : on s'en passe */
  }
}

export function loadCompare(): string[] {
  try {
    const v = JSON.parse(sessionStorage.getItem("touki:compare") || "[]");
    return Array.isArray(v) ? v.filter((x) => typeof x === "string").slice(0, 3) : [];
  } catch {
    return [];
  }
}

export function saveCompare(codes: string[]): void {
  try {
    sessionStorage.setItem("touki:compare", JSON.stringify(codes));
  } catch {
    /* rien */
  }
}
