import { Link } from "react-router-dom";
import type { Options } from "../lib/api";
import { daysText, money, type Search } from "../lib/search";
import { t } from "../lib/langue";

/** Le rappel de la recherche, sur deux lignes, avec le bouton pour la modifier. */
export function SearchSummary({ s, options }: { s: Search; options: Options }) {
  const city = options.origins.find((o) => o.code === s.origin)?.city;
  const month = options.months[s.month - 1];
  const passport = options.passports.find((p) => p.code === s.passport)?.name;
  const interests = s.interests.map((i) => options.interests.find((x) => x.code === i)?.label.toLowerCase() ?? i);
  const details = [
    t(`${money(s.budget, s.currency)} en tout`, `${money(s.budget, s.currency)} in all`),
    s.style === "confort" ? t("confort", "in comfort") : t("petit budget", "small budget"),
    passport && t(`passeport : ${passport}`, `passport: ${passport}`),
    ...interests,
  ];
  return (
    <div className="flex w-full items-center gap-3.25 rounded-[14px] bg-card py-2 pr-2 pl-4">
      <p className="m-0 min-w-0 flex-1 text-[14px] leading-snug text-soft">
        <span className="block text-[15px] font-semibold text-ink md:text-[16px]">{[city, month, daysText(s.days)].filter(Boolean).join(", ")}</span>
        {details.filter(Boolean).join(", ")}
      </p>
      <Link to="/" aria-label={t("Modifier la recherche", "Edit the search")} className="btn btn-line min-h-11 flex-none px-4">
        {t("Modifier", "Edit")}
      </Link>
    </div>
  );
}
