import { lazy, Suspense } from "react";
import { Route, Routes } from "react-router-dom";
import { Footer, Loading } from "./components/Layout";
import { ScrollToTop } from "./components/ScrollToTop";
import { Home } from "./pages/Home";
import { NotFound } from "./pages/NotFound";
import { Results } from "./pages/Results";
import { t, useLangue } from "./lib/langue";

const Destination = lazy(() => import("./pages/Destination"));
const Compare = lazy(() => import("./pages/Compare"));
const Sources = lazy(() => import("./pages/Sources"));

export default function App() {
  useLangue();
  return (
    <div className="flex min-h-dvh flex-col bg-sky text-ink">
      <a href="#contenu" className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-card focus:px-3.25 focus:py-2">
        {t("Aller au contenu", "Skip to content")}
      </a>
      <ScrollToTop />
      <Suspense
        fallback={
          <div className="p-13.75">
            <Loading text={t("Chargement…", "Loading…")} />
          </div>
        }
      >
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/resultats" element={<Results />} />
          <Route path="/destination/:code" element={<Destination />} />
          <Route path="/comparer" element={<Compare />} />
          <Route path="/sources" element={<Sources />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
      <Footer />
    </div>
  );
}
