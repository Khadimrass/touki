import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { SearchChips } from "../components/Chips";
import { CompareButton } from "../components/Buttons";
import { RankedFlag } from "../components/Flag";
import { Icon } from "../components/Icon";
import { Failure, Header, Loading } from "../components/Layout";
import { MorphLink } from "../components/MorphLink";
import { Rose } from "../components/Rose";
import { api, type Recommendation, type Result } from "../lib/api";
import { de, longDate, money, num } from "../lib/search";
import { loadCompare, saveCompare } from "../lib/storage";
import { useOptions } from "../lib/useOptions";
import { countWord, useSearch } from "../lib/useSearch";
import { langue, t } from "../lib/langue";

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

  return (
    <>
      <Header>
        <SearchChips s={search} options={options} />
      </Header>
      <div id="contenu" className="mx-auto flex w-full max-w-[1344px] flex-1 flex-wrap gap-8.5 px-5.25 pt-8.5 pb-13.75 md:px-13.75 md:pt-13.75">
        <section aria-labelledby="res-title" className="flex min-w-0 flex-[999_1_640px] flex-col gap-3.25">
          {rec.isPending && <Waiting />}
          {rec.isError && <Failure error={rec.error} action={<Link to="/">{t("Modifier la recherche", "Edit the search")}</Link>} />}
          {data && (
            <>
              <div className="flex flex-wrap items-baseline gap-3.25">
                <h1 id="res-title" className="m-0 font-display text-[28px] leading-[1.1] font-semibold tracking-[-0.02em] md:text-[40px]">
                  {data.results.length ? t(`${countWord(data.results.length)} qui te ${data.results.length > 1 ? "vont" : "va"} en ${data.month}`, `${countWord(data.results.length)} that ${data.results.length > 1 ? "suit" : "suits"} you in ${data.month}`) : t(`Rien ne passe tous les filtres en ${data.month}`, `Nothing passes every filter in ${data.month}`)}
                </h1>
                {data.results.length > 0 && <span className="text-[15px] text-soft">{t("classés selon tes quatre critères", "ranked on your four criteria")}</span>}
              </div>
              {data.results.length === 0 ? (
                <Empty />
              ) : (
                <>
                  <ol className="m-0 flex list-none flex-col gap-3.25 p-0">
                    {data.results.map((r, i) => (
                      <Card key={r.code} r={r} rank={i + 1} qs={qs} month={month} from={data.origin.city} currency={search.currency} days={search.days} compared={compare.includes(r.code)} compareFull={compare.length >= 3} onCompare={() => toggleCompare(r.code)} />
                    ))}
                  </ol>
                  <Notes data={data} />
                </>
              )}
            </>
          )}
        </section>

        {data && data.results.length > 0 && (
          <aside aria-labelledby="rose-title" className="flex flex-[1_1_420px] flex-col gap-3.25 self-start rounded-3xl bg-ink p-5.25 text-white md:p-5.25">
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
              <Rose from={data.origin.city} results={data.results} />
              <p className="m-0 text-[13px] text-night-soft">{t("Le classement compte déjà un vol, relevé ou estimé. Le prix du jour se cherche ensuite sur la fiche, une destination à la fois, pour ne pas épuiser le quota gratuit.", "The ranking already includes a flight, recorded or estimated. Today's price is searched on the destination page, one at a time, to save the free quota.")}</p>
            </div>
          </aside>
        )}
      </div>
      <div role="status" className="contents">
        {(compare.length > 0 || cleared) && (
          <div className="bar-in sticky bottom-4 z-10 mx-auto mb-3.25 flex w-[min(560px,calc(100%-2rem))] items-center gap-3.25 rounded-2xl bg-ink px-5.25 py-3.25 text-white shadow-lg">
            {compare.length > 0 ? (
              <>
                <span key={compare.length} className="pop flex size-7 flex-none items-center justify-center rounded-full bg-saffron font-bold text-ink">
                  {compare.length}
                </span>
                <span className="text-[15px]">{t("sur 3 à comparer", "of 3 to compare")}</span>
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

/** La forme de la page à venir, dès le clic : on voit que la recherche est partie. */
function Waiting() {
  return (
    <>
      <Loading text={t("Je compare tous les pays pour ton passeport…", "Comparing every country for your passport…")} />
      {[0, 1, 2].map((i) => (
        <div key={i} aria-hidden="true" className="panel grid grid-cols-[56px_minmax(0,1fr)] gap-3.25 rounded-[20px] bg-card p-5.25 md:grid-cols-[84px_minmax(0,1fr)] md:gap-5.25 md:p-5.25">
          <span className="bone block aspect-[4/3]" />
          <span className="flex flex-col gap-3.25">
            <span className="bone h-7 w-1/2" />
            <span className="bone h-4 w-4/5" />
            <span className="bone h-4 w-3/5" />
            <span className="mt-2 flex gap-3.25">
              <span className="bone h-12 w-32" />
              <span className="bone h-12 w-32" />
            </span>
          </span>
        </div>
      ))}
    </>
  );
}

function Card(props: { r: Result; rank: number; qs: string; month: string; from: string; currency: string; days: number; compared: boolean; compareFull: boolean; onCompare: () => void }) {
  const { r, rank, qs, month, from, currency, days, compared, compareFull, onCompare } = props;
  const b = r.criteria.budget;
  const link = `/destination/${r.code}?${qs}`;
  // Le nom part avec le lien : la fiche affiche son titre avant même la réponse du serveur.
  const early = { name: r.name, line: `${r.city}, ${num(r.km)} km ${de(from)}, ${t("en", "in")} ${month}` };
  return (
    <li className="rise panel grid grid-cols-[56px_minmax(0,1fr)] items-start gap-3.25 rounded-[20px] bg-card p-5.25 md:grid-cols-[84px_minmax(0,1fr)] md:gap-5.25 md:px-5.25 md:py-5.25">
      <RankedFlag code={r.code} rank={rank} />
      <div className="flex min-w-0 flex-col gap-3.25">
        <div className="flex flex-wrap items-baseline gap-x-3.25 gap-y-1.25">
          <MorphLink to={link} state={early} grow="li" into=".fiche" className="font-display text-[21px] font-semibold no-underline md:text-[26px]">
            {r.name}
          </MorphLink>
          <span className="text-[15px] text-soft md:text-[16px]">
            {r.city}, {num(r.km)} km {de(from)}
          </span>
        </div>
        <p className="m-0 text-[14px] text-soft md:hidden">
          {r.criteria.visa.label}
          {r.criteria.weather.tmax != null ? `, ${r.criteria.weather.label}` : ""}
          {b.onsite != null ? t(`, ${money(b.onsite, currency)} sur place`, `, ${money(b.onsite, currency)} on the ground`) : ""}
          {r.criteria.safety.level ? t(`, sécurité niveau ${r.criteria.safety.level} sur 4`, `, safety level ${r.criteria.safety.level} of 4`) : ""}
        </p>
        <dl className="m-0 hidden grid-cols-2 gap-x-3.25 gap-y-3.25 text-[15px] md:grid">
          <Item label="Visa" value={r.criteria.visa.label} />
          <Item label={t(`Sur place, ${days} jours`, `On the ground, ${days} days`)} value={b.onsite != null ? `${money(b.onsite, currency)}` : b.label} mono={b.onsite != null} />
          <Item label={t(`Météo ${de(month)}`, `Weather in ${month}`)} value={r.criteria.weather.label} />
          <Item label={t("Sécurité", "Safety")} value={r.criteria.safety.label} />
        </dl>
        {r.why && <p className="m-0 hidden max-w-[68ch] text-[15.5px] leading-normal md:block">{r.why}</p>}
      </div>
      {/* Sur téléphone, les deux boutons prennent toute la largeur : plus faciles à toucher */}
      <div className="col-span-2 flex gap-3.25 md:col-span-1 md:col-start-2">
        <MorphLink to={link} state={early} grow="li" into=".fiche" className="btn btn-main max-md:flex-1">
          {t("Voir la fiche", "See details")}
        </MorphLink>
        <CompareButton name={r.name} on={compared} full={compareFull} onToggle={onCompare} className="max-md:flex-1" />
      </div>
    </li>
  );
}

function Item({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) {
  return (
    <div>
      <dt className="text-[13px] text-soft">{label}</dt>
      <dd className={`m-0 font-semibold ${mono ? "font-mono font-medium" : ""}`}>{value}</dd>
    </div>
  );
}

function Notes({ data }: { data: Recommendation }) {
  const how = {
    gemini: t("Les phrases d'explication sont rédigées par Gemini, puis vérifiées : chaque chiffre doit venir des données ci-dessus.", "The explanations are written by Gemini, then checked: every figure must come from the data above."),
    mixte: t("Les phrases d'explication viennent de Gemini quand elles passent la vérification des chiffres, sinon d'un modèle de phrase.", "The explanations come from Gemini when they pass the figure check, otherwise from a sentence template."),
    modele: t("Les phrases d'explication sont construites directement à partir des chiffres, sans IA.", "The explanations are built directly from the figures, without AI."),
  }[data.explanations];
  return (
    <p className="m-0 text-[13px] leading-normal text-soft">
      {how} {t("Taux de change du", "Exchange rates of")} {longDate(data.rates.date)}
      {data.rates.live ? t(" (Banque centrale européenne)", " (European Central Bank)") : t(" (taux de secours enregistrés)", " (saved fallback rates)")}. <Link to="/sources">{t("Sources et méthode", "Sources and method")}</Link>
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
