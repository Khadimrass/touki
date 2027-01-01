import { useQuery } from "@tanstack/react-query";
import { Header, Loading } from "../components/Layout";
import { api } from "../lib/api";
import { longDate } from "../lib/search";
import { langue, t } from "../lib/langue";
import { useTitle } from "../lib/useTitle";

const USE_EN: Record<string, string> = {
  visa: "The entry rules for each passport and each country: visa-free (and for how many days), online authorisation, visa on arrival, e-visa or embassy.",
  safety: "The travel advisory level, from 1 to 4. Level 4 rules the country out.",
  prices: "Each country's price level, relative to Madagascar, to estimate the cost of a day on the ground.",
  budget: "The starting point: €23 a day on a small budget, €41 in comfort, in Madagascar.",
  climate: "Daily highs and rain from 2022 to 2024 at each country's main airport, turned into monthly averages.",
};
const USE: Record<string, string> = {
  visa: "Le régime d'entrée pour chaque passeport et chaque pays : sans visa (et pour combien de jours), autorisation en ligne, visa à l'arrivée, e-visa ou ambassade.",
  safety: "Le niveau de conseil aux voyageurs, de 1 à 4. Le niveau 4 écarte le pays.",
  prices: "Le niveau des prix de chaque pays, rapporté à celui de Madagascar pour estimer le coût d'une journée sur place.",
  budget: "Le repère de départ : 23 € par jour en petit budget, 41 € en confort, à Madagascar.",
  climate: "Les maximales quotidiennes et la pluie de 2022 à 2024 à l'aéroport principal de chaque pays, ramenées en moyennes mensuelles.",
};

export default function Sources() {
  useTitle(t("Sources et méthode", "Sources and method"));
  const q = useQuery({ queryKey: ["sources", langue()], queryFn: api.sources });
  return (
    <>
      <Header nav />
      <main id="contenu" className="mx-auto flex w-full max-w-[900px] flex-1 flex-col gap-8.5 px-4 pt-8.5 pb-13.75 md:px-13.75">
        <div className="flex flex-col gap-3.25">
          <h1 className="m-0 font-display text-[40px] font-semibold tracking-[-0.03em] md:text-[52px]">{t("Sources et méthode", "Sources and method")}</h1>
          <p className="m-0 text-[18px] leading-relaxed">
            {t("Chaque destination reçoit une note de 0 à 1 sur quatre critères. Le classement les pondère ainsi : visa 30 %, budget 25 %, météo du mois 25 %, sécurité 20 %. Les données sont reconstruites chaque jour par une tâche automatique.", "Each destination gets a score from 0 to 1 on four criteria. The ranking weighs them as follows: visa 30%, budget 25%, weather that month 25%, safety 20%. An automatic job rebuilds the data every day.")}
          </p>
        </div>
        {q.isPending && <Loading text={t("Chargement des sources…", "Loading sources…")} />}
        {q.data && (
          <ul className="m-0 flex list-none flex-col gap-3.25 p-0">
            {Object.entries(q.data.sources).map(([key, s]) => (
              <li key={key} className="flex flex-col gap-2 panel rounded-[18px] bg-card p-5.25">
                <a href={s.url} target="_blank" rel="noreferrer" className="font-display text-[19px] font-semibold">
                  {s.title}
                </a>
                <p className="m-0 text-[16px] leading-normal">{t(USE, USE_EN)[key]}</p>
                {s.built_on && <p className="m-0 text-[13px] text-soft">{t("Données lues le", "Data read on")} {longDate(s.built_on)}</p>}
              </li>
            ))}
          </ul>
        )}
        <section className="flex flex-col gap-3.25 text-[16px] leading-relaxed">
          <h2 className="m-0 font-display text-[26px] font-semibold">{t("Les règles de notation", "Scoring rules")}</h2>
          <ul className="m-0 flex flex-col gap-2 pl-5.25">
            <li>{t("Visa : sans visa 1 ; autorisation en ligne 0,9 ; visa à l'arrivée 0,85 ; e-visa 0,75 ; ambassade 0,2 (écarté sauf demande).", "Visa: visa-free 1; online authorisation 0.9; visa on arrival 0.85; e-visa 0.75; embassy 0.2 (left out unless requested).")}</li>
            <li>{t("Sécurité : niveau 1 vaut 1 ; niveau 2, 0,7 ; niveau 3, 0,3 ; niveau 4 écarté ; sans avis, 0,5.", "Safety: level 1 scores 1; level 2, 0.7; level 3, 0.3; level 4 is left out; no advisory, 0.5.")}</li>
            <li>
              {t("Météo : la maximale moyenne du mois doit tomber entre 20 et 29 °C (26 à 33 °C si tu aimes la chaleur, 14 à 22 °C pour la fraîcheur) ; les jours de pluie retirent jusqu'à 70 % de la note.", "Weather: the average high of the month should fall between 20 and 29 °C (26 to 33 °C if you like warm weather, 14 to 22 °C for cool weather); rainy days take away up to 70% of the score.")}
            </li>
            <li>{t("Budget : vol aller-retour et séjour jusqu'à la moitié de ton budget total, note pleine ; au-delà, la note baisse ; plus que ton budget, note nulle et la destination passe après celles qui y tiennent. Le prix du vol vient d'un relevé Google Flights quand on l'a, sinon d'une estimation selon la distance, qui se trompe de 25 % en moyenne sur les trajets relevés.", "Budget: a return flight and a stay within half of your total budget get full marks; beyond that the score drops; above your budget it is zero and the destination comes after those that fit. The flight price comes from a Google Flights reading when we have one, otherwise from an estimate based on distance, which is off by 25% on average on the routes we checked.")}</li>
            <li>{t("« La mer » écarte les pays sans côte ; « Pas trop loin » réduit la note des destinations lointaines.", "\"The sea\" leaves out landlocked countries; \"Not too far\" lowers the score of distant destinations.")}</li>
          </ul>
          <p className="m-0">
            {t("Les phrases d'explication sont rédigées par Gemini à partir de ces chiffres. Une phrase n'est gardée que si chacun de ses nombres figure dans les données ; sinon, une phrase construite sans IA la remplace.", "The explanations are written by Gemini from these figures. A sentence is only kept if every number in it appears in the data; otherwise, a sentence built without AI replaces it.")}
          </p>
          <p className="m-0">
            {t("Le logo vient de Flaticon :", "The logo comes from Flaticon:")}{" "}
            <a href="https://www.flaticon.com/fr/icones-gratuites/coupon" title={t("coupon icônes", "coupon icons")} target="_blank" rel="noreferrer">
              {t("Coupon icônes créées par Magnific – Flaticon", "Coupon icons created by Magnific – Flaticon")}
            </a>
            .
          </p>
        </section>
      </main>
    </>
  );
}
