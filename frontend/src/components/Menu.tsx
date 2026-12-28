import { type KeyboardEvent, type PointerEvent, type ReactNode, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { DrawnCheck } from "./Buttons";
import { Icon } from "./Icon";
import { t } from "../lib/langue";

export type Choice<T> = { value: T; label: string; detail?: string; icon?: ReactNode; keywords?: string };

type Props<T> = {
  /** Ce que l'on choisit : « Ville de départ », « Mois »… */
  label: string;
  value: T;
  choices: Choice<T>[];
  onChange: (value: T) => void;
  /** Ce qu'affiche le bouton, si ce n'est pas le nom du choix */
  children?: ReactNode;
  className?: string;
  /** Un champ de recherche en haut, pour les longues listes */
  search?: string;
  /** Quelques choix proposés avant la liste complète */
  shortcuts?: T[];
  columns?: 1 | 3;
};

const fold = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
const media = (q: string) => typeof matchMedia === "function" && matchMedia(q).matches;
const LEAVE = 140;

/** Au-delà de la limite, le menu résiste comme un élastique. */
export const rubber = (d: number, room = 55) => (d * room) / (d + room);

/** Les choix qui correspondent à la saisie : ceux qui commencent par elle d'abord. */
export function filterChoices<T>(choices: Choice<T>[], query: string): Choice<T>[] {
  const q = fold(query.trim());
  if (!q) return choices;
  const rank = (c: Choice<T>) => (fold(c.label).startsWith(q) ? 0 : fold(c.detail ?? "").startsWith(q) ? 1 : fold(`${c.label} ${c.detail ?? ""} ${c.keywords ?? ""}`).includes(q) ? 2 : 9);
  return choices
    .map((c) => ({ c, r: rank(c) }))
    .filter((x) => x.r < 9)
    .sort((a, b) => a.r - b.r)
    .map((x) => x.c);
}

/**
 * Une liste déroulante dessinée par le site. Elle s'ouvre depuis son bouton, le reste de la page s'efface derrière.
 * Sur téléphone, elle monte du bas de l'écran, près du pouce. Clavier : flèches, Entrée, Échap, ou les premières lettres.
 */
export function Menu<T extends string | number>({ label, value, choices, onChange, children, className = "", search, shortcuts = [], columns = 1 }: Props<T>) {
  const id = useId();
  const box = useRef<HTMLSpanElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const pulled = useRef<number | null>(null);
  const [state, setState] = useState<"closed" | "open" | "leaving">("closed");
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [place, setPlace] = useState({ up: false, right: false });

  const current = choices.find((c) => c.value === value);
  const quick = useMemo(() => (query ? [] : shortcuts.map((v) => choices.find((c) => c.value === v)).filter((c): c is Choice<T> => Boolean(c))), [query, shortcuts, choices]);
  const rows = useMemo(() => [...quick, ...filterChoices(choices, query)], [quick, choices, query]);

  useEffect(() => () => clearTimeout(timer.current), []);

  function open() {
    clearTimeout(timer.current);
    const r = box.current!.getBoundingClientRect();
    setPlace({ up: innerHeight - r.bottom < 380 && r.top > innerHeight - r.bottom, right: r.left + 340 > innerWidth });
    setQuery("");
    setPicked(null);
    const start = quick.length ? 0 : choices.findIndex((c) => c.value === value);
    setActive(Math.max(0, start));
    setState("open");
  }

  function close(after = 0) {
    clearTimeout(timer.current);
    trigger.current?.focus({ preventScroll: true });
    timer.current = setTimeout(() => {
      setState("leaving");
      timer.current = setTimeout(() => setState("closed"), LEAVE);
    }, after);
  }

  function pick(i: number) {
    const c = rows[i];
    if (!c || picked !== null) return;
    setPicked(i);
    onChange(c.value);
    close(180); // le temps de voir ce qu'on a choisi
  }

  // Sur écran tactile, on ne sort pas le clavier tout de suite : il cacherait la liste.
  useLayoutEffect(() => {
    if (state !== "open") return;
    (search && !media("(pointer: coarse)") ? field.current : list.current)?.focus({ preventScroll: true });
    const l = list.current;
    const on = l?.querySelector<HTMLElement>('[data-active="true"]');
    if (l && on) l.scrollTop = on.offsetTop - (l.clientHeight - on.clientHeight) / 2; // le choix actuel au milieu
  }, [state, search]);

  // Quand le clavier du téléphone sort, le menu se pose juste au-dessus.
  useEffect(() => {
    const view = window.visualViewport;
    if (state !== "open" || !view) return;
    const fit = () => {
      menu.current?.style.setProperty("--keyboard", `${Math.max(0, innerHeight - view.height - view.offsetTop)}px`);
      menu.current?.style.setProperty("--room", `${view.height}px`);
    };
    fit();
    view.addEventListener("resize", fit);
    view.addEventListener("scroll", fit);
    return () => {
      view.removeEventListener("resize", fit);
      view.removeEventListener("scroll", fit);
    };
  }, [state]);

  // Téléphone : on tire le menu par son titre. Vers le bas il suit le doigt, vers le haut il résiste.
  function pull(e: PointerEvent) {
    const m = menu.current;
    if (!m || (e.target as Element).closest("button")) return;
    if (e.type === "pointerdown") {
      pulled.current = e.clientY;
      m.classList.remove("is-back");
      (e.currentTarget as Element).setPointerCapture(e.pointerId);
    } else if (pulled.current !== null) {
      const d = e.clientY - pulled.current;
      if (e.type === "pointermove") m.style.setProperty("--pull", `${d > 0 ? d : -rubber(-d)}px`);
      else {
        pulled.current = null;
        if (e.type === "pointerup" && d > 89) close();
        else {
          m.classList.add("is-back");
          m.style.setProperty("--pull", "0px");
        }
      }
    }
  }

  function move(to: number) {
    const i = Math.min(rows.length - 1, Math.max(0, to));
    setActive(i);
    requestAnimationFrame(() => list.current?.querySelector('[data-active="true"]')?.scrollIntoView?.({ block: "nearest" }));
  }

  function onKey(e: KeyboardEvent) {
    const typing = e.target === field.current;
    const steps: Record<string, number> = { ArrowDown: active + columns, ArrowUp: active - columns, ...(typing ? {} : { ArrowRight: active + 1, ArrowLeft: active - 1, Home: 0, End: rows.length - 1 }) };
    if (e.key in steps) move(steps[e.key]);
    else if (e.key === "Enter" || (e.key === " " && !typing)) pick(active);
    else if (e.key === "Escape" || e.key === "Tab") close();
    else if (!typing && e.key.length === 1 && !e.ctrlKey && !e.metaKey) {
      const i = rows.findIndex((c) => fold(c.label).startsWith(fold(e.key)));
      if (i < 0) return;
      move(i);
    } else return;
    e.preventDefault();
  }

  const row = (i: number) => `${id}-${i}`;
  const shown = state !== "closed";
  return (
    <span ref={box} className={`relative inline-flex max-w-full ${shown ? "z-50" : ""}`}>
      <button
        ref={trigger}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={state === "open"}
        aria-label={`${label}${t(" : ", ": ")}${current?.label ?? value}${current?.detail ? ` (${current.detail})` : ""}`}
        onClick={() => (state === "open" ? close() : open())}
        onKeyDown={(e) => {
          if (state !== "open" && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
            e.preventDefault();
            open();
          }
        }}
        className={`key ${state === "open" ? "is-open" : ""} ${className}`}
      >
        <span key={String(value)} className="fresh inline-flex min-w-0 items-center gap-2">
          {children ?? (
            <>
              {current?.icon}
              <span className="truncate">{current?.label ?? value}</span>
            </>
          )}
        </span>
        <span className="chevron">
          <Icon name="down" size={18} width={2.4} />
        </span>
      </button>

      {shown && (
        <>
          <span aria-hidden="true" className={`veil ${state === "leaving" ? "is-leaving" : ""}`} onClick={() => close()} />
          <div ref={menu} onKeyDown={onKey} className={`menu ${search ? "is-long" : columns === 3 ? "" : "is-short"} ${place.up ? "is-up" : ""} ${place.right ? "is-right" : ""} ${state === "leaving" ? "is-leaving" : ""}`}>
            <div className="grip flex items-center justify-between pt-3.25 pr-2 pb-1.25 pl-5.25 md:hidden" onPointerDown={pull} onPointerMove={pull} onPointerUp={pull} onPointerCancel={pull}>
              <span className="text-[18px] font-bold">{label}</span>
              <button type="button" aria-label={t("Fermer", "Close")} onClick={() => close()} className="flex size-12 items-center justify-center rounded-xl border-0 bg-transparent">
                <Icon name="close" size={22} width={2.2} />
              </button>
            </div>
            {search && (
              <div className="flex items-center gap-2 border-b border-rule px-5.25 max-md:border-t">
                <Icon name="search" size={18} width={2} stroke="#33405e" />
                <input
                  ref={field}
                  role="combobox"
                  aria-label={t(`Chercher : ${label.toLowerCase()}`, `Search: ${label.toLowerCase()}`)}
                  aria-expanded="true"
                  aria-controls={`${id}-list`}
                  aria-activedescendant={rows[active] ? row(active) : undefined}
                  autoComplete="off"
                  placeholder={search}
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setActive(0);
                    list.current?.scrollTo?.(0, 0);
                  }}
                  className="min-h-12 w-full border-0 bg-transparent text-[16px] font-medium text-ink outline-none placeholder:text-soft"
                />
              </div>
            )}
            <ul
              ref={list}
              id={`${id}-list`}
              role="listbox"
              aria-label={label}
              tabIndex={-1}
              aria-activedescendant={rows[active] ? row(active) : undefined}
              className={`m-0 list-none relative flex-1 overflow-y-auto overscroll-contain p-2 outline-none ${columns === 3 ? "grid grid-cols-3 content-start gap-1.25" : "flex flex-col"}`}
            >
              {rows.length === 0 && <li className="px-3.25 py-3.25 text-[16px] text-soft">{t(`Rien ne correspond à « ${query} ».`, `Nothing matches "${query}".`)}</li>}
              {rows.map((c, i) => {
                const first = quick.length > 0 && (i === 0 ? t("Raccourcis", "Shortcuts") : i === quick.length ? t("Toute la liste", "Full list") : null);
                const chosen = picked === null ? c.value === value && (quick.length === 0 || i < quick.length || !quick.some((x) => x.value === value)) : picked === i;
                return (
                  <li
                    key={`${i}-${c.value}`}
                    id={row(i)}
                    role="option"
                    aria-selected={chosen}
                    data-active={i === active}
                    data-group={first || undefined}
                    onMouseMove={() => i !== active && setActive(i)}
                    onClick={() => pick(i)}
                    className={`option ${picked === i ? "is-picked" : ""} ${columns === 3 ? "is-cell" : ""}`}
                  >
                    {c.icon}
                    <span className="truncate">{c.label}</span>
                    {c.detail && <span className="truncate font-medium text-soft">{c.detail}</span>}
                    {chosen && columns === 1 && (
                      <span className="ml-auto text-done">
                        <DrawnCheck />
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        </>
      )}
    </span>
  );
}
