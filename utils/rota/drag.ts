import moment from "moment-timezone";
import type { RotaShift } from "../../models/rota.model";
import { localToIso } from "./grid";

const DATE_FMT = "YYYY-MM-DD";
const TIME_FMT = "HH:mm";

/**
 * The same wall-clock start and end on `toDate`, in the location's timezone.
 * `fromDate` is the local date the shift is dragged from (its start date); an
 * overnight shift keeps ending the same number of local days after it starts.
 */
export function movedShiftTimes(
  shift: Pick<RotaShift, "startAt" | "endAt">,
  fromDate: string,
  toDate: string,
  timezone: string,
): { startAt: string; endAt: string } {
  const startClock = moment.tz(shift.startAt, timezone).format(TIME_FMT);
  const end = moment.tz(shift.endAt, timezone);
  const endDayOffset = moment
    .utc(end.format(DATE_FMT), DATE_FMT, true)
    .diff(moment.utc(fromDate, DATE_FMT, true), "days");
  const endDate = moment.utc(toDate, DATE_FMT, true).add(endDayOffset, "days").format(DATE_FMT);
  return {
    startAt: localToIso(toDate, startClock, timezone),
    endAt: localToIso(endDate, end.format(TIME_FMT), timezone),
  };
}

export type ShiftMovePatch = { staffId?: string; startAt: string; endAt: string };

/** Pure cache transform for the optimistic move; other shifts keep their identity. */
export function applyMove(shifts: RotaShift[], shiftId: string, patch: ShiftMovePatch): RotaShift[] {
  if (!shifts.some((s) => s.id === shiftId)) return shifts;
  return shifts
    .map((s) =>
      s.id === shiftId
        ? { ...s, ...(patch.staffId ? { staffId: patch.staffId } : {}), startAt: patch.startAt, endAt: patch.endAt }
        : s,
    )
    .sort((x, y) => x.startAt.localeCompare(y.startAt));
}

/** A person can take a shift only when they hold its role; role-less shifts go anywhere. */
export function canDropOn(
  shift: Pick<RotaShift, "jobRoleId">,
  staffProfile: { jobRoleIds?: string[] },
): boolean {
  if (!shift.jobRoleId) return true;
  // Unknown roles (reduced profile shape): let the server decide.
  if (!staffProfile.jobRoleIds) return true;
  return staffProfile.jobRoleIds.includes(shift.jobRoleId);
}

export type ShiftOriginal = { id: string; staffId: string; startAt: string; endAt: string };

/**
 * Undo ONE optimistic move: re-apply that shift's original person and times and
 * leave every other shift (including other in-flight moves) as it is.
 */
export function revertMove(shifts: RotaShift[], original: ShiftOriginal): RotaShift[] {
  if (!shifts.some((s) => s.id === original.id)) return shifts;
  return shifts
    .map((s) =>
      s.id === original.id
        ? { ...s, staffId: original.staffId, startAt: original.startAt, endAt: original.endAt }
        : s,
    )
    .sort((x, y) => x.startAt.localeCompare(y.startAt));
}
