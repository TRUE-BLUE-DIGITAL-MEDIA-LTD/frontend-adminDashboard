import moment from "moment-timezone";
import type { DateStr, LeaveDay, RotaLeave, RotaLocation, RotaShift } from "../../../models";
import { formatDays } from "../../../utils/rota/format";

export type OwnShift = { shift: RotaShift; location: RotaLocation };

/** How many days ahead the home page looks, today included. */
export const UPCOMING_DAYS = 28;

/** Today's date in an IANA zone (UTC when missing or invalid). */
export function todayIn(timezone: string | undefined, now: Date = new Date()): DateStr {
  const zone = timezone && moment.tz.zone(timezone) ? timezone : "UTC";
  return moment.tz(now, zone).format("YYYY-MM-DD");
}

/** Today as a UTC calendar day: leave dates and the server's cancel cut-off are UTC, not location time. */
export function utcToday(now: Date = new Date()): DateStr {
  return now.toISOString().slice(0, 10);
}

/** Date `days` after `date` (plain calendar maths). */
export function addDays(date: DateStr, days: number): DateStr {
  return moment.utc(date, "YYYY-MM-DD").add(days, "days").format("YYYY-MM-DD");
}

/** The viewer's own shifts across locations, soonest first; finished shifts are dropped. */
export function mergeOwnShifts(
  perLocation: { location: RotaLocation; shifts: RotaShift[] }[],
  staffId: string,
  nowIso: string,
): OwnShift[] {
  const now = Date.parse(nowIso);
  const out: OwnShift[] = [];
  for (const { location, shifts } of perLocation) {
    for (const shift of shifts) {
      if (shift.staffId !== staffId || shift.published !== true) continue; // managers also receive drafts
      if (Date.parse(shift.endAt) <= now) continue;
      out.push({ shift, location });
    }
  }
  return out.sort((a, b) => a.shift.startAt.localeCompare(b.shift.startAt) || a.shift.id.localeCompare(b.shift.id));
}

export function splitNextShift<T>(items: T[]): { next: T | null; rest: T[] } {
  return { next: items[0] ?? null, rest: items.slice(1) };
}

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

export type LeaveMonth = { key: string; label: string; items: RotaLeave[] };

/** By the month the leave starts in, months and rows in date order. */
export function groupLeaveByMonth(records: RotaLeave[]): LeaveMonth[] {
  const sorted = [...records].sort((a, b) => a.startDate.localeCompare(b.startDate) || a.id.localeCompare(b.id));
  const groups = new Map<string, LeaveMonth>();
  for (const r of sorted) {
    const key = r.startDate.slice(0, 7);
    let g = groups.get(key);
    if (!g) {
      const [y, m] = key.split("-").map(Number);
      g = { key, label: `${MONTHS[m - 1] ?? key} ${y}`, items: [] };
      groups.set(key, g);
    }
    g.items.push(r);
  }
  return [...groups.values()];
}

/** Mirrors the server: any own request still undecided, or approved holiday not yet started. */
export function canCancel(leave: Pick<RotaLeave, "type" | "status" | "startDate">, todayIso: DateStr): boolean {
  if (leave.status === "requested") return true;
  return leave.type === "holiday" && leave.status === "approved" && leave.startDate > todayIso;
}

/** "1 working day", "1½ working days", "½ working day". */
export function dayCountLabel(total: number): string {
  return `${formatDays(total)} working ${total <= 1 ? "day" : "days"}`;
}

export function exceedsBalance(total: number, remaining: number | null | undefined): boolean {
  return typeof remaining === "number" && total > remaining;
}

/** Per-year check: each year's counted days against that year's remaining. Unknown (null/missing) years are never flagged. */
export function exceedsBalanceByYear(
  days: Pick<LeaveDay, "year" | "amount">[],
  remainingByYear: Record<number, number | null | undefined>,
): boolean {
  const sums = new Map<number, number>();
  for (const d of days) sums.set(d.year, (sums.get(d.year) ?? 0) + d.amount);
  for (const [year, sum] of sums) if (exceedsBalance(sum, remainingByYear[year])) return true;
  return false;
}

/** Leave still in play (requested or approved): what the other year's tab counts. */
export function activeLeaveCount(records: Pick<RotaLeave, "status">[] | undefined): number {
  return (records ?? []).filter((r) => r.status === "requested" || r.status === "approved").length;
}

export const STATUS_LABEL: Record<RotaLeave["status"], string> = {
  requested: "Requested",
  approved: "Approved",
  denied: "Denied",
  cancelled: "Cancelled",
};

export const STATUS_CLASS: Record<RotaLeave["status"], string> = {
  requested: "bg-amber-500/15 text-amber-800 dark:text-amber-500",
  approved: "bg-emerald-500/15 text-emerald-500",
  denied: "bg-rose-500/15 text-rose-500",
  cancelled: "bg-hover text-fg-muted",
};
