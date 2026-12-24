import type { ReactNode } from "react";
import type {
  AttendanceDay,
  AttendanceDayRow,
  AttendanceFlag,
  AttendanceSource,
  AttendanceView,
  GeoPoint,
} from "../../../models";
import {
  FLAG_LABEL,
  flagTone,
  formatAccuracy,
  formatBreak,
  formatClocked,
  formatDistance,
  mapUrl,
  timeIn,
  type FlagTone,
} from "./attendance.logic";

type Props = {
  day: AttendanceDay | undefined;
  /** IANA zone of the viewed location; every time in the table is shown in it. */
  timezone: string;
  isLoading: boolean;
  onSelect: (row: AttendanceDayRow) => void;
};

const TONE_CLASS: Record<FlagTone, string> = {
  warn: "bg-amber-500/15 text-amber-800 dark:text-amber-500",
  bad: "bg-rose-500/15 text-rose-500",
  muted: "bg-hover text-fg-muted",
};

// Flags sit beside the value they describe; anything else goes beside the name.
const IN_FLAGS: AttendanceFlag[] = ["late"];
const OUT_FLAGS: AttendanceFlag[] = ["early_finish", "on_break", "no_clock_out"];
const OWN_PLACE: AttendanceFlag[] = [...IN_FLAGS, ...OUT_FLAGS, "not_clocked_in"];

/** A person can have several rows on one day (two shifts, or a shift and an unscheduled record). */
export function rowKey(row: AttendanceDayRow): string {
  return `${row.staffId}:${row.shift?.id ?? row.records[0]?.id ?? "none"}`;
}

function Chip({ flag }: { flag: AttendanceFlag }) {
  return (
    <span
      data-flag={flag}
      className={`whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-semibold ${TONE_CLASS[flagTone(flag)]}`}
    >
      {FLAG_LABEL[flag]}
    </span>
  );
}

function Chips({ flags }: { flags: AttendanceFlag[] }) {
  return (
    <>
      {flags.map((f) => (
        <Chip key={f} flag={f} />
      ))}
    </>
  );
}

/** One end of a record in the Location column: a map link, or why there is no position. */
function End({
  label,
  point,
  source,
  offSite,
  distance,
}: {
  label: "in" | "out";
  point: GeoPoint | null;
  source: AttendanceSource | null;
  offSite?: boolean;
  distance?: number | null;
}) {
  if (!point) {
    return <span>{`${label} ${source === "manager" ? "entered by manager" : "no location"}`}</span>;
  }
  return (
    <>
    <a
      href={mapUrl(point)}
      target="_blank"
      rel="noopener noreferrer"
      title="Open in Google Maps"
      className="font-medium text-main-color hover:underline"
      onClick={(e) => e.stopPropagation()}
    >
      {`${label} ${formatAccuracy(point)}`}
    </a>
    {offSite && (
      <span
        data-flag="off_site"
        title="Outside the location's attendance area"
        className={`whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-semibold ${TONE_CLASS.warn}`}
      >
        {`Off-site${typeof distance === "number" ? ` · ${formatDistance(distance)}` : ""}`}
      </span>
    )}
    </>
  );
}

const line = "flex min-h-6 flex-wrap items-center gap-1.5";
const cellClass = "px-3 py-3 align-top";

