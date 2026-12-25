import { Link } from "react-router-dom";
import { Header } from "../components/Layout";

export function NotFound() {
  return (
    <>
      <Header nav />
      <main id="contenu" className="mx-auto flex w-full max-w-[1180px] flex-col gap-4 px-4 py-16 md:px-12">
        <h1 className="m-0 font-display text-[40px] font-extrabold">Cette page n'existe pas</h1>
        <p className="m-0 text-[18px]">
          <Link to="/">Revenir à la recherche</Link>
        </p>
      </main>
    </>
  );
}
