import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { CompareButton } from "../components/Buttons";
import { flagUrl, RankedFlag } from "../components/Flag";
import { Icon } from "../components/Icon";
import { Failure, Header, Loading } from "../components/Layout";
import { MorphLink } from "../components/MorphLink";
import { PriceBox } from "../components/PriceBox";
import { Rose } from "../components/Rose";
import { SearchSummary } from "../components/SearchSummary";
import { api, type Recommendation, type Result } from "../lib/api";
import { afterColon, de, longDate, money, num, type Search, toParams } from "../lib/search";
import { loadCompare, saveCompare } from "../lib/storage";
import { flightLabel, leftText, wayOut } from "../lib/trip";
import { useOptions } from "../lib/useOptions";
import { countWord, useSearch } from "../lib/useSearch";
import { langue, t } from "../lib/langue";
import { useTitle } from "../lib/useTitle";

export function Results() {
  const { search, qs } = useSearch();
  const { options } = useOptions();
  const rec = useQuery({ queryKey: ["recommend", qs, langue()], queryFn: () => api.recommend(search), placeholderData: (before, q) => (q?.queryKey[1] === qs ? before : undefined) });
  const [compare, setCompare] = useState<string[]>(loadCompare);
  const [cleared, setCleared] = useState<string[] | null>(null);
  const [showRose, setShowRose] = useState(false);

  const keep = (codes: string[]) => {
    saveCompare(codes);
    setCompare(codes);
  };

  // « Liste vidée » reste affiché le temps de pouvoir annuler.
  useEffect(() => {
    if (!cleared) return;
    const timer = setTimeout(() => setCleared(null), 7000);
    return () => clearTimeout(timer);
  }, [cleared]);

  // La fiche est chargée d'avance : elle s'ouvre sans attendre.
  useEffect(() => void import("./Destination"), []);

  function toggleCompare(code: string) {
    setCleared(null);
    keep(compare.includes(code) ? compare.filter((c) => c !== code) : compare.length < 3 ? [...compare, code] : compare);
  }

  const month = options.months[search.month - 1] ?? "";
  const data = rec.data;
  const short = data && !data.within_budget ? wayOut(data.results) : null;
  const nameOf = (code: string) => options.origins.find((o) => o.country_code === code)?.country ?? code;
  useTitle(t(`Où partir en ${month}`, `Where to go in ${month}`));

  return (
    <>
      <Header wide>
        <SearchSummary s={search} options={options} />
      </Header>
      <main id="contenu" className={`mx-auto flex w-full flex-1 flex-col gap-8.5 px-4 pt-7 pb-13.75 md:px-13.75 md:pt-10 xl:flex-row xl:items-start ${short ? "max-w-[920px]" : "max-w-[1344px]"}`}>
        <section aria-labelledby="res-title" className="flex min-w-0 flex-1 flex-col gap-3.25 md:gap-4">
          {rec.isPending && <Waiting />}
          {rec.isError && <Failure error={rec.error} action={<Link to="/">{t("Modifier la recherche", "Edit the search")}</Link>} />}
          {data && data.results.length === 0 && (
            <>
              <Title>{t(`Rien ne passe tous les filtres en ${data.month}`, `Nothing passes every filter in ${data.month}`)}</Title>
              <Empty />
            </>
          )}
          {data && short && <TooShort data={data} way={short} search={search} qs={qs} />}
          {data && data.results.length > 0 && !short && (
            <>
              <Intro data={data} search={search} />
              <ol className="m-0 flex list-none flex-col gap-3.25 p-0 md:gap-4">
                {data.results.map((r, i) => (
                  <Card key={r.code} r={r} rank={i + 1} qs={qs} search={search} month={month} from={data.origin.city} compared={compare.includes(r.code)} compareFull={compare.length >= 3} onCompare={() => toggleCompare(r.code)} />
                ))}
              </ol>
              <Notes data={data} />
            </>
          )}
        </section>

        {data && data.results.length > 0 && !short && (
          <aside aria-labelledby="rose-title" className="flex flex-col gap-3.25 rounded-[20px] bg-ink p-5.25 text-white xl:w-[420px] xl:flex-none">
            <div className="flex items-center gap-3.25">
              <Icon name="globe" size={22} stroke="#F4A300" width={2} />
              <h2 id="rose-title" className="m-0 font-display text-[22px] font-semibold">
                {t("Rose des distances", "Distance rose")}
              </h2>
              <button type="button" aria-expanded={showRose} onClick={() => setShowRose((v) => !v)} className="ml-auto min-h-11 cursor-pointer border-0 bg-transparent font-bold text-saffron md:hidden">
                {showRose ? t("Masquer", "Hide") : t("Afficher", "Show")}
              </button>
            </div>
            <div className={`${showRose ? "flex" : "hidden"} flex-col gap-3.25 md:flex`}>
              <p className="m-0 text-[15px] leading-normal text-night-text">
                {t(`Chaque destination est placée dans sa direction depuis ${data.origin.city}, à sa distance à vol d'oiseau.`, `Each destination sits in its direction from ${data.origin.city}, at its straight-line distance.`)}
              </p>
              <div className="flex justify-center">
                <Rose from={data.origin.city} results={data.results} />
              </div>
            </div>
          </aside>
        )}
      </main>
      <div role="status" className="contents">
        {(compare.length > 0 || cleared) && (
          <div className="bar-in sticky bottom-4 z-10 mx-auto mb-3.25 flex w-[min(600px,calc(100%-2rem))] items-center gap-3.25 rounded-2xl bg-ink px-3.25 md:px-5.25 py-3.25 text-white shadow-lg">
            {compare.length > 0 ? (
              <>
                <span key={compare.length} className="pop flex size-7 flex-none items-center justify-center rounded-full bg-saffron font-bold text-ink">
                  {compare.length}
                </span>
                <span className="min-w-0 flex-1 text-[14px] leading-snug md:text-[16px]">
                  <span className="sr-only">{t("sur 3 à comparer : ", "of 3 to compare: ")}</span>
                  {compare.map(nameOf).join(", ")}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setCleared(compare);
                    keep([]);
                  }}
                  className="min-h-11 cursor-pointer border-0 bg-transparent px-2 text-[15px] text-night-text underline"
                >
                  {t("Vider", "Clear")}
                </button>
                <Link to={`/comparer?codes=${compare.join(",")}&${qs}`} className="btn btn-sun ml-auto">
                  {t("Comparer", "Compare")}
                  <Icon name="arrow" width={2.4} />
                </Link>
              </>
            ) : (
              <>
                <span className="text-[15px]">{t("Liste vidée", "List cleared")}</span>
                <button
                  type="button"
                  onClick={() => {
                    keep(cleared ?? []);
                    setCleared(null);
                  }}
                  className="ml-auto min-h-11 cursor-pointer border-0 bg-transparent px-2 font-bold text-saffron"
                >
                  {t("Annuler", "Undo")}
                </button>
              </>
            )}
          </div>
        )}
      </div>
    </>
  );
}

