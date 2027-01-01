import { useMemo } from "react";
import { MiniFlag } from "./Flag";
import { Menu } from "./Menu";
import { t } from "../lib/langue";

/** Le passeport, avec son drapeau : le même menu que dans la phrase de recherche. */
export function PassportPicker({ value, passports, onChange }: { value: string; passports: { code: string; name: string }[]; onChange: (code: string) => void }) {
  const choices = useMemo(() => passports.map((p) => ({ value: p.code, label: p.name, icon: <MiniFlag code={p.code} /> })), [passports]);
  const current = passports.find((p) => p.code === value)?.name ?? value;
  return (
    <span className="min-w-0">
      <Menu label={t("Ton passeport", "Your passport")} value={value} choices={choices} onChange={onChange} search={t("Chercher un pays", "Find a country")} className="min-h-11 text-[16px] md:min-h-12">
        <MiniFlag code={value} />
        <span className="truncate max-md:hidden">{t(`Passeport : ${current}`, `Passport: ${current}`)}</span>
      </Menu>
    </span>
  );
}
