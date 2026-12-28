import type { Place } from "../lib/api";
import { de, direction, num, rosePoint, roseMax } from "../lib/search";
import { t } from "../lib/langue";

const SIZE = 420;
const CENTER = 210;
const RADIUS = 164;

/** Chaque destination dans sa direction depuis le départ, à sa distance à vol d'oiseau. */
export function Rose({ from, results }: { from: string; results: Place[] }) {
  const max = roseMax(results.map((r) => r.km));
  const rings = [1, 2, 3, 4].map((k) => ({ r: (RADIUS * k) / 4, km: (max * k) / 4 }));
  const label = `Distances ${de(from)}${t(" : ", ": ")}${results.map((r) => `${r.city} ${num(r.km)} km ${direction(r.bearing)}`).join(", ")}.`;
  return (
    <svg role="img" aria-label={label} width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`} className="h-auto max-w-full">
      <g fill="none" stroke="#3B4C77" strokeWidth="1">
        {rings.map((g) => (
          <circle key={g.r} cx={CENTER} cy={CENTER} r={g.r} />
        ))}
        <path d={`M${CENTER} 20 V400 M20 ${CENTER} H400`} />
      </g>
      <g fontFamily="DM Mono, monospace" fontSize="11" fill="#9FB0D4">
        {rings.map((g) => (
          <text key={g.km} x={CENTER + 4} y={CENTER - g.r + 3}>
            {num(g.km)} km
          </text>
        ))}
        <text x="204" y="14">N</text>
        <text x="404" y="214">E</text>
        <text x="204" y="414">S</text>
        <text x="6" y="214">{t("O", "W")}</text>
      </g>
      <circle cx={CENTER} cy={CENTER} r="7" fill="#F4A300" />
      <text x={CENTER} y={CENTER + 24} textAnchor="middle" fontFamily="Figtree, sans-serif" fontWeight="700" fontSize="13" fill="#F4A300">
        {from}
      </text>
      <g fill="#FFFFFF" fontFamily="Figtree, sans-serif" fontWeight="600" fontSize="14">
        {placeLabels(results, max).map((l) => (
          <g key={l.code}>
            <circle cx={l.x} cy={l.y} r="6" />
            <text x={l.tx} y={l.ty} textAnchor={l.anchor}>
              {l.city}
            </text>
          </g>
        ))}
      </g>
    </svg>
  );
}

type Box = { x0: number; x1: number; y0: number; y1: number };
const overlaps = (a: Box, b: Box) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;

/** Place les noms au-dessus des points, en les décalant vers le bas tant qu'ils se chevauchent. */
export function placeLabels(results: Place[], max: number) {
  // L'étiquette du point de départ occupe déjà le centre.
  const taken: Box[] = [{ x0: CENTER - 40, x1: CENTER + 40, y0: CENTER + 10, y1: CENTER + 28 }];
  return results.map((r) => {
    const p = rosePoint(r.bearing, r.km, max, RADIUS, CENTER);
    const anchor: "start" | "end" = p.x > CENTER + 60 ? "end" : "start";
    const width = r.city.length * 7.6;
    const tx = anchor === "end" ? p.x - 10 : p.x + 10;
    let ty = p.y - 10;
    const box = (y: number): Box => ({ x0: anchor === "end" ? tx - width : tx, x1: anchor === "end" ? tx : tx + width, y0: y - 13, y1: y + 3 });
    for (let k = 0; k < 12 && taken.some((other) => overlaps(other, box(ty))); k++) ty += 17;
    taken.push(box(ty));
    return { code: r.code, city: r.city, x: p.x, y: p.y, tx, ty, anchor };
  });
}
