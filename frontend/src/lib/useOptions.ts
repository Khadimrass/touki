import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { api, type Options } from "./api";
import { MONTHS } from "./search";
import { loadOptions, saveOptions } from "./storage";

/** De quoi afficher l'accueil entier dès la première visite, avec la recherche par défaut (voir defaultSearch). */
const START: Options = {
  passports: [{ code: "SN", name: "Sénégal" }],
  origins: [{ code: "IST", city: "Istanbul", country: "Turquie", country_code: "TR" }],
  currencies: ["TRY", "EUR", "USD", "XOF", "MAD", "GBP", "CHF", "MGA"],
  interests: [
    { code: "mer", label: "La mer" },
    { code: "chaleur", label: "La chaleur" },
    { code: "fraicheur", label: "La fraîcheur" },
    { code: "proche", label: "Pas trop loin" },
  ],
  months: MONTHS,
};

/** Les listes de l'API. En attendant sa réponse : celles de la dernière visite, sinon le strict nécessaire. */
export function useOptions(): { options: Options; loaded: boolean; failed: boolean } {
  const q = useQuery({ queryKey: ["options"], queryFn: api.options, staleTime: Infinity });
  const [before] = useState(() => loadOptions() ?? START);
  useEffect(() => {
    if (q.data) saveOptions(q.data);
  }, [q.data]);
  return { options: q.data ?? before, loaded: Boolean(q.data), failed: q.isError };
}
