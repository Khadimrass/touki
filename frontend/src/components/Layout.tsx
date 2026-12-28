import { NavLink } from "react-router-dom";
import { Brand } from "./Brand";
import { Langues } from "./Langues";
import { t } from "../lib/langue";

export function Header({ children, nav = false }: { children?: React.ReactNode; nav?: boolean }) {
  const link = ({ isActive }: { isActive: boolean }) =>
    `rounded-[10px] px-5.25 py-3.25 font-semibold no-underline ${isActive ? "bg-ink text-white hover:text-white" : "hover:bg-card"}`;
  return (
    <header className="border-b border-line">
      <div className="mx-auto flex max-w-[1344px] flex-wrap items-center gap-x-5.25 gap-y-3.25 px-5.25 py-3.25 md:px-13.75 md:py-5.25">
        <Brand />
        <Langues className={`ml-auto md:order-last ${children ? "md:ml-0" : ""}`} />
        {nav && (
          <nav aria-label="Navigation" className="flex gap-2 md:ml-3.25">
            <NavLink to="/" end className={link}>
              {t("Explorer", "Explore")}
            </NavLink>
            <NavLink to="/comparer" className={link}>
              {t("Comparer", "Compare")}
            </NavLink>
            <NavLink to="/sources" className={link}>
              Sources
            </NavLink>
          </nav>
        )}
        {children}
      </div>
    </header>
  );
}

export function Footer() {
  return (
    <footer className="mt-auto border-t border-line">
      <div className="mx-auto flex max-w-[1344px] flex-wrap gap-x-5.25 gap-y-2 px-5.25 py-5.25 text-[14px] text-soft md:px-13.75">
        <p className="m-0">
          {t("Visas : Passport Index. Sécurité : Département d'État des États-Unis. Prix : Banque mondiale. Météo : Open-Meteo.", "Visas: Passport Index. Safety: US Department of State. Prices: World Bank. Weather: Open-Meteo.")}{" "}
          <NavLink to="/sources">{t("Sources et méthode", "Sources and method")}</NavLink>
        </p>
        <p className="m-0 md:ml-auto">
          <a href="https://www.flaticon.com/fr/icones-gratuites/coupon" title={t("coupon icônes", "coupon icons")} target="_blank" rel="noreferrer">
            {t("Icônes créées par Magnific – Flaticon", "Icons created by Magnific – Flaticon")}
          </a>
        </p>
      </div>
    </footer>
  );
}

export function Loading({ text }: { text: string }) {
  return (
    <p role="status" className="m-0 flex items-center gap-3.25 text-[17px] text-soft">
      <span className="inline-block size-4 animate-spin rounded-full border-2 border-ink border-t-transparent motion-reduce:animate-none" aria-hidden="true" />
      {text}
    </p>
  );
}

export function Failure({ error, action }: { error: unknown; action?: React.ReactNode }) {
  const msg = error instanceof Error ? error.message : t("Erreur inconnue", "Unknown error");
  return (
    <div role="alert" className="flex flex-col gap-3.25 rounded-[20px] bg-card p-5.25">
      <p className="m-0 font-display text-[22px] font-semibold">{t("La recherche n'a pas abouti", "The search did not succeed")}</p>
      <p className="m-0 text-[16px]">{msg}</p>
      {action}
    </div>
  );
}
