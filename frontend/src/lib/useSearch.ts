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

const WORDS = ["Aucune destination", "Une destination", "Deux destinations", "Trois destinations", "Quatre destinations", "Cinq destinations", "Six destinations", "Sept destinations", "Huit destinations", "Neuf destinations", "Dix destinations"];
const WORDS_EN = ["No destination", "One destination", "Two destinations", "Three destinations", "Four destinations", "Five destinations", "Six destinations", "Seven destinations", "Eight destinations", "Nine destinations", "Ten destinations"];
export const countWord = (n: number) => t(WORDS, WORDS_EN)[n] ?? t(`${n} destinations`, `${n} destinations`);
