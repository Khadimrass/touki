import { Link } from "react-router-dom";
import { t } from "../lib/langue";

export function Brand({ small = false }: { small?: boolean }) {
  const size = small ? 40 : 48;
  return (
    <Link to="/" className="flex items-center gap-2 md:gap-3.25 text-ink no-underline hover:text-ink" aria-label={t("TOUKI, accueil", "TOUKI, home")}>
      <img src="/touki.png" alt="" width={size} height={size} className={`block ${small ? "size-10" : "size-8 md:size-12"}`} />
      <span className={`font-display font-extrabold tracking-[-0.02em] ${small ? "text-[26px]" : "text-[20px] md:text-[32px]"}`}>TOUKI</span>
    </Link>
  );
}
