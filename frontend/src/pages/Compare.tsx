import { useQueries } from "@tanstack/react-query";
import { Link, useSearchParams } from "react-router-dom";
import { Icon } from "../components/Icon";
import { Failure, Header, Loading } from "../components/Layout";
import { api, type Destination } from "../lib/api";
import { de, money, num } from "../lib/search";
import { useOptions } from "../lib/useOptions";
import { useSearch } from "../lib/useSearch";

export default function Compare() {
  const [params] = useSearchParams();
  const { search, qs } = useSearch();
  const codes = (params.get("codes") || "")
    .split(",")
    .map((c) => c.trim().toUpperCase())
    .filter((c) => c.length === 2)
    .slice(0, 3);
  const { options } = useOptions();
  const qs2 = useQueries({ queries: codes.map((code) => ({ queryKey: ["destination", code, qs], queryFn: () => api.destination(code, search) })) });
  const ready = qs2.filter((q) => q.data).map((q) => q.data as Destination);
  const failed = qs2.find((q) => q.isError);
  const passport = options.passports.find((p) => p.code === search.passport)?.name;
  const origin = ready[0]?.origin.city ?? options.origins.find((o) => o.code === search.origin)?.city;
  const month = options.months[search.month - 1] ?? "";

  const rows: [string, (d: Destination) => string, boolean?][] = [
    ["Visa", (d) => d.criteria.visa.label],
    ["Sécurité", (d) => (d.criteria.safety.level ? `Niveau ${d.criteria.safety.level} sur 4` : "Pas d'avis")],
    [`Maximale ${de(month)}`, (d) => (d.criteria.weather.tmax != null ? `${Math.round(d.criteria.weather.tmax)} °C` : "Inconnue")],
    [`Pluie ${de(month)}`, (d) => (d.criteria.weather.wet_days != null ? `${num(d.criteria.weather.precip ?? 0)} mm, ${String(d.criteria.weather.wet_days).replace(".", ",")} jours` : "Inconnue")],
    [origin ? `Distance ${de(origin)}` : "Distance", (d) => `${num(d.km)} km`, true],
    [`Sur place, ${search.days} jours`, (d) => (d.criteria.budget.onsite != null ? money(d.criteria.budget.onsite, search.currency) : "Inconnu"), true],
  ];

  return (
    <>
      <Header nav>
        <Link to={`/resultats?${qs}`} className="inline-flex min-h-11 items-center gap-2 font-semibold no-underline md:ml-auto">
          <Icon name="back" width={2} />
          Les destinations
        </Link>
      </Header>
      <main id="contenu" className="mx-auto flex w-full max-w-[1180px] flex-1 flex-col gap-5.25 px-5.25 pt-8.5 pb-13.75 md:px-13.75 md:pt-13.75">
        <div className="flex flex-col gap-3.25">
          <h1 className="masked m-0 font-display text-[36px] font-extrabold tracking-[-0.03em] md:text-[48px]">Côte à côte</h1>
          <p className="m-0 text-[17px] text-soft">
            {codes.length ? [passport && `Passeport : ${passport}.`, `Départ ${origin ? `${de(origin)} ` : ""}en ${month}, pour ${search.days} jours.`].filter(Boolean).join(" ") : "Coche « Comparer » sur deux ou trois destinations dans les résultats."}
          </p>
        </div>
        {codes.length === 0 && (
          <p className="m-0">
            <Link to={`/resultats?${qs}`}>Voir les destinations</Link>
          </p>
        )}
        {codes.length > 0 && ready.length < codes.length && !failed && <Loading text="Je rassemble les fiches…" />}
        {failed && <Failure error={failed.error} />}
        {ready.length > 0 && ready.length === codes.length && (
          <div className="panel overflow-x-auto rounded-[22px] bg-card">
            <table className="w-full min-w-[640px] border-separate border-spacing-0">
              <thead>
                <tr>
                  <th scope="col" className="w-[22%] border-b-2 border-ink px-5.25 py-3.25 text-left text-[15px] font-semibold text-soft">
                    Critère
                  </th>
                  {ready.map((d) => (
                    <th key={d.code} scope="col" className="border-b-2 border-ink px-5.25 py-3.25 text-left font-display text-[22px] font-extrabold md:text-[26px]">
                      <Link to={`/destination/${d.code}?${qs}`} className="no-underline">
                        {d.name}
                      </Link>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map(([label, get, mono]) => (
                  <tr key={label} className="[&:last-child>*]:border-0">
                    <th scope="row" className="border-b border-rule px-5.25 py-3.25 text-left text-[15px] font-semibold text-soft">
                      {label}
                    </th>
                    {ready.map((d) => (
                      <td key={d.code} className={`border-b border-rule px-5.25 py-3.25 text-[17px] font-semibold ${mono ? "font-mono font-medium" : ""}`}>
                        {get(d)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="m-0 text-[13px] text-soft">
          Sources : Passport Index dataset (visas), Département d'État des États-Unis (sécurité), Open-Meteo (météo 2022 à 2024), Banque mondiale (niveau des prix).{" "}
          <Link to="/sources">Méthode</Link>
        </p>
      </main>
    </>
  );
}
