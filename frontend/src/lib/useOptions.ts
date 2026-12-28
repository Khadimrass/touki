import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo } from "react";
import { api, type Options } from "./api";
import { langue, t } from "./langue";
import { months } from "./search";
import { loadOptions, saveOptions } from "./storage";

/** De quoi afficher l'accueil entier dès la première visite, avec la recherche par défaut (voir defaultSearch). */
const start = (): Options => ({
  passports: [{ code: "SN", name: t("Sénégal", "Senegal") }],
  origins: [{ code: "IST", city: "Istanbul", country: t("Turquie", "Türkiye"), country_code: "TR" }],
  currencies: ["TRY", "EUR", "USD", "XOF", "MAD", "GBP", "CHF", "MGA"],
  interests: [
    { code: "mer", label: t("La mer", "The sea") },
    { code: "chaleur", label: t("La chaleur", "Warm weather") },
    { code: "fraicheur", label: t("La fraîcheur", "Cool weather") },
    { code: "proche", label: t("Pas trop loin", "Not too far") },
  ],
  months: months(),
});

/** Les listes de l'API. En attendant sa réponse : celles de la dernière visite, sinon le strict nécessaire. */
export function useOptions(): { options: Options; loaded: boolean; failed: boolean } {
  const l = langue();
  const q = useQuery({ queryKey: ["options", l], queryFn: api.options, staleTime: Infinity });
  // biome-ignore lint: la langue change ce que loadOptions relit
  const before = useMemo(() => loadOptions() ?? start(), [l]);
  useEffect(() => {
    if (q.data) saveOptions(q.data);
  }, [q.data]);
  return { options: q.data ?? before, loaded: Boolean(q.data), failed: q.isError };
}
