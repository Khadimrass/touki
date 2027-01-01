import { money, num } from "../lib/search";
import { t } from "../lib/langue";
import { shares } from "../lib/trip";

type Props = { flight: number; label: string; onsite?: number; days: number; total?: number; left: string | null; budget: number; currency: string };

/** Vol + sur place = total, et la part du budget que cela représente. */
export function PriceBox({ flight, label, onsite, days, total, left, budget, currency }: Props) {
  const part = shares(flight, onsite ?? 0, budget);
  const over = total != null && total > budget;
  return (
    <div className="flex w-full flex-col gap-2 tabular-nums">
      <dl className="m-0 flex flex-col gap-2">
        <Line label={label} value={num(flight)} />
        <Line label={t(`Sur place, ${days} jours`, `On the ground, ${days} days`)} value={onsite != null ? num(onsite) : t("inconnu", "unknown")} />
        <div className="flex items-baseline justify-between gap-3.25 border-t border-ink pt-2">
          <dt className="font-semibold">{t("En tout", "In all")}</dt>
          <dd className="m-0 text-[24px] leading-tight font-bold tracking-[-0.01em]">{total != null ? money(total, currency) : t("inconnu", "unknown")}</dd>
        </div>
      </dl>
      <div aria-hidden="true" className="flex h-2.5 overflow-hidden rounded-[5px] bg-rule">
        <span className="bg-ink" style={{ width: `${part.flight}%` }} />
        <span className="bg-stay" style={{ width: `${part.onsite}%` }} />
      </div>
      {left && <p className={`m-0 text-[14px] ${over ? "font-semibold text-over" : "text-soft"}`}>{left}</p>}
    </div>
  );
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3.25">
      <dt className="text-[14px] text-soft">{label}</dt>
      <dd className="m-0 font-semibold">{value}</dd>
    </div>
  );
}
