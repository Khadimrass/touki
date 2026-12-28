import { useMutation, useQuery } from "@tanstack/react-query";
import { Link, useLocation, useParams } from "react-router-dom";
import { ClimateChart } from "../components/ClimateChart";
import { DrawnCheck } from "../components/Buttons";
import { Icon } from "../components/Icon";
import { Failure, Header, Loading } from "../components/Layout";
import { api, type Destination as Dest, type Flights, type VisaCriterion } from "../lib/api";
import { at, de, decimal, longDate, money, num, tripDates } from "../lib/search";
import { useSearch } from "../lib/useSearch";
import { langue, t } from "../lib/langue";

const ESCALE = "https://escale-yyz2.onrender.com/";

const VISA_TEXT_EN: Record<VisaCriterion["kind"], string> = {
  visa_free: "No visa paperwork before you leave: a valid passport is enough.",
  eta: "An electronic travel authorisation must be requested online before you leave.",
  on_arrival: "You get the visa on arrival, at the airport.",
  e_visa: "The electronic visa must be requested online before you leave.",
  required: "The visa must be requested from the embassy or consulate before you leave.",
};
const VISA_TEXT: Record<VisaCriterion["kind"], string> = {
  visa_free: "Pas de démarche de visa avant le départ : le passeport suffit, en cours de validité.",
  eta: "Une autorisation électronique de voyage se demande en ligne avant le départ.",
  on_arrival: "Le visa se prend à l'arrivée, à l'aéroport.",
  e_visa: "Le visa électronique se demande en ligne avant le départ.",
  required: "Le visa se demande à l'ambassade ou au consulat, avant le départ.",
};

