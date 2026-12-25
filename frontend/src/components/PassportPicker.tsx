import { useMemo } from "react";
import { MiniFlag } from "./Flag";
import { Menu } from "./Menu";

/** Le passeport, avec son drapeau : le même menu que dans la phrase de recherche. */
export function PassportPicker({ value, passports, onChange }: { value: string; passports: { code: string; name: string }[]; onChange: (code: string) => void }) {
  const choices = useMemo(() => passports.map((p) => ({ value: p.code, label: p.name, icon: <MiniFlag code={p.code} /> })), [passports]);
  const current = passports.find((p) => p.code === value)?.name ?? value;
  return (
    <span className="md:ml-auto">
      <Menu label="Ton passeport" value={value} choices={choices} onChange={onChange} search="Chercher un pays" className="min-h-12 text-[16px]">
        <MiniFlag code={value} />
        <span className="truncate">Passeport : {current}</span>
      </Menu>
    </span>
  );
}
