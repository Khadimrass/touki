import { useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { fromParams, toParams } from "./search";
import { loadSearch } from "./storage";

/** La recherche lue dans l'adresse de la page, complétée par la dernière recherche de ce navigateur. */
export function useSearch() {
  const [params] = useSearchParams();
  const search = useMemo(() => fromParams(params, loadSearch()), [params]);
  const qs = useMemo(() => toParams(search).toString(), [search]);
  return { search, qs };
}

const WORDS = ["Aucun endroit", "Un endroit", "Deux endroits", "Trois endroits", "Quatre endroits", "Cinq endroits", "Six endroits", "Sept endroits", "Huit endroits", "Neuf endroits", "Dix endroits"];
export const countWord = (n: number) => WORDS[n] ?? `${n} endroits`;