const Title = ({ children }: { children: React.ReactNode }) => (
  <h1 id="res-title" className="m-0 font-display text-[28px] leading-[1.15] font-semibold tracking-[-0.03em] md:text-[40px]">
    {children}
  </h1>
);

/** La forme de la page à venir, dès le clic : on voit que la recherche est partie. */
function Waiting() {
  return (
    <>
      <h1 id="res-title" className="sr-only">
        {t("Recherche en cours", "Searching")}
      </h1>
      <Loading text={t("Je compare tous les pays pour ton passeport…", "Comparing every country for your passport…")} />
      {[0, 1, 2].map((i) => (
        <div key={i} aria-hidden="true" className="panel flex gap-5.25 rounded-[20px] bg-card p-4 max-md:flex-col md:p-5.25">
          <span className="flex flex-1 flex-col gap-3.25">
            <span className="flex items-center gap-4">
              <span className="bone h-[57px] w-[76px]" />
              <span className="bone h-7 w-1/2" />
            </span>
            <span className="bone h-4 w-4/5" />
            <span className="bone h-4 w-3/5" />
          </span>
          <span className="flex flex-col gap-3.25 md:w-[264px]">
            <span className="bone h-4 w-full" />
            <span className="bone h-8 w-full" />
            <span className="bone h-12 w-full" />
          </span>
        </div>
      ))}
    </>
  );
}

/** Le titre compte ce qui tient dans le budget, et le dit quand la suite de la liste le dépasse. */
function Intro({ data, search }: { data: Recommendation; search: Search }) {
  const inside = data.results.filter((r) => r.criteria.budget.fits).length;
  const budget = money(search.budget, search.currency);
  return (
    <div className="flex flex-col gap-2 pb-1">
      <Title>{inside ? t(`${countWord(inside)} pour tes ${budget}`, `${countWord(inside)} for your ${budget}`) : t(`${countWord(data.results.length)} en ${data.month}`, `${countWord(data.results.length)} in ${data.month}`)}</Title>
      <p className="m-0 text-soft">
        {t(`Le total compte le vol aller-retour et ${search.days} jours sur place.`, `The total covers the return flight and ${search.days} days on the ground.`)}
        {data.results.some((r) => r.criteria.budget.fits === false) && t(" Les dernières dépassent ton budget.", " The last ones are over your budget.")}
      </p>
      <p aria-hidden="true" className="m-0 flex flex-wrap gap-x-5.25 gap-y-1 text-[14px]">
        {(
          [
            ["bg-ink", t("Vol", "Flight")],
            ["bg-stay", t("Sur place", "On the ground")],
            ["border border-slate bg-rule", t("Ce qu'il te reste", "What you have left")],
          ] as const
        ).map(([color, text]) => (
          <span key={color} className="inline-flex items-center gap-2">
            <span className={`size-3 rounded-[4px] ${color}`} />
            {text}
          </span>
        ))}
      </p>
    </div>
  );
}

