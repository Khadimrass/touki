import { Icon } from "./Icon";

/** Le passeport, sous forme de pastille : une vraie liste déroulante habillée. */
export function PassportPicker({
  value,
  passports,
  onChange,
}: {
  value: string;
  passports: { code: string; name: string }[];
  onChange: (code: string) => void;
}) {
  const current = passports.find((p) => p.code === value)?.name ?? value;
  return (
    <label className="relative flex min-h-11 items-center gap-2 rounded-full border-[1.5px] border-ink bg-card px-4 font-semibold focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-saffron md:ml-auto">
      <Icon name="passport" />
      <span aria-hidden="true">Passeport : {current}</span>
      <select
        aria-label="Ton passeport"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="absolute inset-0 cursor-pointer opacity-0"
      >
        {passports.map((p) => (
          <option key={p.code} value={p.code}>
            {p.name}
          </option>
        ))}
      </select>
    </label>
  );
}
