import moment from "moment-timezone";
import type { RotaShift } from "../../models/rota.model";

const DATE_FMT = "YYYY-MM-DD";

// All date-only maths runs in UTC so the browser timezone never leaks in.
function utcDate(date: string) {
  return moment.utc(date, DATE_FMT, true);
}

/** 7 YYYY-MM-DD strings starting at `weekStart` (a Monday). */
export function weekDays(weekStart: string): string[] {
  const start = utcDate(weekStart);
  return Array.from({ length: 7 }, (_, i) =>
    start.clone().add(i, "days").format(DATE_FMT),
  );
}

/** Every date of a YYYY-MM month. */
export function monthDays(month: string): string[] {
  const start = moment.utc(month, "YYYY-MM", true);
  const count = start.daysInMonth();
  return Array.from({ length: count }, (_, i) =>
    start.clone().add(i, "days").format(DATE_FMT),
  );
}

/** The Monday on or before `date`. */
export function mondayOf(date: string): string {
  const d = utcDate(date);
  return d.clone().subtract((d.isoWeekday() + 6) % 7, "days").format(DATE_FMT);
}

/** The local calendar date (in `timezone`) of the shift's start: the grid cell it belongs to. */
export function shiftLocalDate(startAtIso: string, timezone: string): string {
  return moment.tz(startAtIso, timezone).format(DATE_FMT);
}

function clock(iso: string, timezone: string): string {
  const m = moment.tz(iso, timezone);
  const h = m.hours() % 12 === 0 ? 12 : m.hours() % 12;
  const mins = m.minutes();
  const suffix = m.hours() < 12 ? "am" : "pm";
  return `${h}${mins ? `:${String(mins).padStart(2, "0")}` : ""}${suffix}`;
}

/** e.g. "9pm – 5am", "8:30am – 5pm". */
export function shiftLabel(
  startAtIso: string,
  endAtIso: string,
  timezone: string,
): string {
  return `${clock(startAtIso, timezone)} – ${clock(endAtIso, timezone)}`;
}

/** Paid hours: duration minus the break. */
export function shiftHours(
  startAtIso: string,
  endAtIso: string,
  breakMinutes: number,
): number {
  const minutes = moment(endAtIso).diff(moment(startAtIso), "minutes");
  return (minutes - breakMinutes) / 60;
}

/** Local wall clock date + HH:mm in `timezone` to a UTC ISO string. */
export function localToIso(
  date: string,
  time: string,
  timezone: string,
): string {
  const m = moment.tz(`${date} ${time}`, "YYYY-MM-DD HH:mm", true, timezone);
  if (!m.isValid()) throw new Error("Invalid date or time");
  return m.toISOString();
}

/** shifts bucketed as [staffId][localDate], each cell sorted by start time. */
export function groupShifts(
  shifts: RotaShift[],
  timezone: string,
): Record<string, Record<string, RotaShift[]>> {
  const out: Record<string, Record<string, RotaShift[]>> = {};
  for (const shift of shifts) {
    const date = shiftLocalDate(shift.startAt, timezone);
    const byDate = (out[shift.staffId] ??= {});
    (byDate[date] ??= []).push(shift);
  }
  for (const byDate of Object.values(out)) {
    for (const list of Object.values(byDate)) {
      list.sort((a, b) => a.startAt.localeCompare(b.startAt));
    }
  }
  return out;
}

/**
 * Previous grid data may stand in while the next period loads only inside the
 * same location; another location's shifts must never render under new staff.
 */
export function keepPreviousFor(
  prev: { locationId: string } | undefined,
  next: { locationId: string },
): boolean {
  return !!prev && prev.locationId === next.locationId;
}
