import { useEffect } from "react";
import { t, titrer } from "./langue";

/** Chaque page a son titre : on la retrouve parmi ses onglets, et un lien envoyé dit ce qu'il contient. */
export function useTitle(title?: string) {
  const full = title ? `${title} | TOUKI` : t("TOUKI : où partir avec ton passeport", "TOUKI: where to go with your passport");
  const description = t("TOUKI : où partir avec ton passeport. Destinations classées selon le visa, le budget, la météo du mois et la sécurité.", "TOUKI: where to go with your passport. Destinations ranked by visa, budget, weather and safety.");
  useEffect(() => titrer(full, description), [full, description]);
}
