import { Link } from "react-router-dom";
import { Header } from "../components/Layout";
import { t } from "../lib/langue";
import { useTitle } from "../lib/useTitle";

export function NotFound() {
  useTitle(t("Page introuvable", "Page not found"));
  return (
    <>
      <Header nav />
      <main id="contenu" className="mx-auto flex w-full max-w-[1180px] flex-col gap-3.25 px-5.25 py-13.75 md:px-13.75">
        <h1 className="m-0 font-display text-[40px] font-semibold">{t("Cette page n'existe pas", "This page does not exist")}</h1>
        <p className="m-0 text-[18px]">
          <Link to="/">{t("Revenir à la recherche", "Back to the search")}</Link>
        </p>
      </main>
    </>
  );
}
