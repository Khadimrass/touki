import { useMutation, useQuery } from "@tanstack/react-query";
import { Link, useLocation, useParams } from "react-router-dom";
import { ClimateChart } from "../components/ClimateChart";
import { Icon, SwapIcon } from "../components/Icon";
import { Failure, Header, Loading } from "../components/Layout";
import { api, type Destination as Dest, type Flights, type VisaCriterion } from "../lib/api";
import { at, de, longDate, money, num, tripDates } from "../lib/search";
import { useSearch } from "../lib/useSearch";

const ESCALE = "https://escale-yyz2.onrender.com/";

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
  const q = useQuery({ queryKey: ["destination", code, qs], queryFn: () => api.destination(code, search) });
  const dates = tripDates(search.month, search.days);
  const flights = useMutation({
    mutationFn: (d: Dest) => api.flights({ origin: d.origin.code, destination: d.airport, ...dates, currency: search.currency }),
  });

  const d = q.data;
  return (
    <>
      <Header>
        <Link to={`/resultats?${qs}`} className="inline-flex min-h-11 items-center gap-2 font-semibold no-underline">
          <Icon name="back" width={2} />
          Les destinations
        </Link>
        <Link to={`/comparer?codes=${code}&${qs}`} className="ml-auto inline-flex min-h-11 items-center rounded-xl border-[1.5px] border-ink px-4 font-semibold no-underline">
          Comparer
        </Link>
      </Header>
      <main id="contenu" className="mx-auto flex w-full max-w-[1180px] flex-1 flex-col gap-8 px-4 pt-8 pb-16 md:px-12 md:pt-12">
        {q.isPending && early && (
          <section className="fiche flex flex-col gap-3">
            <p className="m-0 font-mono text-[15px] text-soft">{early.line}</p>
            <h1 className="m-0 font-display text-[52px] leading-[0.95] font-extrabold tracking-[-0.04em] md:text-[80px]">{early.name}</h1>
          </section>
        )}
        {q.isPending && <Loading text="Je rassemble les données du pays…" />}
        {q.isError && <Failure error={q.error} action={<Link to={`/resultats?${qs}`}>Revenir aux destinations</Link>} />}
        {d && (
          <>
            <section className="fiche flex flex-wrap items-end gap-8">
              <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-3">
                <p className="m-0 font-mono text-[15px] text-soft">
                  {d.city}, {num(d.km)} km {de(d.origin.city)}, en {d.month}
                </p>
                <h1 className="m-0 font-display text-[52px] leading-[0.95] font-extrabold tracking-[-0.04em] md:text-[80px]">{d.name}</h1>
                {d.why && <p className="m-0 max-w-[680px] text-[18px] leading-[1.55] md:text-[19px]">{d.why}</p>}
              </div>
              <div className="flex flex-[1_1_320px] flex-col gap-3">
                <button
                  type="button"
                  onClick={() => flights.mutate(d)}
                  disabled={flights.isPending || flights.isSuccess}
                  className="inline-flex min-h-[54px] cursor-pointer items-center justify-center gap-3 rounded-2xl border-0 bg-ink px-6 text-[17px] font-bold text-white disabled:opacity-70"
                >
                  {flights.isPending ? "Recherche des vols…" : flights.data ? (flights.data.offers.length ? "Vols trouvés, juste en dessous" : "Aucun vol à ces dates") : `Chercher les vols ${de(d.month)}`}
                  <SwapIcon from="arrow" to="check" on={Boolean(flights.data?.offers.length)} width={2.4} stroke="#F4A300" />
                </button>
                <a href={ESCALE} target="_blank" rel="noreferrer" className="inline-flex min-h-12 items-center justify-center rounded-[14px] border-[1.5px] border-ink px-4 font-semibold no-underline">
                  Vérifier les escales avec Escale
                </a>
                <p className="m-0 text-center text-[13px] text-soft">
                  Aller le {longDate(dates.outbound)}, retour le {longDate(dates.inbound)}
                </p>
              </div>
            </section>

            {(flights.data || flights.isError) && <FlightList f={flights.data} error={flights.error} />}

            <section aria-label="Les quatre critères" className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <Card color="#14213D" title="Visa pour ton passeport">
                <Big>{d.criteria.visa.label}</Big>
                <p className="m-0 text-[16px] leading-normal font-semibold">{VISA_TEXT[d.criteria.visa.kind]}</p>
                <Source>
                  Passport Index dataset{d.sources.visa.built_on ? `, données du ${longDate(d.sources.visa.built_on)}` : ""}. Vérifie toujours auprès de l'ambassade avant de réserver.
                </Source>
              </Card>
              <Card color="#0F8B6C" title="Sécurité">
                <Big>{d.criteria.safety.level ? `Niveau ${d.criteria.safety.level} sur 4` : "Pas d'avis"}</Big>
                <p className="m-0 text-[16px] leading-normal font-semibold">
                  {d.criteria.safety.level ? d.criteria.safety.label.split(" · ")[1] : "Le Département d'État américain ne publie pas d'avis pour ce pays : le critère compte pour moitié."}
                </p>
                <Source>
                  Département d'État des États-Unis{d.criteria.safety.date ? `, avis du ${longDate(d.criteria.safety.date)}` : ""}
                </Source>
              </Card>
              <Card color="#F4A300" title={`Météo ${at(d.city)}`} wide>
                {d.climate && d.criteria.weather.tmax != null ? (
                  <>
                    <Big>
                      {Math.round(d.criteria.weather.tmax)} °C de maximale en {d.month}
                    </Big>
                    <ClimateChart climate={d.climate} month={search.month} city={d.city} />
                    <Source>
                      Maximales moyennes par mois, {d.month} en safran. En {d.month} : {num(d.criteria.weather.precip ?? 0)} mm de pluie et{" "}
                      {String(d.criteria.weather.wet_days ?? 0).replace(".", ",")} jours de pluie en moyenne (Open-Meteo, 2022 à 2024).
                    </Source>
                  </>
                ) : (
                  <p className="m-0 text-[16px] font-semibold">Pas de relevés météo pour cette ville.</p>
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

function Card({ color, title, wide = false, children }: { color: string; title: string; wide?: boolean; children: React.ReactNode }) {
  return (
    <article className={`flex min-w-0 flex-col gap-3 rounded-[20px] border-t-8 bg-card p-6 ${wide ? "md:col-span-2" : ""}`} style={{ borderTopColor: color }}>
      <h2 className="m-0 text-[15px] font-semibold text-soft">{title}</h2>
      {children}
    </article>
  );
}

const Big = ({ children }: { children: React.ReactNode }) => <p className="m-0 font-display text-[26px] leading-tight font-extrabold md:text-[32px]">{children}</p>;
const Source = ({ children }: { children: React.ReactNode }) => <p className="m-0 text-[13px] leading-normal text-soft">{children}</p>;

function Budget({ d, f, days, budget, currency }: { d: Dest; f?: Flights; days: number; budget: number; currency: string }) {
  const b = d.criteria.budget;
  const flight = f?.offers[0]?.price;
  const total = b.onsite != null && flight != null ? b.onsite + flight : null;
  return (
    <Card color="#9AA6BF" title={`Budget pour ${days} jours`} wide>
      {b.onsite == null ? (
        <p className="m-0 text-[16px] font-semibold">La Banque mondiale ne publie pas de niveau des prix pour ce pays : le coût sur place est inconnu.</p>
      ) : (
        <div className="flex flex-wrap items-baseline gap-x-8 gap-y-2">
          <p className="m-0 font-mono text-[26px] font-medium md:text-[30px]">{money(total ?? b.onsite, currency)}</p>
          <p className="m-0 max-w-[640px] text-[15px] leading-normal">
            {total != null ? (
              <>
                Vol aller-retour <Mono>{money(flight!, currency)}</Mono> + sur place <Mono>{money(b.daily!, currency)}</Mono> par jour.{" "}
                {budget - total >= 0 ? (
                  <>
                    Il te reste <Mono>{money(budget - total, currency)}</Mono> sur tes {money(budget, currency)}.
                  </>
                ) : (
                  <>
                    Il manque <Mono>{money(total - budget, currency)}</Mono> par rapport à tes {money(budget, currency)}.
                  </>
                )}
              </>
            ) : (
              <>
                Sur place seulement : environ <Mono>{money(b.daily!, currency)}</Mono> par jour, d'après le niveau des prix calculé par la Banque mondiale. Cherche les vols pour
                avoir le total.
              </>
            )}
          </p>
        </div>
      )}
      <Source>
        Repère : 23 € par jour en petit budget et 41 € en confort à Madagascar (Le Mag Voyage), ajusté au niveau des prix de chaque pays.
      </Source>
    </Card>
  );
}

const Mono = ({ children }: { children: React.ReactNode }) => <span className="font-mono">{children}</span>;

function FlightList({ f, error }: { f?: Flights; error: unknown }) {
  if (!f) return <Failure error={error} />;
  const hours = (m: number | null) => (m ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")}` : "");
  return (
    <section aria-labelledby="vols" className="flex flex-col gap-3 rounded-[20px] bg-card p-6">
      <h2 id="vols" className="m-0 font-display text-[22px] font-bold">
        Vols {f.origin} → {f.destination}, aller-retour
      </h2>
      {f.offers.length === 0 ? (
        <p className="m-0">Google Flights ne propose pas de vol à ces dates.</p>
      ) : (
        <ol className="m-0 flex list-none flex-col gap-2 p-0">
          {f.offers.slice(0, 3).map((o, i) => (
            <li key={i} className="flex flex-wrap items-baseline gap-x-4 gap-y-1 border-b border-rule pb-2 last:border-0">
              <span className="min-w-[130px] font-mono text-[20px]">{money(o.price, f.currency)}</span>
              <span className="font-semibold">{o.airlines.join(", ")}</span>
              <span className="text-soft">
                {o.stops.length ? `escale${o.stops.length > 1 ? "s" : ""} à ${o.stops.join(", ")}` : "direct"}
                {o.duration_min ? `, ${hours(o.duration_min)} à l'aller` : ""}
              </span>
            </li>
          ))}
        </ol>
      )}
      <p className="m-0 text-[13px] text-soft">
        Prix Google Flights via SerpApi pour un adulte. Si une escale tombe dans un pays qui demande un visa de transit, Escale te le dit.
      </p>
    </section>
  );
}
