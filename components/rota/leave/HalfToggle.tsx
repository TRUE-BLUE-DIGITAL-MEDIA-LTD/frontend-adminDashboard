import type { HalfDay } from "../../../models";

type Props = {
  id: string;
  /** start: am = from the morning, pm = from midday. end: am = until midday, pm = until end of day. */
  kind: "start" | "end";
  value: HalfDay;
  onChange: (half: HalfDay) => void;
  disabled?: boolean;
};

const MEANING: Record<Props["kind"], Record<HalfDay, string>> = {
  start: { am: "From the morning", pm: "From midday" },
  end: { am: "Until midday", pm: "Until end of day" },
};

export default function HalfToggle({ id, kind, value, onChange, disabled }: Props) {
  return (
    <div
      id={id}
      role="group"
      aria-label={kind === "start" ? "Start of day" : "End of day"}
      className="inline-flex shrink-0 overflow-hidden rounded-lg border border-line"
    >
      {(["am", "pm"] as HalfDay[]).map((half) => {
        const active = value === half;
        return (
          <button
            key={half}
            type="button"
            data-half={half}
            disabled={disabled}
            aria-pressed={active}
            aria-label={MEANING[kind][half]}
            title={MEANING[kind][half]}
            onClick={() => onChange(half)}
            className={`min-h-10 px-3 py-2.5 text-xs font-semibold uppercase transition disabled:opacity-60 ${
              active ? "bg-main-color/15 text-main-color" : "text-fg-muted hover:bg-hover hover:text-fg"
            }`}
          >
            {half}
          </button>
        );
      })}
    </div>
  );
}
