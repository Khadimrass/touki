import { Link } from "react-router-dom";
import type { Options } from "../lib/api";
import { type Search, num } from "../lib/search";
import { Icon } from "./Icon";

/** Le rappel de la recherche, en pastilles, avec le bouton pour la modifier. */
export function SearchChips({ s, options }: { s: Search; options?: Options }) {
  const city = options?.origins.find((o) => o.code === s.origin)?.city ?? s.origin;
  const month = options?.months[s.month - 1] ?? "";
  const interests = s.interests.map((i) => options?.interests.find((x) => x.code === i)?.label.toLowerCase() ?? i).join(", ");
  const chip = "rounded-full bg-card px-3 py-2";
  return (
    <>
      <p className="order-last m-0 w-full text-[14px] font-semibold text-soft md:hidden">
        {[city, month, `${s.days} jours`, `${num(s.budget)} ${s.currency}`, interests].filter(Boolean).join(", ")}
      </p>
      <p className="m-0 hidden flex-wrap gap-2 text-[15px] font-semibold md:ml-2 md:flex">
        <span className={chip}>{city}</span>
        {month && <span className="rounded-full bg-saffron px-3 py-2">{month}</span>}
        <span className={chip}>{s.days} jours</span>
        <span className={`${chip} font-mono font-medium`}>
          {num(s.budget)} {s.currency}
        </span>
        {interests && <span className={chip}>{interests}</span>}
      </p>
      <Link
        to="/"
        aria-label="Modifier la recherche"
        className="ml-auto inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-xl border-[1.5px] border-ink font-semibold no-underline md:px-4"
      >
        <Icon name="sliders" />
        <span className="hidden md:inline">Modifier</span>
      </Link>
    </>
  );
}
