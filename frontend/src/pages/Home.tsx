import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Pill, Segmented } from "../components/Buttons";
import { Icon } from "../components/Icon";
import { Header } from "../components/Layout";
import { PassportPicker } from "../components/PassportPicker";
import { type Search, toParams } from "../lib/search";
import { loadSearch, saveSearch } from "../lib/storage";
import { useOptions } from "../lib/useOptions";

const DAYS = [3, 5, 7, 10, 14, 21, 30];

const STYLES = [
  ["petit_budget", "petit budget"],
  ["confort", "confortablement"],
] as const;

const CRITERIA_CARDS = [
  { icon: "passport", title: "Visa", text: "Sans visa, e-visa ou visa à l'arrivée pour ton passeport. Les pays où il faut passer par l'ambassade sont écartés, sauf si tu le demandes." },
  { icon: "wallet", title: "Budget", text: "Coût de la vie sur place (niveau des prix de la Banque mondiale) comparé à ton budget, et distance du vol." },
  { icon: "sun", title: "Météo du mois", text: "Maximales et jours de pluie du mois choisi, en moyenne sur 2022 à 2024 (archives Open-Meteo)." },
  { icon: "shield", title: "Sécurité", text: "Niveau des conseils aux voyageurs du Département d'État américain, de 1 (normal) à 4 (ne pas partir : écarté)." },
] as const;

export function Home() {
  const navigate = useNavigate();
  const { options: o, loaded, failed } = useOptions();
  const [s, setS] = useState<Search>(loadSearch);
  const [budgetText, setBudgetText] = useState(String(s.budget));
  const set = <K extends keyof Search>(k: K, v: Search[K]) => setS((prev) => ({ ...prev, [k]: v }));

  const budget = Number(budgetText.replace(/\s/g, "").replace(",", "."));
  const budgetOk = Number.isFinite(budget) && budget > 0;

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
      <main id="contenu" className="mx-auto flex w-full max-w-[1180px] flex-1 flex-col gap-12 px-4 pt-12 pb-16 md:px-12 md:pt-16">
        <section aria-labelledby="hero-title" className="flex flex-col gap-8">
          <p className="m-0 font-mono text-[15px] text-soft">Où partir quand on n'a pas le passeport le plus puissant du monde</p>
          <h1 id="hero-title" className="masked m-0 max-w-[900px] font-display text-[44px] leading-[1.02] font-extrabold tracking-[-0.03em] md:text-[64px]">
            Dis-moi quand tu pars, je te dis où aller.
          </h1>

          <form onSubmit={submit} className="flex flex-col gap-8">
            <div className="flex max-w-[1060px] flex-wrap items-center gap-x-4 gap-y-3 text-[24px] leading-[1.3] font-medium md:text-[30px]">
              <span>Je pars de</span>
              <select aria-label="Ville de départ" className="pick text-[22px] md:text-[28px]" value={s.origin} onChange={(e) => {
                const origin = o.origins.find((x) => x.code === e.target.value);
                setS((prev) => ({ ...prev, origin: e.target.value, residence: origin?.country_code ?? prev.residence }));
              }}>
                {!o.origins.some((x) => x.code === s.origin) && <option value={s.origin}>{s.origin}</option>}
                {o.origins.map((x) => (
                  <option key={x.code} value={x.code}>
                    {x.city} ({x.country})
                  </option>
                ))}
              </select>
              <span>en</span>
              <select aria-label="Mois" className="pick month text-[22px] md:text-[28px]" value={s.month} onChange={(e) => set("month", Number(e.target.value))}>
                {o.months.map((m, i) => (
                  <option key={m} value={i + 1}>
                    {m}
                  </option>
                ))}
              </select>
              <span>pour</span>
              <select aria-label="Durée" className="pick text-[22px] md:text-[28px]" value={s.days} onChange={(e) => set("days", Number(e.target.value))}>
                {[...new Set([...DAYS, s.days])].sort((a, b) => a - b).map((d) => (
                  <option key={d} value={d}>
                    {d} jours
                  </option>
                ))}
              </select>
              <span>avec</span>
              <span className="inline-flex items-stretch gap-2">
                <input
                  aria-label="Budget total"
                  inputMode="decimal"
                  value={budgetText}
                  onChange={(e) => setBudgetText(e.target.value)}
                  aria-invalid={!budgetOk}
                  className="pick w-[150px] text-[22px] md:w-[170px] md:text-[28px]"
                />
                <select aria-label="Monnaie" className="pick text-[22px] md:text-[28px]" value={s.currency} onChange={(e) => set("currency", e.target.value)}>
                  {o.currencies.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </span>
              <span>en tout.</span>
            </div>
            {!budgetOk && <p className="m-0 font-semibold text-[#8A1C1C]">Indique ton budget total, en chiffres.</p>}

            <fieldset className="m-0 flex flex-wrap items-center gap-3 border-0 p-0">
              <legend className="float-left mr-2 text-[18px] font-semibold text-soft">J'aime :</legend>
              {o.interests.map((it) => (
                <Pill key={it.code} label={it.label} on={s.interests.includes(it.code)} onChange={() => toggle(it.code)} />
              ))}
            </fieldset>

            <div className="flex flex-wrap gap-x-6 gap-y-3 text-[16px]">
              <Segmented name="style" legend="Je voyage" value={s.style} options={STYLES} onChange={(v) => set("style", v)} />
              <Pill label="Montrer aussi les pays avec visa d'ambassade" on={s.include_embassy_visa} onChange={() => set("include_embassy_visa", !s.include_embassy_visa)} />
            </div>

            <div className="flex flex-wrap items-center gap-4">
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

        <section aria-label="Les quatre critères" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {CRITERIA_CARDS.map((c) => (
            <div key={c.title} className="flex flex-col gap-2 panel rounded-[18px] bg-card p-6">
              <Icon name={c.icon} size={28} stroke="#14213D" />
              <p className="m-0 font-display text-[20px] font-bold">{c.title}</p>
              <p className="m-0 text-[16px] leading-normal font-semibold text-soft">{c.text}</p>
            </div>
          ))}
        </section>
      </main>
    </>
  );
}