function Card(props: { r: Result; rank: number; qs: string; search: Search; month: string; from: string; compared: boolean; compareFull: boolean; onCompare: () => void }) {
  const { r, rank, qs, search, month, from, compared, compareFull, onCompare } = props;
  const { visa, weather, safety, budget: b } = r.criteria;
  const link = `/destination/${r.code}?${qs}`;
  // Le nom part avec le lien : la fiche affiche son titre avant même la réponse du serveur.
  const early = { name: r.name, line: `${r.city}, ${num(r.km)} km ${de(from)}, ${t("en", "in")} ${month}` };
  return (
    <li className="rise panel flex gap-4 rounded-[20px] bg-card p-4 max-md:flex-col md:gap-5.25 md:p-5.25">
      <div className="flex min-w-0 flex-1 flex-col gap-4">
        <div className="flex items-center gap-4">
          <RankedFlag code={r.code} rank={rank} />
          <div className="min-w-0">
            <h2 className="m-0 font-display text-[20px] leading-tight font-semibold tracking-[-0.02em] md:text-[24px]">
              <MorphLink to={link} state={early} grow="li" into=".fiche" className="no-underline">
                {r.name}
              </MorphLink>
            </h2>
            <p className="m-0 text-[14px] text-soft">
              {r.city}, {num(r.km)} km
            </p>
          </div>
        </div>
        <dl className="m-0 grid grid-cols-3 gap-3.25 text-[14px] leading-snug">
          <Item label="Visa" value={visa.label} />
          <Item label={t(`En ${month}`, `In ${month}`)} value={weather.label} />
          <Item label={t("Sécurité", "Safety")} value={safety.level ? t(`Niveau ${safety.level} sur 4`, `Level ${safety.level} of 4`) : t("Pas d'avis", "No advisory")} />
        </dl>
        <div className="flex max-w-[68ch] flex-col gap-1 leading-normal">
          {r.why && <p className="m-0">{r.why}</p>}
          {r.note && (
            <p className="m-0 text-soft">
              {t("À savoir : ", "Good to know: ")}
              {afterColon(r.note)}
            </p>
          )}
        </div>
      </div>
      <div className="flex flex-none flex-col justify-between gap-4 border-rule max-md:border-t max-md:pt-4 md:w-[288px] md:border-l md:pl-5.25">
        <PriceBox flight={b.flight} label={flightLabel(b)} onsite={b.onsite} days={search.days} total={b.total} left={leftText(b, search.budget, search.currency)} budget={search.budget} currency={search.currency} />
        <div className="flex gap-2">
          <MorphLink to={link} state={early} grow="li" into=".fiche" className="btn btn-main flex-1 px-2">
            {t("Voir la fiche", "See details")}
          </MorphLink>
          <CompareButton name={r.name} on={compared} full={compareFull} onToggle={onCompare} className="flex-1 px-2" />
        </div>
      </div>
    </li>
  );
}

function Item({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-soft">{label}</dt>
      <dd className="m-0 font-semibold">{value}</dd>
    </div>
  );
}

