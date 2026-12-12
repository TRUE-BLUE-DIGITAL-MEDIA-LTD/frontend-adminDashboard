import type { CalendarEntry } from "../../../models/rota.model";
import { leaveTypeLabel } from "../../../utils/rota/format";
import { LEAVE_TONE } from "./leaveStyle";

type Props = { entry: CalendarEntry; compact?: boolean };

/** Fills the slot it is given; half-day blocks carry an AM/PM prefix. */
export default function LeaveBlock({ entry, compact }: Props) {
  const label = leaveTypeLabel(entry.type);
  const half = entry.half === "full" ? "" : ` (${entry.half.toUpperCase()})`;
  return (
    <div
      data-testid={`leave-${entry.staffId}-${entry.date}-${entry.half}`}
      data-half={entry.half}
      title={`${label}${half}`}
      className={`flex items-center justify-center overflow-hidden rounded-lg border px-1 text-center font-semibold ${
        compact ? "text-[10px]" : "text-xs"
      } h-full min-h-5 w-full ${LEAVE_TONE[entry.type]}`}
    >
      <span className="truncate">
        {entry.half !== "full" ? entry.half.toUpperCase() + " " : ""}
        {label}
      </span>
    </div>
  );
}
