import type { Climate } from "../lib/api";

const LABELS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
const FULL = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];

/** Maximales moyennes des douze mois, le mois choisi en safran. */
export function ClimateChart({ climate, month, city }: { climate: Climate; month: number; city: string }) {
  const temps = climate.tmax;
  const known = temps.filter((t): t is number => t !== null);
  const lo = Math.min(0, ...known);
  const hi = Math.max(30, ...known);
  const scale = 110 / (hi - lo);
  const zero = 140 + lo * scale;
  const label = `Maximales moyennes à ${city} par mois : ${temps.map((t, i) => `${FULL[i]} ${t === null ? "inconnue" : Math.round(t)}`).join(", ")} degrés.`;
  return (
    <svg role="img" aria-label={label} width="1036" height="172" viewBox="0 0 1036 172" className="h-auto max-w-full">
      <g fontFamily="DM Mono, monospace" fontSize="13" textAnchor="middle">
        {temps.map((t, i) => {
          const x = i * 86 + 6;
          const v = t ?? 0;
          const h = Math.max(4, Math.abs(v) * scale);
          const y = v >= 0 ? zero - h : zero;
          return (
            <g key={i}>
              <rect x={x} y={y} width="58" height={h} rx="8" fill={i === month - 1 ? "#F4A300" : "#D5DDEB"} />
              <text x={x + 29} y={v >= 0 ? y - 6 : y + h + 14} fill="#14213D">
                {t === null ? "?" : `${Math.round(t)}°`}
              </text>
              <text x={x + 29} y="166" fill="#33405E">
                {LABELS[i]}
              </text>
            </g>
          );
        })}
      </g>
    </svg>
  );
}
