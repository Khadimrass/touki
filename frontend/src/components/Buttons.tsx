import { useState } from "react";
import { t } from "../lib/langue";

/** La coche qui se dessine (voir .is-new dans index.css). */
export function DrawnCheck({ size = 18 }: { size?: number }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" className="drawn flex-none">
      <path pathLength={1} d="M5 12.5l4.5 4.5L19 7" />
    </svg>
  );
}

/** « Comparer » devient « Ajouté », en vert. L'animation ne joue qu'au clic, pas au retour sur la page. */
export function CompareButton({ name, on, full, onToggle, className = "" }: { name: string; on: boolean; full: boolean; onToggle: () => void; className?: string }) {
  const [clicked, setClicked] = useState(false);
  return (
    <button
      type="button"
      aria-label={on ? t(`Ajouté : retirer ${name} de la comparaison`, `Added: remove ${name} from the comparison`) : t(`Comparer ${name}`, `Compare ${name}`)}
      title={!on && full ? t("Trois pays au maximum", "Three countries at most") : undefined}
      disabled={!on && full}
      onClick={() => {
        setClicked(true);
        onToggle();
      }}
      className={`btn ${on ? `is-done ${clicked ? "is-new" : ""}` : "btn-line"} ${className}`}
    >
      {/* Les deux textes occupent la même place : le bouton ne change pas de largeur */}
      <span className="grid place-items-center *:[grid-area:1/1]">
        <span className={on ? "invisible" : ""}>{t("Comparer", "Compare")}</span>
        <span className={`inline-flex items-center gap-2 ${on ? "" : "invisible"}`}>
          <DrawnCheck />
          {t("Ajouté", "Added")}
        </span>
      </span>
    </button>
  );
}

/** Une préférence à cocher, en pastille : une coche apparaît quand elle est choisie. `box` : la case se voit aussi vide. */
export function Pill({ label, on, onChange, box = false }: { label: string; on: boolean; onChange: () => void; box?: boolean }) {
  return (
    <label
      className={`relative inline-flex min-h-12 cursor-pointer items-center gap-2 rounded-xl border-[1.5px] px-5.25 py-2 text-[16px] font-semibold transition-[background-color,border-color,color,transform] duration-150 has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-saffron active:scale-[0.97] ${
        on ? "border-ink bg-ink text-white" : "border-transparent bg-card hover:border-ink"
      }`}
    >
      <input type="checkbox" checked={on} onChange={onChange} className="sr-only" />
      {box && !on && <span className="size-5 flex-none rounded-[5px] border-2 border-slate" aria-hidden="true" />}
      <span className={`grid transition-[grid-template-columns,opacity] duration-200 ${on ? "grid-cols-[1fr] opacity-100" : "-mr-2 grid-cols-[0fr] opacity-0"}`} aria-hidden="true">
        <span className="overflow-hidden text-saffron">
          <DrawnCheck />
        </span>
      </span>
      {label}
    </label>
  );
}

/** Un choix parmi deux ou trois, d'un seul geste. */
export function Segmented<T extends string>({ name, legend, value, options, onChange }: { name: string; legend: string; value: T; options: readonly (readonly [T, string])[]; onChange: (v: T) => void }) {
  return (
    <fieldset className="m-0 flex flex-wrap items-center gap-3.25 border-0 p-0">
      <legend className="float-left mr-1.25 font-semibold text-soft">{legend}</legend>
      <div className="flex rounded-xl bg-card p-1.25 max-md:w-full">
        {options.map(([v, label]) => (
          <label
            key={v}
            className={`relative inline-flex min-h-11 cursor-pointer items-center justify-center rounded-lg px-5.25 max-md:flex-1 max-md:px-2 font-semibold transition-colors duration-150 has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-saffron ${
              value === v ? "bg-ink text-white" : "text-soft hover:text-ink"
            }`}
          >
            <input type="radio" name={name} checked={value === v} onChange={() => onChange(v)} className="sr-only" />
            {label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