export default function Destination() {
  const { code = "" } = useParams();
  const { search, qs } = useSearch();
  const early = useLocation().state as { name: string; line: string } | null;
  const q = useQuery({ queryKey: ["destination", code, qs, langue()], queryFn: () => api.destination(code, search), placeholderData: (before, q) => (q?.queryKey[1] === code && q.queryKey[2] === qs ? before : undefined) });
  const dates = tripDates(search.month, search.days);
  const flights = useMutation({
    mutationFn: (d: Dest) => api.flights({ origin: d.origin.code, destination: d.airport, ...dates, currency: search.currency }),
  });

  const found = Boolean(flights.data?.offers.length);
  const d = q.data;
  return (
    <>
      <Header>
        <Link to={`/resultats?${qs}`} className="inline-flex min-h-11 items-center gap-2 font-semibold no-underline">
          <Icon name="back" width={2} />
          {t("Les destinations", "Destinations")}
        </Link>
        <Link to={`/comparer?codes=${code}&${qs}`} className="btn btn-line ml-auto">
          {t("Comparer", "Compare")}
        </Link>
      </Header>
      <main id="contenu" className="mx-auto flex w-full max-w-[1180px] flex-1 flex-col gap-8.5 px-5.25 pt-8.5 pb-13.75 md:px-13.75 md:pt-13.75">
        {q.isPending && early && (
          <section className="fiche flex flex-col gap-3.25">
            <p className="m-0 font-mono text-[15px] text-soft">{early.line}</p>
            <h1 className="m-0 font-display text-[52px] leading-[0.95] font-semibold tracking-[-0.04em] md:text-[80px]">{early.name}</h1>
          </section>
        )}
        {q.isPending && <Loading text={t("Je rassemble les données du pays…", "Gathering the country's data…")} />}
        {q.isError && <Failure error={q.error} action={<Link to={`/resultats?${qs}`}>{t("Revenir aux destinations", "Back to destinations")}</Link>} />}
        {d && (
          <>
            <section className="fiche flex flex-wrap items-end gap-8.5">
              <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-3.25">
                <p className="m-0 font-mono text-[15px] text-soft">
                  {d.city}, {num(d.km)} km {de(d.origin.city)}, {t("en", "in")} {d.month}
                </p>
                <h1 className="m-0 font-display text-[52px] leading-[0.95] font-semibold tracking-[-0.04em] md:text-[80px]">{d.name}</h1>
                {d.why && <p className="m-0 max-w-[680px] text-[18px] leading-[1.55] md:text-[19px]">{d.why}</p>}
              </div>
              <div className="flex flex-[1_1_320px] flex-col gap-3.25">
                <button
                  type="button"
                  onClick={() => flights.mutate(d)}
                  disabled={flights.isPending || flights.isSuccess}
                  className={`btn btn-lg ${found ? "is-done is-new" : "btn-main"}`}
                >
                  {flights.isPending && <span className="inline-block size-4 animate-spin rounded-full border-2 border-white border-t-transparent motion-reduce:animate-none" aria-hidden="true" />}
                  {found && <DrawnCheck size={20} />}
                  {flights.isPending ? t("Recherche des vols…", "Searching flights…") : found ? t("Vols trouvés", "Flights found") : flights.data ? t("Aucun vol à ces dates", "No flights on these dates") : t(`Chercher les vols ${de(d.month)}`, `Search flights for ${d.month}`)}
                </button>
                <a href={ESCALE} target="_blank" rel="noreferrer" className="btn btn-line">
                  {t("Vérifier les escales avec Escale", "Check layovers with Escale")}
                </a>
                <p className="m-0 text-center text-[13px] text-soft">
                  {t(`Aller le ${longDate(dates.outbound)}, retour le ${longDate(dates.inbound)}`, `Out on ${longDate(dates.outbound)}, back on ${longDate(dates.inbound)}`)}
                </p>
              </div>
            </section>

            {(flights.data || flights.isError) && <FlightList f={flights.data} error={flights.error} />}

            <section aria-label={t("Les quatre critères", "The four criteria")} className="grid grid-cols-1 gap-3.25 md:grid-cols-2">
              <Card title={t("Visa pour ton passeport", "Visa for your passport")}>
                <Big>{d.criteria.visa.label}</Big>
                <p className="m-0 text-[16px] leading-normal font-semibold">{t(VISA_TEXT, VISA_TEXT_EN)[d.criteria.visa.kind]}</p>
                <Source>
                  Passport Index dataset{d.sources.visa.built_on ? t(`, données du ${longDate(d.sources.visa.built_on)}`, `, data from ${longDate(d.sources.visa.built_on)}`) : ""}. {t("Vérifie toujours auprès de l'ambassade avant de réserver.", "Always check with the embassy before you book.")}
                </Source>
              </Card>
              <Card title={t("Sécurité", "Safety")}>
                <Big>{d.criteria.safety.level ? t(`Niveau ${d.criteria.safety.level} sur 4`, `Level ${d.criteria.safety.level} of 4`) : t("Pas d'avis", "No advisory")}</Big>
                <p className="m-0 text-[16px] leading-normal font-semibold">
                  {d.criteria.safety.level ? d.criteria.safety.label.split(" · ")[1] : t("Le Département d'État américain ne publie pas d'avis pour ce pays : le critère compte pour moitié.", "The US Department of State publishes no advisory for this country: the criterion counts for half.")}
                </p>
                <Source>
                  {t("Département d'État des États-Unis", "US Department of State")}{d.criteria.safety.date ? t(`, avis du ${longDate(d.criteria.safety.date)}`, `, advisory of ${longDate(d.criteria.safety.date)}`) : ""}
                </Source>
              </Card>
              <Card title={`${t("Météo", "Weather")} ${at(d.city)}`} wide>
                {d.climate && d.criteria.weather.tmax != null ? (
                  <>
                    <Big>
                      {t(`${Math.round(d.criteria.weather.tmax)} °C de maximale en ${d.month}`, `${Math.round(d.criteria.weather.tmax)} °C high in ${d.month}`)}
                    </Big>
                    <ClimateChart climate={d.climate} month={search.month} city={d.city} />
                    <Source>
                      {t(
                        `Maximales moyennes par mois, ${d.month} en safran. En ${d.month} : ${num(d.criteria.weather.precip ?? 0)} mm de pluie et ${decimal(d.criteria.weather.wet_days ?? 0)} jours de pluie en moyenne (Open-Meteo, 2022 à 2024).`,
                        `Average highs by month, ${d.month} in saffron. In ${d.month}: ${num(d.criteria.weather.precip ?? 0)} mm of rain and ${decimal(d.criteria.weather.wet_days ?? 0)} rainy days on average (Open-Meteo, 2022 to 2024).`,
                      )}
                    </Source>
                  </>
                ) : (
                  <p className="m-0 text-[16px] font-semibold">{t("Pas de relevés météo pour cette ville.", "No weather readings for this city.")}</p>
                )}
              </Card>
              <Budget d={d} f={flights.data} days={search.days} budget={search.budget} currency={search.currency} />
            </section>
          </>
        )}
      </main>
    </>
  );
}

function Card({ title, wide = false, children }: { title: string; wide?: boolean; children: React.ReactNode }) {
  return (
    <article className={`flex min-w-0 flex-col gap-3.25 panel rounded-[20px] bg-card p-5.25 ${wide ? "md:col-span-2" : ""}`}>
      <h2 className="m-0 text-[15px] font-semibold text-soft">{title}</h2>
      {children}
    </article>
  );
}

const Big = ({ children }: { children: React.ReactNode }) => <p className="m-0 font-display text-[26px] leading-tight font-semibold md:text-[32px]">{children}</p>;
const Source = ({ children }: { children: React.ReactNode }) => <p className="m-0 text-[13px] leading-normal text-soft">{children}</p>;

