import { useQueries } from "@tanstack/react-query";
import { Link, useSearchParams } from "react-router-dom";
import { flagUrl } from "../components/Flag";
import { Icon } from "../components/Icon";
import { Failure, Header, Loading } from "../components/Layout";
import { api, type Destination } from "../lib/api";
import { de, money, num } from "../lib/search";
import { conclude, onlyFirst } from "../lib/trip";
import { useOptions } from "../lib/useOptions";
import { useSearch } from "../lib/useSearch";
import { useTitle } from "../lib/useTitle";
import { langue, t } from "../lib/langue";

const COLUMNS = ["", "md:grid-cols-[130px_1fr] lg:grid-cols-[190px_1fr]", "md:grid-cols-[130px_1fr_1fr] lg:grid-cols-[190px_1fr_1fr]", "md:grid-cols-[130px_1fr_1fr_1fr] lg:grid-cols-[190px_1fr_1fr_1fr]"];

export default function Compare() {
  const [params] = useSearchParams();
  const { search, qs } = useSearch();
  const codes = (params.get("codes") || "")
    .split(",")
    .map((c) => c.trim().toUpperCase())
    .filter((c, i, all) => c.length === 2 && all.indexOf(c) === i)
    .slice(0, 3);
  const { options } = useOptions();
  const qs2 = useQueries({ queries: codes.map((code) => ({ queryKey: ["destination", code, qs, langue()], queryFn: () => api.destination(code, search) })) });
  const ready = qs2.filter((q) => q.data).map((q) => q.data as Destination);
  const done = ready.length > 0 && ready.length === codes.length;
  const failed = qs2.find((q) => q.isError);
  const passport = options.passports.find((p) => p.code === search.passport)?.name;
  const origin = ready[0]?.origin.city ?? options.origins.find((o) => o.code === search.origin)?.city;
  const month = options.months[search.month - 1] ?? "";
  const { title, lines } = done ? conclude(ready, search.currency) : { title: null, lines: [] };
  const cheapest = done ? onlyFirst(ready, (d) => d.criteria.budget.total) : null;
  useTitle(done ? ready.map((d) => d.name).join(", ") : t("Comparer", "Compare"));

  const unknown = t("Inconnu", "Unknown");
  const sameKind = new Set(ready.map((d) => d.criteria.budget.flight_kind)).size < 2;
  const kind = (d?: Destination) => (d?.criteria.budget.flight_kind === "releve" ? t("relevé", "recorded") : t("estimé", "estimated"));
  const rows: [string, (d: Destination) => string][] = [
    [sameKind ? t(`Vol, prix ${kind(ready[0])}`, `Flight, ${kind(ready[0])} price`) : t("Vol", "Flight"), (d) => num(d.criteria.budget.flight) + (sameKind ? "" : `, ${kind(d)}`)],
    [t("Sur place", "On the ground"), (d) => (d.criteria.budget.onsite != null ? num(d.criteria.budget.onsite) : unknown)],
    ["Visa", (d) => d.criteria.visa.label],
    [t(`Maximale ${de(month)}`, `High in ${month}`), (d) => (d.criteria.weather.tmax != null ? `${Math.round(d.criteria.weather.tmax)} °C` : unknown)],
    [t(`Pluie en ${month}`, `Rain in ${month}`), (d) => (d.criteria.weather.wet_days != null ? `${t(`${Math.round(d.criteria.weather.wet_days)} jours`, `${Math.round(d.criteria.weather.wet_days)} days`)}, ${num(d.criteria.weather.precip ?? 0)} mm` : unknown)],
    [t("Sécurité", "Safety"), (d) => (d.criteria.safety.level ? t(`Niveau ${d.criteria.safety.level} sur 4`, `Level ${d.criteria.safety.level} of 4`) : t("Pas d'avis", "No advisory"))],
    [origin ? `Distance ${de(origin)}` : "Distance", (d) => `${num(d.km)} km`],
  ];
  // Un pays par colonne sur ordinateur ; sur téléphone, un critère par bloc, avec les pays l'un sous l'autre.
  const line = `md:grid md:gap-5.25 ${COLUMNS[ready.length] ?? ""}`;

  return (
    <>
      <Header nav />
      <main id="contenu" className="mx-auto flex w-full max-w-[1180px] flex-1 flex-col gap-5.25 px-4 pt-5.25 pb-13.75 md:px-13.75 md:pt-8.5">
        <div className="flex flex-col gap-3.25">
          <Link to={`/resultats?${qs}`} className="inline-flex min-h-11 items-center gap-2 self-start font-semibold no-underline">
            <Icon name="back" width={2} />
            {t("Les destinations", "Destinations")}
          </Link>
          <h1 className="m-0 font-display text-[28px] leading-[1.15] font-semibold tracking-[-0.03em] md:text-[40px]">{title ?? t("Côte à côte", "Side by side")}</h1>
          {lines.length > 0 && (
            <p className="m-0 leading-normal">
              {lines.map((l) => (
                <span key={l} className="block">
                  {l}
                </span>
              ))}
            </p>
          )}
          <p className="m-0 text-[14px] text-soft">
            {codes.length
              ? [passport && t(`Passeport : ${passport}`, `Passport: ${passport}`), t(`départ ${origin ? `${de(origin)} ` : ""}en ${month}`, `leaving ${origin ? `from ${origin} ` : ""}in ${month}`), t(`${search.days} jours`, `${search.days} days`), money(search.budget, search.currency)].filter(Boolean).join(", ")
              : t("Coche « Comparer » sur deux ou trois destinations dans les résultats.", 'Tick "Compare" on two or three destinations in the results.')}
          </p>
        </div>
        {codes.length > 0 && !done && !failed && <Loading text={t("Je rassemble les fiches…", "Gathering the details…")} />}
        {failed && <Failure error={failed.error} />}
        {done && (
          <div role="table" aria-label={t("Comparaison des destinations", "Comparison of destinations")} className="panel rounded-[20px] bg-card px-4 py-2 md:px-5.25">
            <div role="row" className={`hidden items-center border-b border-ink py-4 ${line}`}>
              <span role="columnheader" className="text-[14px] text-soft">
                {t(`Pour ${search.days} jours`, `For ${search.days} days`)}
              </span>
              {ready.map((d) => (
                <span role="columnheader" key={d.code} className="flex items-center gap-3.25 font-display text-[20px] font-semibold tracking-[-0.02em]">
                  <img src={flagUrl(d.code)} alt="" width={37} height={28} className="block h-7 w-[37px] flex-none rounded-[5px] border border-line bg-white object-cover" />
                  {d.name}
                </span>
              ))}
            </div>
            <div role="row" className={`border-b border-rule py-4 max-md:flex max-md:flex-col max-md:gap-2 ${line}`}>
              <span role="rowheader" className="font-semibold">
                {t("Prix en tout", "Total price")}
              </span>
              {ready.map((d) => {
                const total = d.criteria.budget.total;
                const over = total != null && total > search.budget;
                const best = d === cheapest;
                return (
                  <span role="cell" key={d.code} className="flex flex-col max-md:flex-row max-md:items-baseline max-md:justify-between max-md:gap-3.25">
                    <span className="md:hidden">{d.name}</span>
                    <span className={`flex flex-col tabular-nums max-md:items-end ${over ? "text-over" : best ? "text-done" : ""}`}>
                      <span className="text-[24px] leading-tight font-bold md:text-[20px] lg:text-[24px] tracking-[-0.01em]">{total != null ? money(total, search.currency) : unknown}</span>
                      {(best || over) && <span className="text-[14px] font-semibold">{best && over ? t("Le moins cher, mais au-dessus du budget", "Cheapest, but over budget") : best ? t("Le moins cher", "Cheapest") : t("Au-dessus du budget", "Over budget")}</span>}
                    </span>
                  </span>
                );
              })}
            </div>
            {rows.map(([label, get]) => (
              <div role="row" key={label} className={`border-b border-rule py-4 max-md:flex max-md:flex-col max-md:gap-2 ${line}`}>
                <span role="rowheader" className="text-soft max-md:font-semibold">
                  {label}
                </span>
                {ready.map((d) => (
                  <span role="cell" key={d.code} className="flex gap-3.25 max-md:justify-between">
                    <span className="md:hidden">{d.name}</span>
                    <span className="font-semibold tabular-nums max-md:text-right">{get(d)}</span>
                  </span>
                ))}
              </div>
            ))}
            <div className={`py-4 max-md:flex max-md:flex-col max-md:gap-2 ${line}`}>
              <span className="max-md:hidden" />
              {ready.map((d) => (
                <Link key={d.code} to={`/destination/${d.code}?${qs}`} className="btn btn-line whitespace-normal text-center">
                  {t(`Fiche : ${d.name}`, `Details: ${d.name}`)}
                </Link>
              ))}
            </div>
          </div>
        )}
        <p className="m-0 text-[14px] leading-normal text-soft">
          {t("Un prix relevé vient de Google Flights, un prix estimé est calculé selon la distance. Cherche le prix du jour sur chaque fiche.", "A recorded price comes from Google Flights, an estimated price is based on distance. Search today's price on each details page.")} <Link to="/sources">{t("Sources et méthode", "Sources and method")}</Link>
        </p>
      </main>
    </>
  );
}
