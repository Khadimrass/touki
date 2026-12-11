import type { Result } from "../lib/api";

export const CRITERIA = [
  { key: "visa", label: "Visa", color: "#14213D" },
  { key: "budget", label: "Budget", color: "#9AA6BF" },
  { key: "weather", label: "Météo", color: "#F4A300" },
  { key: "safety", label: "Sécurité", color: "#0F8B6C" },
] as const;

const C = 2 * Math.PI * 32;
const SEG = C / 4 - 4;

/** Quatre quarts d'anneau, un par critère : plein quand le critère est au mieux, pâle sinon. */
export function Ring({ r, rank, size = 84 }: { r: Result; rank: number; size?: number }) {
  const label = `${r.name}, rang ${rank} : visa ${r.criteria.visa.label.toLowerCase()}, budget ${r.criteria.budget.label.toLowerCase()}, météo ${r.criteria.weather.label}, sécurité ${r.criteria.safety.label.toLowerCase()}`;
  return (
    <svg role="img" aria-label={label} width={size} height={size} viewBox="0 0 84 84" className="flex-none">
      {CRITERIA.map((c, i) => (
        <circle
          key={c.key}
          cx="42"
          cy="42"
          r="32"
          fill="none"
          stroke={c.color}
          strokeOpacity={Math.max(0.18, r.criteria[c.key].score)}
          strokeWidth={size < 70 ? 11 : 10}
          strokeDasharray={`${SEG.toFixed(1)} ${(C - SEG).toFixed(1)}`}
          strokeDashoffset={(-(C / 4) * i).toFixed(1)}
          transform="rotate(-88 42 42)"
        />
      ))}
      <text x="42" y={size < 70 ? 50 : 49} textAnchor="middle" fontFamily="Syne, sans-serif" fontWeight="800" fontSize={size < 70 ? 24 : 20} fill="#14213D">
        {rank}
      </text>
    </svg>
  );
}
