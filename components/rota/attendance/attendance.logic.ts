import moment from "moment-timezone";
import type { AttendanceFlag, DateStr, GeoPoint } from "../../../models";

export const FLAG_LABEL: Record<AttendanceFlag, string> = {
  late: "Late",
  early_finish: "Early finish",
  on_break: "On break",
  no_clock_out: "No clock-out",
  unscheduled: "Unscheduled",
  manager_entered: "Entered by manager",
  edited: "Edited",
  not_clocked_in: "Not clocked in",
};

export type FlagTone = "warn" | "bad" | "muted";

const FLAG_TONE: Record<AttendanceFlag, FlagTone> = {
  late: "warn",
  early_finish: "warn",
  on_break: "muted",
  no_clock_out: "bad",
  not_clocked_in: "bad",
  unscheduled: "muted",
  manager_entered: "muted",
  edited: "muted",
};

/** warn = off schedule, bad = something is missing, muted = information only. */
export function flagTone(flag: AttendanceFlag): FlagTone {
  return FLAG_TONE[flag] ?? "muted";
}

/** 487 -> "8h 07m"; null -> "—". */
export function formatClocked(minutes: number | null): string {
  if (minutes === null || minutes === undefined || !Number.isFinite(minutes)) return "—";
  const total = Math.max(0, Math.round(minutes));
  const hours = Math.floor(total / 60);
  return `${hours}h ${String(total % 60).padStart(2, "0")}m`;
}

/** 45 -> "45m"; 75 -> "1h 15m". */
export function formatBreak(minutes: number): string {
  return minutes < 60 ? `${minutes}m` : formatClocked(minutes);
}

/** "±12 m"; from 1000 m (after rounding) "±1.2 km"; null -> "no location". */
export function formatAccuracy(p: GeoPoint | null): string {
  if (!p || !Number.isFinite(p.accuracyMeters)) return "no location";
  const metres = Math.max(0, Math.round(p.accuracyMeters));
  if (metres >= 1000) return `±${(metres / 1000).toFixed(1)} km`;
  return `±${metres} m`;
}

export function mapUrl(p: GeoPoint): string {
  return `https://www.google.com/maps?q=${p.latitude},${p.longitude}`;
}

/** 850 -> "850 m"; 1234 -> "1.2 km". */
export function formatDistance(metres: number): string {
  const m = Math.max(0, Math.round(metres));
  return m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${m} m`;
}

export const DEFAULT_RADIUS_METERS = 200;
export const MIN_RADIUS_METERS = 50;
export const MAX_RADIUS_METERS = 5000;

const NUM = "(-?\\d{1,3}(?:\\.\\d+)?)";
const PIN_PATTERNS = [
  new RegExp(`!3d${NUM}!4d${NUM}`), // Google Maps place link: the pin itself
  new RegExp(`[?&](?:q|query|ll)=${NUM}(?:,|%2C)\\s*${NUM}`, "i"),
  new RegExp(`@${NUM},${NUM}`), // Google Maps link: the map centre
  new RegExp(`^\\s*${NUM}\\s*[,\\s]\\s*${NUM}\\s*$`), // "13.7563, 100.5018"
];

/** Reads "lat, lng" or a pasted Google Maps link. Null when no valid position is found. */
export function parseLatLng(text: string): { latitude: number; longitude: number } | null {
  for (const pattern of PIN_PATTERNS) {
    const m = pattern.exec(text ?? "");
    if (!m) continue;
    const latitude = Number(m[1]);
    const longitude = Number(m[2]);
    if (Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180) return { latitude, longitude };
  }
  return null;
}

function zoneOf(timezone: string | undefined): string {
  return timezone && moment.tz.zone(timezone) ? timezone : "UTC";
}

/** "08:57" for the instant in that IANA zone (UTC when the zone is unknown). */
export function timeIn(iso: string, timezone: string): string {
  return moment.tz(iso, zoneOf(timezone)).format("HH:mm");
}

/** The last `n` UTC days, today included; matches the server's inclusive from/to. */
export function lastDays(n: number, today: Date): { from: DateStr; to: DateStr } {
  const to = today.toISOString().slice(0, 10);
  return { from: shiftDate(to, -(Math.max(1, Math.floor(n)) - 1)), to };
}

/** Date `days` after `date` (plain calendar maths). */
export function shiftDate(date: DateStr, days: number): DateStr {
  return moment.utc(date, "YYYY-MM-DD", true).add(days, "days").format("YYYY-MM-DD");
}

/** "HH:mm" on `date` in the zone -> ISO UTC instant. Throws when the date or time cannot be read. */
export function localInputToIso(date: DateStr, time: string, timezone: string): string {
  const local = moment.tz(`${date} ${time}`, "YYYY-MM-DD HH:mm", true, zoneOf(timezone));
  if (!local.isValid()) throw new Error("Enter the time as HH:mm");
  return local.toISOString();
}
