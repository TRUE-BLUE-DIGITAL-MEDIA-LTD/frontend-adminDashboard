import { useCallback, useMemo, useRef } from "react";
import type { CalendarEntry, RotaJobRole, RotaShift } from "../../../models/rota.model";
import DayHeader from "./DayHeader";
import { buildGridModel, formatHours, type GridStaffInput } from "./gridModel";
import RotaRow from "./RotaRow";

export type RotaGridProps = {
  /** YYYY-MM-DD, in order. */
  days: string[];
  view: "week" | "month";
  /** Today in the location's timezone (computed by the caller, never the browser's). */
  today: string;
  timezone: string;
  /** Full (managers) or reduced (employees) staff items. */
  staff: GridStaffInput[];
  shifts: RotaShift[];
  leave: CalendarEntry[];
  jobRoles: RotaJobRole[];
  canEdit: boolean;
  onCellClick?: (staffId: string, date: string) => void;
  onShiftClick?: (shift: RotaShift) => void;
};

/** Scrolls horizontally inside its own container; the sticky first column stays put. */
export default function RotaGrid({
  days, view, today, timezone, staff, shifts, leave, jobRoles, canEdit, onCellClick, onShiftClick,
}: RotaGridProps) {
  const model = useMemo(
    () => buildGridModel({ days, staff, shifts, leave, timezone, canEdit }),
    [days, staff, shifts, leave, timezone, canEdit],
  );
  const roleById = useMemo(() => Object.fromEntries(jobRoles.map((r) => [r.id, r])), [jobRoles]);
  // Stable identities so memoised rows do not re-render when the parent re-creates handlers.
  const cellRef = useRef(onCellClick);
  const shiftRef = useRef(onShiftClick);
  cellRef.current = onCellClick;
  shiftRef.current = onShiftClick;
  const cellStable = useCallback((staffId: string, date: string) => cellRef.current?.(staffId, date), []);
  const shiftStable = useCallback((shift: RotaShift) => shiftRef.current?.(shift), []);
  const compact = view === "month";

  if (model.rows.length === 0) {
    return <div className="px-5 py-10 text-center text-sm text-fg-muted">No staff at this location yet.</div>;
  }

  return (
    <div data-testid="rota-grid" className="max-w-full overflow-x-auto">
      <table className="w-max min-w-full border-separate border-spacing-0 text-sm">
        <thead>
          <tr>
            <th scope="col" className="sticky left-0 z-20 min-w-[10rem] border-b border-line bg-panel px-3 py-2 text-left text-xs font-semibold text-fg-muted">
              Staff
            </th>
            {days.map((d) => (
              <DayHeader key={d} date={d} today={d === today} compact={compact} />
            ))}
          </tr>
          <tr>
            <th scope="row" className="sticky left-0 z-20 border-b border-line bg-panel px-3 py-1 text-left text-xs font-medium text-fg-muted">
              Hours
            </th>
            {days.map((d) => (
              <td
                key={d}
                data-testid={`day-hours-${d}`}
                className={`border-b border-l border-line px-2 py-1 text-center text-xs font-medium text-fg-muted ${
                  d === today ? "bg-main-color/10" : "bg-panel"
                }`}
              >
                {formatHours(model.dayHours[d] ?? 0)}
              </td>
            ))}
          </tr>
        </thead>
        <tbody>
          {model.rows.map((row) => (
            <RotaRow
              key={row.staffId}
              row={row}
              today={today}
              timezone={timezone}
              compact={compact}
              canEdit={canEdit}
              jobRoles={roleById}
              onCellClick={onCellClick ? cellStable : undefined}
              onShiftClick={onShiftClick ? shiftStable : undefined}
            />
          ))}
        </tbody>
      </table>
    </div>
  );
}