function Row({ row, timezone, onSelect }: { row: AttendanceDayRow; timezone: string; onSelect: Props["onSelect"] }) {
  const { records, flags } = row;
  const missing = records.length === 0 && flags.includes("not_clocked_in");
  const last = records.length - 1;
  // "No clock-out" belongs to the record that is still open; "Early finish" to the last one.
  const openIndex = records.findIndex((r) => !r.clockOutAt);
  const outFlagsAt = (i: number) =>
    flags.filter((f) => OUT_FLAGS.includes(f) && i === (f === "no_clock_out" && openIndex >= 0 ? openIndex : last));
  const inFlagsAt = (i: number) => (i === 0 ? flags.filter((f) => IN_FLAGS.includes(f)) : []);

  const perRecord = (col: string, render: (r: AttendanceView, i: number) => ReactNode, extra = "") => (
    <td data-col={col} className={`${cellClass} ${extra}`}>
      {records.length === 0 ? (
        <span className="text-fg-subtle">—</span>
      ) : (
        <div className="flex flex-col gap-1">
          {records.map((r, i) => (
            <div key={r.id} className={line}>
              {render(r, i)}
            </div>
          ))}
        </div>
      )}
    </td>
  );

  return (
    <tr
      data-staff={row.staffId}
      onClick={() => onSelect(row)}
      className="cursor-pointer border-b border-line transition hover:bg-hover"
    >
      <td data-col="name" className="px-5 py-3 align-top">
        <div className={line}>
          <button
            type="button"
            className="rounded text-left font-medium text-fg hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-main-color"
            onClick={(e) => {
              e.stopPropagation();
              onSelect(row);
            }}
          >
            {row.name}
          </button>
          <Chips flags={flags.filter((f) => !OWN_PLACE.includes(f))} />
        </div>
      </td>
      <td data-col="shift" className={`${cellClass} whitespace-nowrap tabular-nums text-fg-muted`}>
        {row.shift ? `${timeIn(row.shift.startAt, timezone)}–${timeIn(row.shift.endAt, timezone)}` : "Unscheduled"}
      </td>
      {missing ? (
        <td data-col="status" colSpan={2} className={cellClass}>
          <Chip flag="not_clocked_in" />
        </td>
      ) : (
        <>
          {perRecord(
            "in",
            (r, i) => (
              <>
                <span data-record={r.id}>{timeIn(r.clockInAt, timezone)}</span>
                <Chips flags={inFlagsAt(i)} />
              </>
            ),
            "tabular-nums text-fg",
          )}
          {perRecord(
            "out",
            (r, i) => (
              <>
                <span data-record={r.id}>{r.clockOutAt ? timeIn(r.clockOutAt, timezone) : "—"}</span>
                <Chips flags={outFlagsAt(i)} />
              </>
            ),
            "tabular-nums text-fg",
          )}
        </>
      )}
      <td data-col="clocked" className={`${cellClass} whitespace-nowrap tabular-nums text-fg-muted`}>
        {formatClocked(row.clockedMinutes)}
      </td>
      <td data-col="break" className={`${cellClass} whitespace-nowrap tabular-nums text-fg-muted`}>
        {row.breakMinutes ? formatBreak(row.breakMinutes) : "—"}
        {row.shift?.breakMinutes ? (
          <span className="text-fg-subtle">{` / ${formatBreak(row.shift.breakMinutes)} planned`}</span>
        ) : null}
      </td>
      <td data-col="location" className={`${cellClass} text-fg-muted`}>
        {records.length > 0 && (
          <div className="flex flex-col gap-1">
            {records.map((r) => (
              <div key={r.id} className={`${line} whitespace-nowrap`}>
                <End
                  label="in"
                  point={r.clockIn}
                  source={r.inSource}
                  offSite={r.inOffSite}
                  distance={r.inDistanceMeters}
                />
                {r.clockOutAt && (
                  <>
                    <span aria-hidden="true">·</span>
                    <End
                      label="out"
                      point={r.clockOut}
                      source={r.outSource}
                      offSite={r.outOffSite}
                      distance={r.outDistanceMeters}
                    />
                  </>
                )}
              </div>
            ))}
          </div>
        )}
      </td>
    </tr>
  );
}

/** One day at one location: scheduled shift beside the clocked times and positions. */
export default function AttendanceDayTable({ day, timezone, isLoading, onSelect }: Props) {
  if (isLoading) {
    return (
      <div className="animate-pulse space-y-3 p-5" aria-busy="true">
        {[...Array(5)].map((_, i) => (
          <div key={i} className="h-10 rounded bg-panel-raised" />
        ))}
      </div>
    );
  }
  const rows = day?.rows ?? [];
  if (rows.length === 0) {
    return <p className="px-5 py-10 text-center text-sm text-fg-subtle">No shifts or attendance on this day</p>;
  }
  return (
    <div className="w-full overflow-x-auto">
      <table className="w-full min-w-[920px] text-left text-sm">
        <thead className="border-b border-line text-[11px] font-semibold uppercase tracking-wider text-fg-subtle">
          <tr>
            <th className="px-5 py-3">Name</th>
            <th className="px-3 py-3">Shift</th>
            <th className="px-3 py-3">In</th>
            <th className="px-3 py-3">Out</th>
            <th className="px-3 py-3">Clocked</th>
            <th className="px-3 py-3">Break</th>
            <th className="px-3 py-3">Location</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <Row key={rowKey(row)} row={row} timezone={timezone} onSelect={onSelect} />
          ))}
        </tbody>
      </table>
    </div>
  );
}
