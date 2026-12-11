import type { RotaJobRole } from "../../../models";
import { shiftHours, shiftLabel, shiftLocalDate } from "../../../utils/rota/grid";
import { formatDate } from "../leave/leave.logic";
import { splitNextShift, type OwnShift } from "./me.logic";

type Props = {
  shifts: OwnShift[];
  jobRoles: RotaJobRole[];
  /** Name the location when the person works at more than one. */
  showLocation: boolean;
  isLoading: boolean;
  error: boolean;
  onRetry: () => void;
};

function Row({ item, jobRoles, showLocation }: { item: OwnShift; jobRoles: RotaJobRole[]; showLocation: boolean }) {
  const { shift, location } = item;
  const tz = location.timezone;
  const role = jobRoles.find((r) => r.id === shift.jobRoleId);
  const hours = shiftHours(shift.startAt, shift.endAt, shift.breakMinutes);
  return (
    <div className="flex min-w-0 items-stretch gap-3">
      <span
        aria-hidden
        className="w-1.5 shrink-0 rounded-full bg-main-color"
        style={role ? { backgroundColor: role.colour } : undefined}
      />
      <div className="min-w-0">
        <p className="truncate text-sm font-semibold text-fg">{formatDate(shiftLocalDate(shift.startAt, tz))}</p>
        <p className="text-sm text-fg-muted">
          {shiftLabel(shift.startAt, shift.endAt, tz)} · {Math.round(hours * 100) / 100}h
        </p>
        {(role || showLocation) && (
          <p className="truncate text-xs text-fg-subtle">
            {[role?.name, showLocation ? location.name : null].filter(Boolean).join(" · ")}
          </p>
        )}
        {shift.note && <p className="break-words text-xs text-fg-muted">{shift.note}</p>}
      </div>
    </div>
  );
}

export default function UpcomingShifts({ shifts, jobRoles, showLocation, isLoading, error, onRetry }: Props) {
  const { next, rest } = splitNextShift(shifts);
  return (
    <section aria-label="My shifts" className="flex flex-col gap-3">
      <h2 className="text-xs font-semibold uppercase tracking-wide text-fg-subtle">Next shift</h2>
      {error ? (
        <div role="alert" className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-panel p-4 text-sm text-rose-500">
          <span>Could not load your shifts.</span>
          <button type="button" className="min-h-[44px] rounded-full border border-line px-4 text-fg-muted" onClick={onRetry}>
            Retry
          </button>
        </div>
      ) : isLoading ? (
        <p className="rounded-2xl border border-line bg-panel p-4 text-sm text-fg-muted">Loading…</p>
      ) : !next ? (
        <p className="rounded-2xl border border-line bg-panel p-4 text-sm text-fg-muted">
          No shifts in the next 28 days.
        </p>
      ) : (
        <>
          <div className="rounded-2xl border border-line bg-panel p-4">
            <Row item={next} jobRoles={jobRoles} showLocation={showLocation} />
          </div>
          {rest.length > 0 && (
            <>
              <h3 className="text-xs font-semibold uppercase tracking-wide text-fg-subtle">After that</h3>
              <ul className="flex flex-col gap-2">
                {rest.map((s) => (
                  <li key={s.shift.id} className="rounded-2xl border border-line bg-panel p-3">
                    <Row item={s} jobRoles={jobRoles} showLocation={showLocation} />
                  </li>
                ))}
              </ul>
            </>
          )}
        </>
      )}
    </section>
  );
}
