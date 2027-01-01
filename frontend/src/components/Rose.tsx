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
      <g fontFamily="DM Mono, monospace" fontSize="12" fill="#9FB0D4">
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

/** Place chaque nom près de son point : au-dessus ou en dessous, à droite ou à gauche, là où il ne cache rien. */
export function placeLabels(results: Place[], max: number) {
  const spots = results.map((r) => rosePoint(r.bearing, r.km, max, RADIUS, CENTER));
  // Un nom ne recouvre ni un autre nom, ni un point, ni celui du départ, déjà sous le centre.
  const taken: Box[] = [
    { x0: CENTER - 30, x1: CENTER + 30, y0: CENTER + 10, y1: CENTER + 28 },
    ...[{ x: CENTER, y: CENTER }, ...spots].map(({ x, y }) => ({ x0: x - 7, x1: x + 7, y0: y - 7, y1: y + 7 })),
  ];
  return results.map((r, i) => {
    const p = spots[i];
    const width = r.city.length * 7.6 + 6;
    const at = (right: boolean, dy: number) => {
      const tx = right ? p.x + 10 : p.x - 10;
      const ty = p.y + dy;
      return { tx, ty, anchor: right ? ("start" as const) : ("end" as const), box: { x0: right ? tx : tx - width, x1: right ? tx + width : tx, y0: ty - 13, y1: ty + 3 } };
    };
    const first = p.x <= CENTER + 60;
    const tries = [-10, 20, -27, 37, 54, 71, 88].flatMap((dy) => [at(first, dy), at(!first, dy)]);
    const free = tries.find(({ box }) => box.x0 >= 0 && box.x1 <= SIZE && !taken.some((other) => overlaps(other, box))) ?? tries[0];
    taken.push(free.box);
    return { code: r.code, city: r.city, x: p.x, y: p.y, tx: free.tx, ty: free.ty, anchor: free.anchor };
  });
}
