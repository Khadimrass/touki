import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Pill, Segmented } from "../components/Buttons";
import { MiniFlag } from "../components/Flag";
import { Icon } from "../components/Icon";
import { Header } from "../components/Layout";
import { Menu } from "../components/Menu";
import { PassportPicker } from "../components/PassportPicker";
import { Rose } from "../components/Rose";
import { api } from "../lib/api";
import { num, type Search, toParams } from "../lib/search";
import { loadSearch, saveSearch } from "../lib/storage";
import { useOptions } from "../lib/useOptions";
import { countWord } from "../lib/useSearch";

const DAYS = [3, 5, 7, 10, 14, 21, 30];

const MONEY: Record<string, string> = { TRY: "livre turque", EUR: "euro", USD: "dollar américain", XOF: "franc CFA", MAD: "dirham marocain", GBP: "livre sterling", CHF: "franc suisse", MGA: "ariary malgache" };

const STYLES = [
  ["petit_budget", "petit budget"],
  ["confort", "confortablement"],
] as const;

const CRITERIA = [
  ["Visa", "Sans visa, e-visa ou visa à l'arrivée pour ton passeport. Les pays où il faut passer par l'ambassade sont écartés, sauf si tu le demandes."],
  ["Budget", "Coût de la vie sur place (niveau des prix de la Banque mondiale) comparé à ton budget, et distance du vol."],
  ["Météo du mois", "Maximales et jours de pluie du mois choisi, en moyenne sur 2022 à 2024 (archives Open-Meteo)."],
  ["Sécurité", "Niveau des conseils aux voyageurs du Département d'État américain, de 1 (normal) à 4 (ne pas partir : écarté)."],
] as const;

export function Home() {
  const navigate = useNavigate();
  const { options: o, loaded, failed } = useOptions();
  const [s, setS] = useState<Search>(loadSearch);
  const [budgetText, setBudgetText] = useState(num(s.budget));
  const set = <K extends keyof Search>(k: K, v: Search[K]) => setS((prev) => ({ ...prev, [k]: v }));

  const budget = Number(budgetText.replace(/\s/g, "").replace(",", "."));
  const budgetOk = Number.isFinite(budget) && budget > 0;

  const size = "text-[22px] md:text-[28px]";
  const days = [...new Set([...DAYS, s.days])].sort((a, b) => a - b);
  const cities = useMemo(() => o.origins.map((x) => ({ value: x.code, label: x.city, detail: x.country, keywords: x.code, icon: <MiniFlag code={x.country_code} /> })), [o.origins]);
  // Moins de choix d'abord : la ville actuelle, celle du passeport et deux grands départs. Les autres suivent.
  const home = o.origins.find((x) => x.country_code === s.passport)?.code;
  const shortcuts = useMemo(() => (cities.length < 10 ? [] : [...new Set([s.origin, home, "CDG", "CMN"])].filter((x): x is string => Boolean(x))), [cities.length, s.origin, home]);

  function leaveFrom(code: string) {
    const origin = o.origins.find((x) => x.code === code);
    setS((prev) => ({ ...prev, origin: code, residence: origin?.country_code ?? prev.residence }));
  }

  function toggle(code: string) {
    setS((prev) => {
      let next = prev.interests.includes(code) ? prev.interests.filter((i) => i !== code) : [...prev.interests, code];
      // La chaleur et la fraîcheur s'excluent.
      if (code === "chaleur") next = next.filter((i) => i !== "fraicheur");
      if (code === "fraicheur") next = next.filter((i) => i !== "chaleur");
      return { ...prev, interests: next };
    });
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!budgetOk) return;
    const final = { ...s, budget };
    saveSearch(final);
    navigate(`/resultats?${toParams(final)}`);
  }

  return (
    <>
      <Header nav>
        <PassportPicker value={s.passport} passports={o.passports} onChange={(v) => set("passport", v)} />
      </Header>
      <main id="contenu" className="mx-auto flex w-full max-w-[1344px] flex-1 flex-col gap-13.75 px-5.25 pt-13.75 pb-13.75 md:px-13.75 md:pt-13.75">
        <div className="grid gap-8.5 xl:grid-cols-[minmax(0,21fr)_minmax(0,13fr)] xl:gap-13.75">
        <section aria-labelledby="hero-title" className="flex min-w-0 flex-col gap-8.5">
          <p className="m-0 font-mono text-[15px] text-soft">Où partir quand on n'a pas le passeport le plus puissant du monde</p>
          <h1 id="hero-title" className="masked m-0 max-w-[900px] font-display text-[44px] leading-[1.02] font-semibold tracking-[-0.03em] md:text-[64px]">
            Dis-moi quand tu pars, je te dis où aller.
          </h1>

          <form onSubmit={submit} className="flex flex-col gap-8.5">
            <div className="flex max-w-[1060px] flex-wrap items-center gap-x-3.25 gap-y-3.25 text-[24px] leading-[1.3] font-medium md:text-[30px]">
              <span>Je pars de</span>
              <Menu label="Ville de départ" value={s.origin} choices={cities} shortcuts={shortcuts} onChange={leaveFrom} search="Chercher une ville ou un pays" className={size} />
              <span>en</span>
              <Menu label="Mois" value={s.month} choices={o.months.map((m, i) => ({ value: i + 1, label: m }))} columns={3} onChange={(v) => set("month", v)} className={size} />
              <span>pour</span>
              <Menu label="Durée" value={s.days} choices={days.map((d) => ({ value: d, label: `${d} jours` }))} onChange={(v) => set("days", v)} className={size} />
              <span>avec</span>
              <span className="inline-flex max-w-full items-stretch gap-2">
                <input
                  aria-label="Budget total"
                  inputMode="decimal"
                  value={budgetText}
                  onFocus={(e) => e.target.select()}
                  onBlur={() => budgetOk && setBudgetText(num(budget))}
                  onChange={(e) => setBudgetText(e.target.value)}
                  aria-invalid={!budgetOk}
                  className={`key w-[132px] cursor-text outline-none md:w-[164px] ${budgetOk ? "" : "is-wrong"} ${size}`}
                />
                <Menu label="Monnaie" value={s.currency} choices={o.currencies.map((c) => ({ value: c, label: c, detail: MONEY[c] }))} onChange={(v) => set("currency", v)} className={size} />
              </span>
              <span>en tout.</span>
            </div>
            {!budgetOk && <p className="m-0 font-semibold text-[#8A1C1C]">Indique ton budget total, en chiffres.</p>}

            <fieldset className="m-0 flex flex-wrap items-center gap-3.25 border-0 p-0">
              <legend className="float-left mr-2 text-[18px] font-semibold text-soft">J'aime :</legend>
              {o.interests.map((it) => (
                <Pill key={it.code} label={it.label} on={s.interests.includes(it.code)} onChange={() => toggle(it.code)} />
              ))}
            </fieldset>

            <div className="flex flex-wrap gap-x-5.25 gap-y-3.25 text-[16px]">
              <Segmented name="style" legend="Je voyage" value={s.style} options={STYLES} onChange={(v) => set("style", v)} />
              <Pill label="Montrer aussi les pays avec visa d'ambassade" on={s.include_embassy_visa} onChange={() => set("include_embassy_visa", !s.include_embassy_visa)} />
            </div>

            <div className="flex flex-wrap items-center gap-3.25">
              <button type="submit" disabled={failed || !budgetOk} className="btn btn-main btn-lg max-sm:w-full">
                Trouver où partir
                <Icon name="arrow" size={20} stroke="#F4A300" width={2.4} />
              </button>
              <span className="text-[15px] text-soft">
                {failed ? "Le serveur ne répond pas. Réessaie dans un instant." : `${loaded ? o.origins.length : "Tous les"} pays comparés pour ton passeport, sans inscription.`}
              </span>
            </div>
          </form>
        </section>

        <Preview search={{ ...s, budget: budgetOk ? budget : s.budget }} />
        </div>

        <section aria-label="Les quatre critères">
          <dl className="m-0 grid grid-cols-1 gap-x-8.5 gap-y-5.25 sm:grid-cols-2 lg:grid-cols-4">
            {CRITERIA.map(([title, text]) => (
              <div key={title} className="border-t border-ink/25 pt-3.25">
                <dt className="text-[18px] font-semibold">{title}</dt>
                <dd className="m-0 mt-2 text-[15px] leading-normal text-soft">{text}</dd>
              </div>
            ))}
          </dl>
        </section>
      </main>
    </>
  );
}