function Budget({ d, f, days, budget, currency }: { d: Dest; f?: Flights; days: number; budget: number; currency: string }) {
  const b = d.criteria.budget;
  const flight = f?.offers[0]?.price;
  const total = b.onsite != null && flight != null ? b.onsite + flight : null;
  return (
    <Card title={t(`Budget pour ${days} jours`, `Budget for ${days} days`)} wide>
      {b.onsite == null ? (
        <p className="m-0 text-[16px] font-semibold">{t("La Banque mondiale ne publie pas de niveau des prix pour ce pays : le coût sur place est inconnu.", "The World Bank publishes no price level for this country: the cost on the ground is unknown.")}</p>
      ) : (
        <div className="flex flex-wrap items-baseline gap-x-8.5 gap-y-2">
          <p className="m-0 font-mono text-[26px] font-medium md:text-[30px]">{money(total ?? b.onsite, currency)}</p>
          <p className="m-0 max-w-[640px] text-[15px] leading-normal">
            {total != null ? (
              <>
                {t("Vol aller-retour", "Return flight")} <Mono>{money(flight!, currency)}</Mono> {t("+ sur place", "+ on the ground")} <Mono>{money(b.daily!, currency)}</Mono> {t("par jour.", "a day.")}{" "}
                {budget - total >= 0 ? (
                  <>
                    {t("Il te reste", "You have")} <Mono>{money(budget - total, currency)}</Mono> {t(`sur tes ${money(budget, currency)}.`, `left out of your ${money(budget, currency)}.`)}
                  </>
                ) : (
                  <>
                    {t("Il manque", "You are")} <Mono>{money(total - budget, currency)}</Mono> {t(`par rapport à tes ${money(budget, currency)}.`, `over your ${money(budget, currency)}.`)}
                  </>
                )}
              </>
            ) : (
              <>
                {t("Sur place seulement : environ", "On the ground only: about")} <Mono>{money(b.daily!, currency)}</Mono>{" "}
                {t("par jour, d'après le niveau des prix calculé par la Banque mondiale. Cherche les vols pour avoir le total.", "a day, based on World Bank price levels. Search flights to get the total.")}
              </>
            )}
          </p>
        </div>
      )}
      <Source>
        {t("Repère : 23 € par jour en petit budget et 41 € en confort à Madagascar (Le Mag Voyage), ajusté au niveau des prix de chaque pays.", "Reference: €23 a day on a small budget and €41 in comfort in Madagascar (Le Mag Voyage), adjusted to each country's price level.")}
      </Source>
    </Card>
  );
}

const Mono = ({ children }: { children: React.ReactNode }) => <span className="font-mono">{children}</span>;

function FlightList({ f, error }: { f?: Flights; error: unknown }) {
  if (!f) return <Failure error={error} />;
  const hours = (m: number | null) => (m ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")}` : "");
  return (
    <section aria-labelledby="vols" className="rise panel flex flex-col gap-3.25 rounded-[20px] bg-card p-5.25">
      <h2 id="vols" className="m-0 font-display text-[22px] font-semibold">
        {t(`Vols ${f.origin} → ${f.destination}, aller-retour`, `Return flights ${f.origin} → ${f.destination}`)}
      </h2>
      {f.offers.length === 0 ? (
        <p className="m-0">{t("Google Flights ne propose pas de vol à ces dates.", "Google Flights has no flights on these dates.")}</p>
      ) : (
        <ol className="m-0 flex list-none flex-col gap-2 p-0">
          {f.offers.slice(0, 3).map((o, i) => (
            <li key={i} className="flex flex-wrap items-baseline gap-x-3.25 gap-y-1.25 border-b border-rule pb-2 last:border-0">
              <span className="min-w-[130px] font-mono text-[20px]">{money(o.price, f.currency)}</span>
              <span className="font-semibold">{o.airlines.join(", ")}</span>
              <span className="text-soft">
                {o.stops.length ? t(`escale${o.stops.length > 1 ? "s" : ""} à ${o.stops.join(", ")}`, `${o.stops.length > 1 ? "layovers" : "layover"} in ${o.stops.join(", ")}`) : t("direct", "non-stop")}
                {o.duration_min ? t(`, ${hours(o.duration_min)} à l'aller`, `, ${hours(o.duration_min)} outbound`) : ""}
              </span>
            </li>
          ))}
        </ol>
      )}
      <p className="m-0 text-[13px] text-soft">
        {t("Prix Google Flights via SerpApi pour un adulte. Si une escale tombe dans un pays qui demande un visa de transit, Escale te le dit.", "Google Flights prices through SerpApi for one adult. If a layover falls in a country that requires a transit visa, Escale will tell you.")}
      </p>
    </section>
  );
}
