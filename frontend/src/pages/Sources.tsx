import { useQuery } from "@tanstack/react-query";
import { Header, Loading } from "../components/Layout";
import { api } from "../lib/api";
import { longDate } from "../lib/search";

const USE: Record<string, string> = {
  visa: "Le régime d'entrée pour chaque passeport et chaque pays : sans visa (et pour combien de jours), autorisation en ligne, visa à l'arrivée, e-visa ou ambassade.",
  safety: "Le niveau de conseil aux voyageurs, de 1 à 4. Le niveau 4 écarte le pays.",
  prices: "Le niveau des prix de chaque pays, rapporté à celui de Madagascar pour estimer le coût d'une journée sur place.",
  budget: "Le repère de départ : 23 € par jour en petit budget, 41 € en confort, à Madagascar.",
  climate: "Les maximales quotidiennes et la pluie de 2022 à 2024 à l'aéroport principal de chaque pays, ramenées en moyennes mensuelles.",
};

export default function Sources() {
  const q = useQuery({ queryKey: ["sources"], queryFn: api.sources });
  return (
    <>
      <Header nav />
      <main id="contenu" className="mx-auto flex w-full max-w-[900px] flex-1 flex-col gap-8.5 px-5.25 pt-13.75 pb-13.75 md:px-13.75">
        <div className="flex flex-col gap-3.25">
          <h1 className="m-0 font-display text-[40px] font-semibold tracking-[-0.03em] md:text-[52px]">Sources et méthode</h1>
          <p className="m-0 text-[18px] leading-relaxed">
            Chaque destination reçoit une note de 0 à 1 sur quatre critères. Le classement les pondère ainsi : visa 30 %, budget 25 %, météo du mois 25 %, sécurité 20 %. Les
            données sont reconstruites chaque mois par une tâche automatique.
          </p>
        </div>
        {q.isPending && <Loading text="Chargement des sources…" />}
        {q.data && (
          <ul className="m-0 flex list-none flex-col gap-3.25 p-0">
            {Object.entries(q.data.sources).map(([key, s]) => (
              <li key={key} className="flex flex-col gap-2 panel rounded-[18px] bg-card p-5.25">
                <a href={s.url} target="_blank" rel="noreferrer" className="font-display text-[19px] font-semibold">
                  {s.title}
                </a>
                <p className="m-0 text-[16px] leading-normal">{USE[key]}</p>
                {s.built_on && <p className="m-0 text-[13px] text-soft">Données lues le {longDate(s.built_on)}</p>}
              </li>
            ))}
          </ul>
        )}
        <section className="flex flex-col gap-3.25 text-[16px] leading-relaxed">
          <h2 className="m-0 font-display text-[26px] font-semibold">Les règles de notation</h2>
          <ul className="m-0 flex flex-col gap-2 pl-5.25">
            <li>Visa : sans visa 1 ; autorisation en ligne 0,9 ; visa à l'arrivée 0,85 ; e-visa 0,75 ; ambassade 0,2 (écarté sauf demande).</li>
            <li>Sécurité : niveau 1 vaut 1 ; niveau 2, 0,7 ; niveau 3, 0,3 ; niveau 4 écarté ; sans avis, 0,5.</li>
            <li>
              Météo : la maximale moyenne du mois doit tomber entre 20 et 29 °C (26 à 33 °C si tu aimes la chaleur, 14 à 22 °C pour la fraîcheur) ; les jours de pluie retirent
              jusqu'à 70 % de la note.
            </li>
            <li>Budget : coût sur place jusqu'à 30 % du budget total, note pleine ; 80 % et plus, note nulle ; la distance du vol compte pour 30 %.</li>
            <li>« La mer » écarte les pays sans côte ; « Pas trop loin » réduit la note des destinations lointaines.</li>
          </ul>
          <p className="m-0">
            Les phrases d'explication sont rédigées par Gemini à partir de ces chiffres. Une phrase n'est gardée que si chacun de ses nombres figure dans les données ; sinon, une phrase
            construite sans IA la remplace.
          </p>
          <p className="m-0">
            Le logo vient de Flaticon :{" "}
            <a href="https://www.flaticon.com/fr/icones-gratuites/coupon" title="coupon icônes" target="_blank" rel="noreferrer">
              Coupon icônes créées par Magnific – Flaticon
            </a>
            .
          </p>
        </section>
      </main>
    </>
  );
}
