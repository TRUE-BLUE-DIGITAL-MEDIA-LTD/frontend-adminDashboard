import type { AttendanceFlag, AttendanceMineRow, RotaLocation } from "../../../models";
import { useMyAttendance } from "../../../react-query/rota";
import { shiftLocalDate } from "../../../utils/rota/grid";
import { FLAG_LABEL, flagTone, formatBreak, formatClocked, lastDays, timeIn, type FlagTone } from "../attendance/attendance.logic";
import { formatDate } from "../leave/leave.logic";
import { ghostBtn } from "../staff/notify";
import { zoneFor } from "./ClockCard";

type Props = { locations: RotaLocation[] };

const DAYS = 14;

const TONE_CLASS: Record<FlagTone, string> = {
  warn: "bg-amber-500/15 text-amber-800 dark:text-amber-500",
  bad: "bg-rose-500/15 text-rose-500",
  muted: "bg-hover text-fg-muted",
};

function Chip({ flag }: { flag: AttendanceFlag }) {
  return (
    <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${TONE_CLASS[flagTone(flag)]}`}>
      {FLAG_LABEL[flag]}
    </span>
  );
}

function clockedMinutes(row: AttendanceMineRow): number | null {
  const { clockInAt, clockOutAt } = row.record;
  if (!clockOutAt) return null;
  return (new Date(clockOutAt).getTime() - new Date(clockInAt).getTime()) / 60000;
}

function Row({ row, locations }: { row: AttendanceMineRow; locations: RotaLocation[] }) {
  const { record } = row;
  const tz = zoneFor(locations, record.locationId);
  return (
    <li className="flex min-w-0 flex-col gap-2 rounded-2xl border border-line bg-panel p-3">
      <div className="flex min-w-0 items-center justify-between gap-2">
        <span className="min-w-0 truncate text-sm font-semibold text-fg">
          {formatDate(shiftLocalDate(record.clockInAt, tz))}
        </span>
        <span className="shrink-0 text-sm text-fg-muted">{formatClocked(clockedMinutes(row))}</span>
      </div>
      <p className="text-sm text-fg-muted">
        In {timeIn(record.clockInAt, tz)} · Out {record.clockOutAt ? timeIn(record.clockOutAt, tz) : "—"}
        {row.breakAfterMinutes ? ` · then ${formatBreak(row.breakAfterMinutes)} break` : ""}
      </p>
      {row.flags.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {row.flags.map((f) => (
            <Chip key={f} flag={f} />
          ))}
        </div>
      )}
    </li>
  );
}

export default function MyAttendance({ locations }: Props) {
  const mine = useMyAttendance(lastDays(DAYS, new Date()));
  const rows = mine.data ?? [];
  return (
    <section aria-label="My attendance" className="flex flex-col gap-3">
      <h2 className="text-xs font-semibold uppercase tracking-wide text-fg-subtle">My attendance · last {DAYS} days</h2>
      {mine.error ? (
        <div role="alert" className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-panel p-4 text-sm text-rose-500">
          <span>Could not load your attendance.</span>
          <button type="button" className={`${ghostBtn} min-h-[44px]`} onClick={() => mine.refetch()}>
            Retry
          </button>
        </div>
      ) : mine.isLoading ? (
        <p className="rounded-2xl border border-line bg-panel p-4 text-sm text-fg-muted">Loading…</p>
      ) : rows.length === 0 ? (
        <p className="rounded-2xl border border-line bg-panel p-4 text-sm text-fg-muted">No attendance yet</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {rows.map((row) => (
            <Row key={row.record.id} row={row} locations={locations} />
          ))}
        </ul>
      )}
    </section>
  );
}
