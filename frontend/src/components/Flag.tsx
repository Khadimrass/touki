import { t } from "../lib/langue";

// Drapeaux de flag-icons (licence MIT). Un fichier par pays : le navigateur ne charge que ceux de la page.
const FILES = import.meta.glob<string>("/node_modules/flag-icons/flags/4x3/??.svg", { eager: true, query: "?url&no-inline", import: "default" });

export const flagUrl = (code: string): string | undefined => FILES[`/node_modules/flag-icons/flags/4x3/${code.toLowerCase()}.svg`];

/** Petit drapeau devant un nom de pays ou de ville. */
export function MiniFlag({ code }: { code: string }) {
  return <img src={flagUrl(code)} alt="" width={24} height={18} loading="lazy" className="block h-[18px] w-6 flex-none rounded-[4px] border border-line bg-white object-cover" />;
}

/** Le drapeau du pays et son rang dans le classement. Le nom est écrit à côté : l'image n'est pas lue deux fois. */
export function RankedFlag({ code, rank }: { code: string; rank: number }) {
  return (
    <span className="relative block">
      <img src={flagUrl(code)} alt="" width={84} height={63} className="block aspect-[4/3] h-auto w-full rounded-lg border border-line bg-white object-cover md:rounded-xl" />
      <span className="absolute -top-2 -left-2 flex size-6 items-center justify-center rounded-full bg-ink text-[13px] font-bold text-white ring-2 ring-card md:size-7 md:text-[14px]">
        <span className="sr-only">{t("Rang", "Rank")} </span>
        {rank}
      </span>
    </span>
  );
}
