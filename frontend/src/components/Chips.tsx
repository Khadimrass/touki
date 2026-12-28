import { Link } from "react-router-dom";
import type { Options } from "../lib/api";
import { daysText, num, type Search } from "../lib/search";
import { Icon } from "./Icon";
import { t } from "../lib/langue";

/** Le rappel de la recherche, en pastilles, avec le bouton pour la modifier. */
export function SearchChips({ s, options }: { s: Search; options: Options }) {
  const city = options.origins.find((o) => o.code === s.origin)?.city;
  const month = options.months[s.month - 1] ?? "";
  const interests = s.interests.map((i) => options.interests.find((x) => x.code === i)?.label.toLowerCase() ?? i).join(", ");
  const chip = "rounded-full bg-card px-3.25 py-2";
  return (
    <>
      <p className="m-0 basis-3/5 grow text-[14px] font-semibold text-soft md:hidden">
        {[city, month, daysText(s.days), `${num(s.budget)} ${s.currency}`, interests].filter(Boolean).join(", ")}
      </p>
      <p className="m-0 hidden flex-wrap gap-2 text-[15px] font-semibold md:ml-2 md:flex">
        {city && <span className={chip}>{city}</span>}
        {month && <span className="rounded-full bg-saffron px-3.25 py-2">{month}</span>}
        <span className={chip}>{daysText(s.days)}</span>
        <span className={`${chip} font-mono font-medium`}>
          {num(s.budget)} {s.currency}
        </span>
        {interests && <span className={chip}>{interests}</span>}
      </p>
      <Link
        to="/"
        aria-label={t("Modifier la recherche", "Edit the search")}
        className="btn btn-line ml-auto max-md:px-3.25"
      >
        <Icon name="sliders" />
        <span className="hidden md:inline">{t("Modifier", "Edit")}</span>
      </Link>
    </>
  );
}
