import moment from "moment-timezone";
import type { RotaLocation, RotaMe } from "../../../models/rota.model";
import { mondayOf, monthDays, weekDays } from "../../../utils/rota/grid";

export { keepPreviousFor } from "../../../utils/rota/grid";

export type GridView = "week" | "month";

export type GridState = {
  locationId: string | null;
  location: RotaLocation | null;
  view: GridView;
  /** Anchor date (YYYY-MM-DD) inside the displayed week or month. */
  date: string;
  /** Today in the LOCATION's timezone. */
  today: string;
  timezone: string;
  days: string[];
  from: string;
  to: string;
};

const DATE_FMT = "YYYY-MM-DD";
const FALLBACK_TZ = "UTC";

function first(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}

export function isValidDate(value: string | undefined): value is string {
  return !!value && moment.utc(value, DATE_FMT, true).isValid();
}

export function isValidTimezone(tz: string | undefined): tz is string {
  return !!tz && !!moment.tz.zone(tz);
}

/** Today's calendar date in `timezone`; never reads the browser zone. */
export function todayIn(timezone: string, now: Date): string {
  return moment.tz(now, isValidTimezone(timezone) ? timezone : FALLBACK_TZ).format(DATE_FMT);
}

/**
 * Turns the (untrusted) URL query into a complete, valid grid state.
 * Missing or invalid values fall back to: first visible location, week, today there.
 */
export function parseGridState(
  query: Record<string, string | string[] | undefined>,
  locations: RotaLocation[],
  now: Date,
): GridState {
  const wanted = first(query.location);
  const location = locations.find((l) => l.id === wanted) ?? locations[0] ?? null;
  const timezone = isValidTimezone(location?.timezone) ? location!.timezone : FALLBACK_TZ;
  const today = todayIn(timezone, now);
  const rawView = first(query.view);
  const view: GridView = rawView === "month" ? "month" : "week";
  const rawDate = first(query.date);
  const date = isValidDate(rawDate) ? rawDate : today;

  const days =
    view === "week"
      ? weekDays(mondayOf(date))
      : monthDays(moment.utc(date, DATE_FMT, true).format("YYYY-MM"));
  return {
    locationId: location?.id ?? null,
    location,
    view,
    date,
    today,
    timezone,
    days,
    from: days[0],
    to: days[days.length - 1],
  };
}

/** Previous / next period anchor; months land on the 1st. */
export function stepDate(date: string, view: GridView, dir: -1 | 1): string {
  const d = moment.utc(date, DATE_FMT, true);
  if (view === "week") return d.add(dir * 7, "days").format(DATE_FMT);
  return d.startOf("month").add(dir, "months").format(DATE_FMT);
}

/** "7 – 13 Dec 2026", "28 Dec 2026 – 3 Jan 2027" or "December 2026". */
export function rangeLabel(view: GridView, from: string, to: string): string {
  const a = moment.utc(from, DATE_FMT, true);
  const b = moment.utc(to, DATE_FMT, true);
  if (view === "month") return a.format("MMMM YYYY");
  if (a.year() !== b.year()) return `${a.format("D MMM YYYY")} – ${b.format("D MMM YYYY")}`;
  if (a.month() !== b.month()) return `${a.format("D MMM")} – ${b.format("D MMM YYYY")}`;
  return `${a.format("D")} – ${b.format("D MMM YYYY")}`;
}

/** Query to write back to the URL (only the three controlled keys). */
export function stateToQuery(s: Pick<GridState, "locationId" | "view" | "date">) {
  const q: Record<string, string> = { view: s.view, date: s.date };
  if (s.locationId) q.location = s.locationId;
  return q;
}

/** Rota admins and managers of that location may edit it. */
export function canManageLocation(me: RotaMe | null | undefined, locationId: string | null) {
  if (!me || !locationId) return false;
  if (me.isRotaAdmin || me.level === "admin") return true;
  return me.level === "manager" && !!me.profile?.managedLocationIds.includes(locationId);
}