/** Rien ne tient dans le budget : on le dit, avec ce qu'il manque et un budget qui marche. */
function TooShort({ data, way, search, qs }: { data: Recommendation; way: { cheapest: number; budget: number; count: number }; search: Search; qs: string }) {
  const enough = money(way.budget, search.currency);
  return (
    <>
      <div className="flex flex-col gap-4 pb-4">
        <Title>{t(`${money(search.budget, search.currency)} ne suffisent pas pour ce voyage`, `${money(search.budget, search.currency)} is not enough for this trip`)}</Title>
        <p className="m-0 leading-normal">
          {t(`Le voyage le moins cher, vol et ${search.days} jours compris, revient à environ ${money(way.cheapest, search.currency)}.`, `The cheapest trip, with the flight and ${search.days} days, comes to about ${money(way.cheapest, search.currency)}.`)}{" "}
          {way.count > 1 ? t(`Avec ${enough}, ${way.count} destinations deviennent possibles.`, `With ${enough}, ${way.count} destinations become possible.`) : t(`Avec ${enough}, il devient possible.`, `With ${enough}, it becomes possible.`)}
        </p>
        <div className="flex flex-wrap gap-3.25 max-md:flex-col">
          <Link to={`/resultats?${toParams({ ...search, budget: way.budget })}`} className="btn btn-main">
            {t(`Essayer avec ${enough}`, `Try with ${enough}`)}
          </Link>
          <Link to="/" className="btn btn-line">
            {t("Changer la durée ou le départ", "Change the length or the departure")}
          </Link>
        </div>
      </div>
      <h2 className="m-0 font-display text-[20px] font-semibold tracking-[-0.02em]">{t("Les moins chères", "The cheapest")}</h2>
      <ol className="m-0 flex list-none flex-col gap-3.25 p-0">
        {data.results.slice(0, 3).map((r) => {
          const b = r.criteria.budget;
          return (
            <li key={r.code} className="rise panel flex items-center gap-4 rounded-[20px] bg-card p-4 max-md:flex-wrap md:p-5.25">
              <img src={flagUrl(r.code)} alt="" width={64} height={48} className="block h-12 w-16 flex-none rounded-lg border border-line bg-white object-cover" />
              <div className="min-w-0 flex-1 text-[14px] leading-snug text-soft">
                <Link to={`/destination/${r.code}?${qs}`} className="font-display text-[20px] font-semibold tracking-[-0.02em] no-underline">
                  {r.name}
                </Link>
                <p className="m-0">
                  {r.city}, {num(r.km)} km, {afterColon(r.criteria.visa.label)}
                </p>
                <p className="m-0">
                  {flightLabel(b)} {num(b.flight)}
                  {b.onsite != null && t(`, sur place ${num(b.onsite)}`, `, on the ground ${num(b.onsite)}`)}
                </p>
              </div>
              {b.total != null && (
                <p className="m-0 flex flex-col items-end tabular-nums max-md:w-full max-md:flex-row max-md:flex-wrap max-md:items-baseline max-md:justify-between max-md:gap-x-3.25 max-md:border-t max-md:border-rule max-md:pt-3.25">
                  <span className="text-[24px] leading-tight font-bold tracking-[-0.01em]">{money(b.total, search.currency)}</span>
                  <span className="text-[14px] font-semibold text-over">{leftText(b, search.budget, search.currency)}</span>
                </p>
              )}
            </li>
          );
        })}
      </ol>
      <Notes data={data} />
    </>
  );
}

function Notes({ data }: { data: Recommendation }) {
  const f = data.flights;
  const how = {
    gemini: t("Gemini rédige les phrases des cartes ; chaque chiffre et chaque comparaison est vérifié avec les données.", "Gemini writes the sentences on the cards; every figure and comparison is checked against the data."),
    mixte: t("Gemini rédige une partie des phrases des cartes ; celles qui échouent à la vérification sont remplacées par une phrase écrite sans IA.", "Gemini writes some of the sentences on the cards; those that fail the check are replaced with one written without AI."),
    modele: t("Les phrases des cartes sont construites directement à partir des données, sans IA.", "The sentences on the cards are built directly from the data, without AI."),
  }[data.explanations];
  return (
    <p className="m-0 text-[14px] leading-normal text-soft">
      {f.collected_on && f.outbound && t(`Un prix relevé vient de Google Flights, le ${longDate(f.collected_on)}, pour un départ le ${longDate(f.outbound)}.`, `A recorded price comes from Google Flights on ${longDate(f.collected_on)}, for a departure on ${longDate(f.outbound)}.`)}{" "}
      {f.error != null && t(`Un prix estimé est calculé selon la distance et se trompe de ${Math.round(f.error * 100)} % en moyenne.`, `An estimated price is based on distance and is off by ${Math.round(f.error * 100)}% on average.`)}{" "}
      {t("Le prix du visa n'est pas compté. Cherche le prix du jour sur la fiche.", "The visa fee is not included. Search today's price on the details page.")} {!data.within_budget ? "" : how} {t("Taux de change du", "Exchange rates of")} {longDate(data.rates.date)}
      {data.rates.live ? "" : t(" (taux de secours)", " (fallback rates)")}. <Link to="/sources">{t("Sources et méthode", "Sources and method")}</Link>
    </p>
  );
}

function Empty() {
  return (
    <div className="flex flex-col gap-2 rounded-[20px] bg-card p-5.25 text-[16px] leading-normal">
      <p className="m-0">{t("Aucune destination ne réunit à la fois un visa accessible, un niveau de sécurité inférieur à 4 et tes envies.", "No destination combines an accessible visa, a safety level below 4 and what you like.")}</p>
      <p className="m-0">
        {t("Essaie sans « La mer », ou coche « Montrer aussi les pays avec visa d'ambassade ».", 'Try without "The sea", or tick "Also show countries that need an embassy visa".')} <Link to="/">{t("Modifier la recherche", "Edit the search")}</Link>
      </p>
    </div>
  );
}
