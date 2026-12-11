import type { CalendarEntry } from "../../../models/rota.model";
import { leaveTypeLabel } from "../../../utils/rota/format";
import { LEAVE_TONE } from "./leaveStyle";

type Props = { entry: CalendarEntry; compact?: boolean };

/** Full-day leave fills the cell; a half day takes half the height (am on top, pm below). */
export default function LeaveBlock({ entry, compact }: Props) {
  const label = leaveTypeLabel(entry.type);
  const half = entry.half === "full" ? "" : ` (${entry.half.toUpperCase()})`;
  return (
    <div
      data-testid={`leave-${entry.staffId}-${entry.date}-${entry.half}`}
      title={`${label}${half}`}
      className={`flex items-center justify-center overflow-hidden rounded-md border px-1 text-center font-semibold ${
        compact ? "text-[10px]" : "text-xs"
      } ${entry.half === "full" ? "min-h-10 flex-1" : "min-h-5 flex-1"} ${LEAVE_TONE[entry.type]}`}
    >
      <span className="truncate">
        {compact && entry.half !== "full" ? entry.half.toUpperCase() + " " : ""}
        {label}
      </span>
    </div>
  );
}
