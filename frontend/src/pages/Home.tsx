import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Icon } from "../components/Icon";
import { Header } from "../components/Layout";
import { PassportPicker } from "../components/PassportPicker";
import { api } from "../lib/api";
import { type Search, toParams } from "../lib/search";
import { loadSearch, saveSearch } from "../lib/storage";

const DAYS = [3, 5, 7, 10, 14, 21, 30];

const CRITERIA_CARDS = [
  { icon: "passport", title: "Visa", text: "Sans visa, e-visa ou visa à l'arrivée pour ton passeport. Les pays où il faut passer par l'ambassade sont écartés, sauf si tu le demandes." },
  { icon: "wallet", title: "Budget", text: "Coût de la vie sur place (niveau des prix de la Banque mondiale) comparé à ton budget, et distance du vol." },
  { icon: "sun", title: "Météo du mois", text: "Maximales et jours de pluie du mois choisi, en moyenne sur 2022 à 2024 (archives Open-Meteo)." },
  { icon: "shield", title: "Sécurité", text: "Niveau des conseils aux voyageurs du Département d'État américain, de 1 (normal) à 4 (ne pas partir : écarté)." },
] as const;

export function Home() {
  const navigate = useNavigate();
  const options = useQuery({ queryKey: ["options"], queryFn: api.options, staleTime: Infinity });
  const [s, setS] = useState<Search>(loadSearch);
  const [budgetText, setBudgetText] = useState(String(s.budget));
  const set = <K extends keyof Search>(k: K, v: Search[K]) => setS((prev) => ({ ...prev, [k]: v }));

  const o = options.data;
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
        {o && <PassportPicker value={s.passport} passports={o.passports} onChange={(v) => set("passport", v)} />}
      </Header>
      <main id="contenu" className="mx-auto flex w-full max-w-[1180px] flex-1 flex-col gap-10 px-5 pt-10 pb-14 md:px-12 md:pt-16">
        <section aria-labelledby="hero-title" className="flex flex-col gap-7">
          <p className="m-0 font-mono text-[15px] text-soft">Où partir quand on n'a pas le passeport le plus puissant du monde</p>
          <h1 id="hero-title" className="m-0 max-w-[900px] font-display text-[44px] leading-[1.02] font-extrabold tracking-[-0.03em] md:text-[64px]">
            Dis-moi quand tu pars, je te dis où aller.
          </h1>

          <form onSubmit={submit} className="flex flex-col gap-7">
            <div className="flex max-w-[1060px] flex-wrap items-center gap-x-3.5 gap-y-3 text-[24px] leading-[1.3] font-medium md:text-[30px]">
              <span>Je pars de</span>
              <select aria-label="Ville de départ" className="pick text-[22px] md:text-[28px]" value={s.origin} disabled={!o} onChange={(e) => {
                const origin = o?.origins.find((x) => x.code === e.target.value);
                setS((prev) => ({ ...prev, origin: e.target.value, residence: origin?.country_code ?? prev.residence }));
              }}>
                {o ? (
                  o.origins.map((x) => (
                    <option key={x.code} value={x.code}>
                      {x.city} ({x.country})
                    </option>
                  ))
                ) : (
                  <option value={s.origin}>{s.origin}</option>
                )}
              </select>
              <span>en</span>
              <select aria-label="Mois" className="pick month text-[22px] md:text-[28px]" value={s.month} onChange={(e) => set("month", Number(e.target.value))}>
                {(o?.months ?? []).map((m, i) => (
                  <option key={m} value={i + 1}>
                    {m}
                  </option>
                ))}
                {!o && <option value={s.month}>…</option>}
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
                  {(o?.currencies ?? [s.currency]).map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </span>
              <span>en tout.</span>
            </div>
            {!budgetOk && <p className="m-0 font-semibold text-[#8A1C1C]">Indique ton budget total, en chiffres.</p>}

            <fieldset className="m-0 flex flex-wrap items-center gap-2.5 border-0 p-0">
              <legend className="float-left mr-2 text-[18px] font-semibold text-soft">J'aime :</legend>
              {(o?.interests ?? []).map((it) => {
                const on = s.interests.includes(it.code);
                return (
                  <label
                    key={it.code}
                    className={`inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full px-4 text-[16px] font-semibold focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-saffron ${on ? "bg-ink text-white" : "border-[1.5px] border-[#C7D2E5] bg-card"}`}
                  >
                    <input type="checkbox" checked={on} onChange={() => toggle(it.code)} className="size-[18px] accent-saffron" />
                    {it.label}
                  </label>
                );
              })}
            </fieldset>

            <div className="flex flex-wrap gap-x-6 gap-y-2 text-[16px]">
              <fieldset className="m-0 flex flex-wrap items-center gap-3 border-0 p-0">
                <legend className="float-left mr-1 font-semibold text-soft">Je voyage</legend>
                {(
                  [
                    ["petit_budget", "petit budget"],
                    ["confort", "confortablement"],
                  ] as const
                ).map(([v, label]) => (
                  <label key={v} className="inline-flex min-h-11 cursor-pointer items-center gap-2 font-semibold">
                    <input type="radio" name="style" checked={s.style === v} onChange={() => set("style", v)} className="size-[18px] accent-ink" />
                    {label}
                  </label>
                ))}
              </fieldset>
              <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 font-semibold">
                <input type="checkbox" checked={s.include_embassy_visa} onChange={(e) => set("include_embassy_visa", e.target.checked)} className="size-[18px] accent-ink" />
                Montrer aussi les pays avec visa d'ambassade
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-[18px]">
              <button type="submit" disabled={!o || !budgetOk} className="inline-flex min-h-14 cursor-pointer items-center gap-2.5 rounded-2xl border-0 bg-ink px-[26px] text-[19px] font-bold text-white disabled:cursor-not-allowed disabled:opacity-60">
                Trouver où partir
                <Icon name="arrow" size={20} stroke="#F4A300" width={2.4} />
              </button>
              <span className="text-[15px] text-soft">
                {o ? `${o.origins.length} pays comparés pour ton passeport, sans inscription.` : options.isError ? "Le serveur ne répond pas. Réessaie dans un instant." : "Chargement des pays…"}
              </span>
            </div>
          </form>
        </section>

        <section aria-label="Les quatre critères" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {CRITERIA_CARDS.map((c) => (
            <div key={c.title} className="flex flex-col gap-2 rounded-[18px] bg-card p-5">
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
