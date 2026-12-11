import moment from "moment-timezone";
import type {
  CalendarEntry,
  ReducedStaffListItem,
  RotaShift,
  StaffListItem,
} from "../../../models/rota.model";
import { groupShifts, shiftHours } from "../../../utils/rota/grid";

export type GridStaffInput = StaffListItem | ReducedStaffListItem;

export type LeaveCell = {
  full?: CalendarEntry;
  am?: CalendarEntry;
  pm?: CalendarEntry;
};

export type CellModel = {
  date: string;
  shifts: RotaShift[];
  leave: LeaveCell;
  nonWorking: boolean;
};

export type RowModel = {
  staffId: string;
  name: string;
  image: string;
  sortOrder: number;
  /** Roles the person may work (manager shape only); drives drop refusal. */
  jobRoleIds?: string[];
  defaultJobRoleId: string | null;
  totalHours: number;
  shiftCount: number;
  cells: CellModel[];
};

export type GridModel = {
  rows: RowModel[];
  /** Total paid hours per day across all rows. */
  dayHours: Record<string, number>;
};

/** "7h", "7.5h", "7.25h". */
export function formatHours(hours: number): string {
  const rounded = Math.round(hours * 100) / 100;
  return `${rounded}h`;
}

const dayLabels = new Map<string, string>();
/** "Monday 7 Dec" (cached; dates are plain calendar days). */
export function dayLabel(date: string): string {
  let v = dayLabels.get(date);
  if (!v) {
    v = moment.utc(date, "YYYY-MM-DD", true).format("dddd D MMM");
    dayLabels.set(date, v);
  }
  return v;
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  const letters = parts.length === 1 ? parts[0].slice(0, 2) : parts[0][0] + parts[parts.length - 1][0];
  return letters.toUpperCase();
}

/** Monday = index 0, matching StaffProfile.workingDays. */
export function isNonWorkingDay(date: string, workingDays: boolean[] | undefined): boolean {
  if (!workingDays || workingDays.length !== 7) return false;
  const idx = (moment.utc(date, "YYYY-MM-DD", true).isoWeekday() + 6) % 7;
  return workingDays[idx] === false;
}

function placeLeave(entries: CalendarEntry[]): Record<string, Record<string, LeaveCell>> {
  const out: Record<string, Record<string, LeaveCell>> = {};
  for (const e of entries) {
    const cell = ((out[e.staffId] ??= {})[e.date] ??= {});
    cell[e.half] = e;
  }
  return out;
}

export function buildGridModel(args: {
  days: string[];
  staff: GridStaffInput[];
  shifts: RotaShift[];
  leave: CalendarEntry[];
  timezone: string;
  canEdit: boolean;
}): GridModel {
  const { days, staff, leave, timezone, canEdit } = args;
  // Drafts only exist for managers; never count or show them otherwise.
  const shifts = canEdit ? args.shifts : args.shifts.filter((s) => s.published);
  const byStaff = groupShifts(shifts, timezone);
  const leaveBy = placeLeave(leave);
  const dayHours: Record<string, number> = Object.fromEntries(days.map((d) => [d, 0]));

  const rows: RowModel[] = staff
    .filter((s) => !("isArchived" in s.profile && s.profile.isArchived))
    .map((s) => {
      const id = s.profile.id;
      const workingDays = "workingDays" in s.profile ? s.profile.workingDays : undefined;
      let totalHours = 0;
      let shiftCount = 0;
      const cells: CellModel[] = days.map((date) => {
        const list = byStaff[id]?.[date] ?? [];
        for (const sh of list) {
          const h = shiftHours(sh.startAt, sh.endAt, sh.breakMinutes);
          totalHours += h;
          shiftCount += 1;
          dayHours[date] += h;
        }
        return {
          date,
          shifts: list,
          leave: leaveBy[id]?.[date] ?? {},
          nonWorking: isNonWorkingDay(date, workingDays),
        };
      });
      return {
        staffId: id,
        name: s.user.name,
        image: s.user.image,
        sortOrder: s.profile.sortOrder,
        jobRoleIds: "jobRoleIds" in s.profile ? s.profile.jobRoleIds : undefined,
        defaultJobRoleId: s.profile.defaultJobRoleId,
        totalHours,
        shiftCount,
        cells,
      };
    })
    .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));
  return { rows, dayHours };
}
