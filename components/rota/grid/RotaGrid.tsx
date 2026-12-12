import moment from "moment-timezone";
import Link from "next/link";
import { useCallback, useMemo, useRef } from "react";
import { FiUsers } from "react-icons/fi";
import type { CalendarEntry, RotaJobRole, RotaShift } from "../../../models/rota.model";
import DayHeader from "./DayHeader";
import { buildGridModel, type GridStaffInput } from "./gridModel";
import RotaRow from "./RotaRow";
import { ShiftDndProvider, type ShiftDrop } from "./useShiftDrag";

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
  /** Drag and drop (week view, managers only); absent = no dragging. */
  onShiftDrop?: (drop: ShiftDrop) => void;
};

/** Scrolls horizontally inside its own container; the sticky first column stays put. */
export default function RotaGrid({
  days, view, today, timezone, staff, shifts, leave, jobRoles, canEdit, onCellClick, onShiftClick, onShiftDrop,
}: RotaGridProps) {
  const model = useMemo(
    () => buildGridModel({ days, staff, shifts, leave, timezone, canEdit }),
    [days, staff, shifts, leave, timezone, canEdit],
  );
  const roleById = useMemo(() => Object.fromEntries(jobRoles.map((r) => [r.id, r])), [jobRoles]);
  // Saturdays and Sundays get a quieter column tint (plain calendar days, no timezone involved).
  const weekends = useMemo(
    () => new Set(days.filter((d) => moment.utc(d, "YYYY-MM-DD", true).isoWeekday() >= 6)),
    [days],
  );
  // Stable identities so memoised rows do not re-render when the parent re-creates handlers.
  const cellRef = useRef(onCellClick);
  const shiftRef = useRef(onShiftClick);
  cellRef.current = onCellClick;
  shiftRef.current = onShiftClick;
  const cellStable = useCallback((staffId: string, date: string) => cellRef.current?.(staffId, date), []);
  const shiftStable = useCallback((shift: RotaShift) => shiftRef.current?.(shift), []);
  const compact = view === "month";
  const dnd = !!onShiftDrop && canEdit && view === "week";
  const dropRef = useRef(onShiftDrop);
  dropRef.current = onShiftDrop;
  const dropStable = useCallback((d: ShiftDrop) => dropRef.current?.(d), []);

  if (model.rows.length === 0) {
    return (
      <div className="flex flex-col items-center gap-3 px-5 py-14 text-center">
        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-surface text-fg-muted">
          <FiUsers aria-hidden="true" size={20} />
        </span>
        <div>
          <p className="text-sm font-semibold text-fg">No staff at this location yet.</p>
          <p className="mt-1 text-sm text-fg-muted">
            {canEdit ? "Add people to this location to start building its rota." : "Check back once your manager has set up the team."}
          </p>
        </div>
        {canEdit && (
          <Link
            href="/rota/staff"
            className="inline-flex h-10 items-center rounded-xl border border-line px-4 text-sm font-semibold text-fg no-underline transition hover:bg-hover"
          >
            Go to Staff
          </Link>
        )}
      </div>
    );
  }

  const grid = (
    <div data-testid="rota-grid" className="max-w-full overflow-x-auto">
      {/* Fixed layout: every day column gets the same width, whatever its cards hold. */}
      <table
        className="w-full table-fixed border-separate border-spacing-0 text-sm"
        style={{ minWidth: `${13 + days.length * (compact ? 6 : 8.5)}rem` }}
      >
        <thead>
          <tr>
            <th scope="col" className="sticky left-0 z-20 w-[8.5rem] border-b border-line bg-panel px-3 py-2 text-left align-middle sm:w-[13rem] sm:px-4">
              <span className="text-xs font-semibold uppercase tracking-wide text-fg-muted">Team</span>
              <span className="ml-2 text-xs font-normal text-fg-subtle">
                {model.rows.length} {model.rows.length === 1 ? "person" : "people"}
              </span>
            </th>
            {days.map((d) => (
              <DayHeader
                key={d}
                date={d}
                today={d === today}
                weekend={weekends.has(d)}
                compact={compact}
                hours={model.dayHours[d] ?? 0}
              />
            ))}
          </tr>
        </thead>
        <tbody>
          {model.rows.map((row) => (
            <RotaRow
              key={row.staffId}
              row={row}
              today={today}
              weekends={weekends}
              timezone={timezone}
              compact={compact}
              canEdit={canEdit}
              jobRoles={roleById}
              dnd={dnd}
              onCellClick={onCellClick ? cellStable : undefined}
              onShiftClick={onShiftClick ? shiftStable : undefined}
            />
          ))}
        </tbody>
      </table>
    </div>
  );

  return dnd ? (
    <ShiftDndProvider onDrop={dropStable} timezone={timezone} jobRoles={roleById}>
      {grid}
    </ShiftDndProvider>
  ) : (
    grid
  );
}
