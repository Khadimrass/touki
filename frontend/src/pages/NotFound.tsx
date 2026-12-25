import { Link } from "react-router-dom";
import { Header } from "../components/Layout";

export function NotFound() {
  return (
    <>
      <Header nav />
      <main id="contenu" className="mx-auto flex w-full max-w-[1180px] flex-col gap-3.25 px-5.25 py-13.75 md:px-13.75">
        <h1 className="m-0 font-display text-[40px] font-extrabold">Cette page n'existe pas</h1>
        <p className="m-0 text-[18px]">
          <Link to="/">Revenir à la recherche</Link>
        </p>
      </main>
    </>
  );
}
