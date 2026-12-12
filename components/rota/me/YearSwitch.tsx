type Props = {
  years: number[];
  value: number;
  /** Records held per year, so a year with leave in it is easy to spot. */
  counts: Record<number, number>;
  onChange: (year: number) => void;
};

/** This-year / next-year switch for the holiday balance and leave list. */
export default function YearSwitch({ years, value, counts, onChange }: Props) {
  return (
    <div role="group" aria-label="Year" className="flex gap-2">
      {years.map((y) => {
        const active = y === value;
        const n = counts[y] ?? 0;
        return (
          <button
            key={y}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(y)}
            className={`min-h-[44px] flex-1 rounded-full border px-4 py-2 text-sm font-semibold transition ${
              active ? "border-fg bg-fg text-surface" : "border-line text-fg-muted hover:bg-hover hover:text-fg"
            }`}
          >
            {y}
            {n > 0 && !active ? ` (${n})` : ""}
          </button>
        );
      })}
    </div>
  );
}
