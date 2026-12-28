import { useQueries } from "@tanstack/react-query";
import { Link, useSearchParams } from "react-router-dom";
import { Icon } from "../components/Icon";
import { Failure, Header, Loading } from "../components/Layout";
import { api, type Destination } from "../lib/api";
import { de, decimal, money, num } from "../lib/search";
import { useOptions } from "../lib/useOptions";
import { useSearch } from "../lib/useSearch";
import { langue, t } from "../lib/langue";

export default function Compare() {
  const [params] = useSearchParams();
  const { search, qs } = useSearch();
  const codes = (params.get("codes") || "")
    .split(",")
    .map((c) => c.trim().toUpperCase())
    .filter((c) => c.length === 2)
    .slice(0, 3);
  const { options } = useOptions();
  const qs2 = useQueries({ queries: codes.map((code) => ({ queryKey: ["destination", code, qs, langue()], queryFn: () => api.destination(code, search) })) });
  const ready = qs2.filter((q) => q.data).map((q) => q.data as Destination);
  const failed = qs2.find((q) => q.isError);
  const passport = options.passports.find((p) => p.code === search.passport)?.name;
  const origin = ready[0]?.origin.city ?? options.origins.find((o) => o.code === search.origin)?.city;
  const month = options.months[search.month - 1] ?? "";

  const rows: [string, (d: Destination) => string, boolean?][] = [
    ["Visa", (d) => d.criteria.visa.label],
    [t("Sécurité", "Safety"), (d) => (d.criteria.safety.level ? t(`Niveau ${d.criteria.safety.level} sur 4`, `Level ${d.criteria.safety.level} of 4`) : t("Pas d'avis", "No advisory"))],
    [t(`Maximale ${de(month)}`, `High in ${month}`), (d) => (d.criteria.weather.tmax != null ? `${Math.round(d.criteria.weather.tmax)} °C` : t("Inconnue", "Unknown"))],
    [t(`Pluie ${de(month)}`, `Rain in ${month}`), (d) => (d.criteria.weather.wet_days != null ? `${num(d.criteria.weather.precip ?? 0)} mm, ${t(`${decimal(d.criteria.weather.wet_days)} jours`, `${d.criteria.weather.wet_days} days`)}` : t("Inconnue", "Unknown"))],
    [origin ? `Distance ${de(origin)}` : "Distance", (d) => `${num(d.km)} km`, true],
    [t(`Sur place, ${search.days} jours`, `On the ground, ${search.days} days`), (d) => (d.criteria.budget.onsite != null ? money(d.criteria.budget.onsite, search.currency) : t("Inconnu", "Unknown")), true],
  ];

  return (
    <>
      <Header nav>
        <Link to={`/resultats?${qs}`} className="inline-flex min-h-11 items-center gap-2 font-semibold no-underline md:ml-auto">
          <Icon name="back" width={2} />
          {t("Les destinations", "Destinations")}
        </Link>
      </Header>
      <main id="contenu" className="mx-auto flex w-full max-w-[1180px] flex-1 flex-col gap-5.25 px-5.25 pt-8.5 pb-13.75 md:px-13.75 md:pt-13.75">
        <div className="flex flex-col gap-3.25">
          <h1 className="masked m-0 font-display text-[36px] font-semibold tracking-[-0.03em] md:text-[48px]">{t("Côte à côte", "Side by side")}</h1>
          <p className="m-0 text-[17px] text-soft">
            {codes.length ? [passport && t(`Passeport : ${passport}.`, `Passport: ${passport}.`), t(`Départ ${origin ? `${de(origin)} ` : ""}en ${month}, pour ${search.days} jours.`, `Leaving ${origin ? `from ${origin} ` : ""}in ${month}, for ${search.days} days.`)].filter(Boolean).join(" ") : t("Coche « Comparer » sur deux ou trois destinations dans les résultats.", 'Tick "Compare" on two or three destinations in the results.')}
          </p>
        </div>
        {codes.length === 0 && (
          <p className="m-0">
            <Link to={`/resultats?${qs}`}>{t("Voir les destinations", "See destinations")}</Link>
          </p>
        )}
        {codes.length > 0 && ready.length < codes.length && !failed && <Loading text={t("Je rassemble les fiches…", "Gathering the details…")} />}
        {failed && <Failure error={failed.error} />}
        {ready.length > 0 && ready.length === codes.length && (
          <div className="panel overflow-x-auto rounded-[22px] bg-card">
            <table className="w-full min-w-[640px] border-separate border-spacing-0">
              <thead>
                <tr>
                  <th scope="col" className="w-[22%] border-b-2 border-ink px-5.25 py-3.25 text-left text-[15px] font-semibold text-soft">
                    {t("Critère", "Criterion")}
                  </th>
                  {ready.map((d) => (
                    <th key={d.code} scope="col" className="border-b-2 border-ink px-5.25 py-3.25 text-left font-display text-[22px] font-semibold md:text-[26px]">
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
          {t("Sources : Passport Index dataset (visas), Département d'État des États-Unis (sécurité), Open-Meteo (météo 2022 à 2024), Banque mondiale (niveau des prix).", "Sources: Passport Index dataset (visas), US Department of State (safety), Open-Meteo (weather 2022 to 2024), World Bank (price levels).")}{" "}
          <Link to="/sources">{t("Méthode", "Method")}</Link>
        </p>
      </main>
    </>
  );
}
