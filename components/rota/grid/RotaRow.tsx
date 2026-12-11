import type { RotaJobRole, RotaShift } from "../../../models/rota.model";
import { formatHours, initials, type RowModel } from "./gridModel";
import LeaveBlock from "./LeaveBlock";
import ShiftCard from "./ShiftCard";

export type RotaRowProps = {
  row: RowModel;
  today: string;
  timezone: string;
  compact: boolean;
  canEdit: boolean;
  jobRoles: Record<string, RotaJobRole>;
  onCellClick?: (staffId: string, date: string) => void;
  onShiftClick?: (shift: RotaShift) => void;
};

// Diagonal hatching from the current text colour (no hex); faded by the overlay's opacity.
const HATCH =
  "pointer-events-none absolute inset-0 text-fg-muted opacity-20 bg-[repeating-linear-gradient(135deg,currentColor_0,currentColor_1px,transparent_1px,transparent_7px)]";

function Avatar({ name, image }: { name: string; image: string }) {
  if (image) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={image} alt="" className="h-8 w-8 shrink-0 rounded-full object-cover" />;
  }
  return (
    <span
      aria-hidden="true"
      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-main-color/15 text-xs font-semibold text-main-color"
    >
      {initials(name)}
    </span>
  );
}

export default function RotaRow({
  row, today, timezone, compact, canEdit, jobRoles, onCellClick, onShiftClick,
}: RotaRowProps) {
  return (
    <tr data-staff-row={row.staffId}>
      <th
        scope="row"
        className="sticky left-0 z-10 min-w-[10rem] max-w-[13rem] border-b border-line bg-panel px-3 py-2 text-left font-normal"
      >
        <div className="flex items-center gap-2">
          <Avatar name={row.name} image={row.image} />
          <div className="min-w-0">
            <div className="truncate text-sm font-semibold text-fg">{row.name}</div>
            <div className="text-xs text-fg-muted">
              <span data-testid={`total-${row.staffId}`}>{formatHours(row.totalHours)}</span>
              {" · "}
              <span data-testid={`count-${row.staffId}`}>
                {row.shiftCount} {row.shiftCount === 1 ? "shift" : "shifts"}
              </span>
            </div>
          </div>
        </div>
      </th>
      {row.cells.map((cell) => {
        const isToday = cell.date === today;
        const { full, am, pm } = cell.leave;
        const hasLeave = !!(full || am || pm);
        return (
          <td
            key={cell.date}
            data-staff={row.staffId}
            data-date={cell.date}
            data-today={isToday ? "true" : undefined}
            data-nonworking={cell.nonWorking ? "true" : undefined}
            onClick={onCellClick ? () => onCellClick(row.staffId, cell.date) : undefined}
            className={`relative h-20 border-b border-l border-line p-1 align-top ${
              isToday ? "bg-main-color/5" : ""
            } ${onCellClick ? "cursor-pointer hover:bg-hover" : ""}`}
          >
            {cell.nonWorking && <span aria-hidden="true" className={HATCH} />}
            <div className="relative flex h-full flex-col gap-1">
              {hasLeave && (
                <div className="flex flex-1 flex-col gap-0.5">
                  {full && <LeaveBlock entry={full} compact={compact} />}
                  {am && <LeaveBlock entry={am} compact={compact} />}
                  {pm && <LeaveBlock entry={pm} compact={compact} />}
                </div>
              )}
              {cell.shifts.map((shift) => (
                <ShiftCard
                  key={shift.id}
                  shift={shift}
                  timezone={timezone}
                  jobRole={shift.jobRoleId ? jobRoles[shift.jobRoleId] : undefined}
                  compact={compact}
                  canEdit={canEdit}
                  onClick={onShiftClick}
                />
              ))}
            </div>
          </td>
        );
      })}
    </tr>
  );
}
