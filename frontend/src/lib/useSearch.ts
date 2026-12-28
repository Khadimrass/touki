import { useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { fromParams, toParams } from "./search";
import { loadSearch } from "./storage";
import { t } from "./langue";

/** La recherche lue dans l'adresse de la page, complétée par la dernière recherche de ce navigateur. */
export function useSearch() {
  const [params] = useSearchParams();
  const search = useMemo(() => fromParams(params, loadSearch()), [params]);
  const qs = useMemo(() => toParams(search).toString(), [search]);
  return { search, qs };
}

const WORDS = ["Aucun endroit", "Un endroit", "Deux endroits", "Trois endroits", "Quatre endroits", "Cinq endroits", "Six endroits", "Sept endroits", "Huit endroits", "Neuf endroits", "Dix endroits"];
const WORDS_EN = ["No place", "One place", "Two places", "Three places", "Four places", "Five places", "Six places", "Seven places", "Eight places", "Nine places", "Ten places"];
export const countWord = (n: number) => t(WORDS, WORDS_EN)[n] ?? t(`${n} endroits`, `${n} places`);