/** La phrase en cours d'écriture, posée sur la rose : elle bouge à chaque mot changé. */
function Preview({ search }: { search: Search }) {
  // On attend une petite pause avant de demander, pour ne pas suivre chaque frappe.
  const key = JSON.stringify(search);
  const [settled, setSettled] = useState(key);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(key), 300);
    return () => clearTimeout(timer);
  }, [key]);
  const { data, isError } = useQuery({ queryKey: ["preview", settled], queryFn: () => api.preview(JSON.parse(settled) as Search), placeholderData: keepPreviousData, retry: 1 });
  const places = data?.results ?? [];
  if (isError) return null; // la recherche complète dira ce qui ne va pas

  return (
    <aside aria-labelledby="apercu" className="flex flex-col gap-3.25 self-start rounded-3xl bg-ink p-5.25 text-white">
      <h2 id="apercu" aria-live="polite" className="m-0 font-display text-[22px] leading-tight font-semibold">
        {!data ? "Je regarde où ta phrase mène…" : places.length ? `${countWord(places.length)} depuis ${data.origin.city}, en ${data.month}` : "Rien ne passe tous les filtres"}
      </h2>
      {data && places.length > 0 ? (
        <>
          <div key={places.map((p) => p.code).join()} className="settle flex justify-center">
            <Rose from={data.origin.city} results={places} />
          </div>
          <ol className="m-0 flex list-none flex-col p-0">
            {places.map((p) => (
              <li key={p.code} className="flex min-h-8.5 items-center gap-2 border-t border-night-line text-[15px]">
                <MiniFlag code={p.code} />
                <span className="font-semibold">{p.name}</span>
                <span className="ml-auto text-right text-night-text">{p.visa}</span>
              </li>
            ))}
          </ol>
        </>
      ) : (
        <p className="m-0 min-h-[233px] text-[15px] text-night-text">{data ? "Essaie un autre mois, ou montre aussi les pays avec visa d'ambassade." : ""}</p>
      )}
    </aside>
  );
}
