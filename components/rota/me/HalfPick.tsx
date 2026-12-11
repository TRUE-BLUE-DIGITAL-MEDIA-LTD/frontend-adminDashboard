import type { HalfDay } from "../../../models";

type Props = {
  id: string;
  /** start: am = from the morning, pm = from midday. end: am = until midday, pm = until end of day. */
  kind: "start" | "end";
  value: HalfDay;
  onChange: (half: HalfDay) => void;
};

const MEANING: Record<Props["kind"], Record<HalfDay, string>> = {
  start: { am: "From the morning", pm: "From midday" },
  end: { am: "Until midday", pm: "Until end of day" },
};

/** The leave page's am/pm toggle with 44 px touch targets and the meaning written out, for phones. */
export default function HalfPick({ id, kind, value, onChange }: Props) {
  return (
    <div
      id={id}
      role="group"
      aria-label={kind === "start" ? "Start of day" : "End of day"}
      className="grid grid-cols-2 overflow-hidden rounded-lg border border-line"
    >
      {(["am", "pm"] as HalfDay[]).map((half) => (
        <button
          key={half}
          type="button"
          data-half={half}
          aria-pressed={value === half}
          onClick={() => onChange(half)}
          className={`min-h-[44px] truncate px-2 text-xs font-semibold transition ${
            value === half ? "bg-main-color/15 text-main-color" : "text-fg-muted hover:bg-hover hover:text-fg"
          }`}
        >
          {MEANING[kind][half]}
        </button>
      ))}
    </div>
  );
}
