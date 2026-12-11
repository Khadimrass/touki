import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Link } from "react-router-dom";
import { SearchChips } from "../components/Chips";
import { Icon } from "../components/Icon";
import { Failure, Header, Loading } from "../components/Layout";
import { CRITERIA, Ring } from "../components/Ring";
import { Rose } from "../components/Rose";
import { api, type Recommendation, type Result } from "../lib/api";
import { de, longDate, money, num } from "../lib/search";
import { loadCompare, saveCompare } from "../lib/storage";
import { countWord, useSearch } from "../lib/useSearch";

export function Results() {
  const { search, qs } = useSearch();
  const options = useQuery({ queryKey: ["options"], queryFn: api.options, staleTime: Infinity });
  const rec = useQuery({ queryKey: ["recommend", qs], queryFn: () => api.recommend(search) });
  const [compare, setCompare] = useState<string[]>(loadCompare);
  const [showRose, setShowRose] = useState(false);

  function toggleCompare(code: string) {
    setCompare((prev) => {
      const next = prev.includes(code) ? prev.filter((c) => c !== code) : prev.length < 3 ? [...prev, code] : prev;
      saveCompare(next);
      return next;
    });
  }

  const month = options.data?.months[search.month - 1] ?? "";
  const data = rec.data;

  return (
    <>
      <Header>
        <SearchChips s={search} options={options.data} />
      </Header>
      <div id="contenu" className="mx-auto flex w-full max-w-[1344px] flex-1 flex-wrap gap-8 px-4 pt-8 pb-14 md:px-12 md:pt-10">
        <section aria-labelledby="res-title" className="flex min-w-0 flex-[999_1_640px] flex-col gap-4">
          {rec.isPending && <Loading text="Je compare tous les pays pour ton passeport…" />}
          {rec.isError && <Failure error={rec.error} action={<Link to="/">Modifier la recherche</Link>} />}
          {data && (
            <>
              <div className="flex flex-wrap items-baseline gap-3">
                <h1 id="res-title" className="m-0 font-display text-[28px] leading-[1.1] font-extrabold tracking-[-0.02em] md:text-[40px]">
                  {data.results.length ? `${countWord(data.results.length)} qui te ${data.results.length > 1 ? "vont" : "va"} en ${data.month}` : `Rien ne passe tous les filtres en ${data.month}`}
                </h1>
                {data.results.length > 0 && <span className="text-[15px] text-soft">classés selon tes quatre critères</span>}
              </div>
              {data.results.length === 0 ? (
                <Empty />
              ) : (
                <>
                  <Legend month={month} />
                  <ol className="m-0 flex list-none flex-col gap-3.5 p-0">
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
          <aside aria-labelledby="rose-title" className="flex flex-[1_1_420px] flex-col gap-3.5 self-start rounded-3xl bg-ink p-5 text-white md:p-[26px]">
            <div className="flex items-center gap-3">
              <Icon name="globe" size={22} stroke="#F4A300" width={2} />
              <h2 id="rose-title" className="m-0 font-display text-[22px] font-bold">
                Rose des distances
              </h2>
              <button type="button" aria-expanded={showRose} onClick={() => setShowRose((v) => !v)} className="ml-auto min-h-11 cursor-pointer border-0 bg-transparent font-bold text-saffron md:hidden">
                {showRose ? "Masquer" : "Afficher"}
              </button>
            </div>
            <div className={`${showRose ? "flex" : "hidden"} flex-col gap-3.5 md:flex`}>
              <p className="m-0 text-[15px] leading-normal text-night-text">
                Chaque destination est placée dans sa direction depuis {data.origin.city}, à sa distance à vol d'oiseau.
              </p>
              <Rose from={data.origin.city} results={data.results} />
              <p className="m-0 text-[13px] text-night-soft">Les prix des vols se cherchent ensuite, destination par destination, pour ne pas épuiser le quota gratuit.</p>
            </div>
          </aside>
        )}
      </div>
      {compare.length > 0 && (
        <div className="sticky bottom-4 z-10 mx-auto mb-4 flex w-[min(560px,calc(100%-2rem))] items-center gap-3 rounded-2xl bg-ink px-4 py-3 text-white shadow-lg">
          <span className="text-[15px]">
            {compare.length} sur 3 à comparer
          </span>
          <button type="button" onClick={() => (saveCompare([]), setCompare([]))} className="min-h-11 cursor-pointer border-0 bg-transparent text-[15px] text-night-text underline">
            Vider
          </button>
          <Link to={`/comparer?codes=${compare.join(",")}&${qs}`} className="ml-auto inline-flex min-h-11 items-center gap-2 rounded-xl bg-saffron px-4 font-bold text-ink no-underline hover:text-ink">
            Comparer
            <Icon name="arrow" width={2.4} />
          </Link>
        </div>
      )}
    </>
  );
}

function Legend({ month }: { month: string }) {
  return (
    <ul aria-label="Légende des anneaux" className="m-0 flex list-none flex-wrap gap-4 p-0 text-[14px] text-soft">
      {CRITERIA.map((c) => (
        <li key={c.key} className="flex items-center gap-1.5">
          <span className="h-1.5 w-3.5 rounded-[3px]" style={{ background: c.color }} />
          {c.key === "weather" ? `Météo ${de(month)}` : c.label}
        </li>
      ))}
      <li>Un quart plein : critère au mieux. Pâle : moyen.</li>
    </ul>
  );
}

function Card(props: { r: Result; rank: number; qs: string; month: string; from: string; currency: string; days: number; compared: boolean; compareFull: boolean; onCompare: () => void }) {
  const { r, rank, qs, month, from, currency, days, compared, compareFull, onCompare } = props;
  const b = r.criteria.budget;
  const link = `/destination/${r.code}?${qs}`;
  return (
    <li className="rise grid grid-cols-[56px_minmax(0,1fr)] items-start gap-3.5 rounded-[20px] bg-card p-4 md:grid-cols-[84px_minmax(0,1fr)] md:gap-5 md:px-[22px] md:py-5">
      <span className="md:hidden">
        <Ring r={r} rank={rank} size={56} />
      </span>
      <span className="hidden md:block">
        <Ring r={r} rank={rank} />
      </span>
      <div className="flex min-w-0 flex-col gap-3">
        <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
          <Link to={link} className="font-display text-[21px] font-extrabold no-underline md:text-[26px]">
            {r.name}
          </Link>
          <span className="text-[15px] text-soft md:text-[16px]">
            {r.city}, {num(r.km)} km {de(from)}
          </span>
        </div>
        <p className="m-0 text-[14px] text-soft md:hidden">
          {r.criteria.visa.label}
          {r.criteria.weather.tmax != null ? `, ${r.criteria.weather.label}` : ""}
          {b.onsite != null ? `, ${money(b.onsite, currency)} sur place` : ""}
        </p>
        <dl className="m-0 hidden grid-cols-2 gap-x-5 gap-y-2.5 text-[15px] md:grid">
          <Item label="Visa" value={r.criteria.visa.label} />
          <Item label={`Sur place, ${days} jours`} value={b.onsite != null ? `${money(b.onsite, currency)}` : b.label} mono={b.onsite != null} />
          <Item label={`Météo ${de(month)}`} value={r.criteria.weather.label} />
          <Item label="Sécurité" value={r.criteria.safety.label} />
        </dl>
        {r.why && <p className="m-0 hidden max-w-[68ch] text-[15.5px] leading-normal md:block">{r.why}</p>}
        <div className="flex flex-wrap items-center gap-x-4">
          <Link to={link} className="inline-flex min-h-11 items-center gap-1.5 font-semibold">
            Voir la fiche
            <Icon name="next" />
          </Link>
          <label className={`inline-flex min-h-11 items-center gap-2 text-[15px] font-semibold ${!compared && compareFull ? "opacity-50" : "cursor-pointer"}`}>
            <input type="checkbox" checked={compared} disabled={!compared && compareFull} onChange={onCompare} className="size-[18px] accent-ink" />
            Comparer
          </label>
        </div>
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
    gemini: "Les phrases d'explication sont rédigées par Gemini, puis vérifiées : chaque chiffre doit venir des données ci-dessus.",
    mixte: "Les phrases d'explication viennent de Gemini quand elles passent la vérification des chiffres, sinon d'un modèle de phrase.",
    modele: "Les phrases d'explication sont construites directement à partir des chiffres, sans IA.",
  }[data.explanations];
  return (
    <p className="m-0 text-[13px] leading-normal text-soft">
      {how} Taux de change du {longDate(data.rates.date)}
      {data.rates.live ? " (Banque centrale européenne)" : " (taux de secours enregistrés)"}. <Link to="/sources">Sources et méthode</Link>
    </p>
  );
}

function Empty() {
  return (
    <div className="flex flex-col gap-2 rounded-[20px] bg-card p-6 text-[16px] leading-normal">
      <p className="m-0">Aucune destination ne réunit à la fois un visa accessible, un niveau de sécurité inférieur à 4 et tes envies.</p>
      <p className="m-0">
        Essaie sans « La mer », ou coche « Montrer aussi les pays avec visa d'ambassade ». <Link to="/">Modifier la recherche</Link>
      </p>
    </div>
  );
}
