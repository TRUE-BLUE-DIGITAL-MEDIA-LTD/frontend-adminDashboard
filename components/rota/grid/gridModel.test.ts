import { describe, expect, it } from "vitest";
import type { CalendarEntry, RotaShift, StaffListItem } from "../../../models/rota.model";
import { buildGridModel, formatHours, initials, isNonWorkingDay } from "./gridModel";

const TZ = "Asia/Bangkok";
const days = ["2026-12-07", "2026-12-08", "2026-12-09", "2026-12-10", "2026-12-11", "2026-12-12", "2026-12-13"];

const person = (id: string, name: string, workingDays: boolean[], sortOrder = 0) =>
  ({
    profile: { id, sortOrder, workingDays, isArchived: false },
    user: { id: "u" + id, name, email: "", image: "", role: "staff" },
  }) as unknown as StaffListItem;

const shift = (over: Partial<RotaShift>): RotaShift =>
  ({
    id: "s", staffId: "a", locationId: "l", jobRoleId: null, breakMinutes: 0,
    note: null, published: true, publishedAt: null, createAt: "", updateAt: "",
    startAt: "2026-12-07T02:00:00.000Z", endAt: "2026-12-07T10:00:00.000Z", ...over,
  }) as RotaShift;

const monFri = [true, true, true, true, true, false, false];

describe("formatHours", () => {
  it("shows whole hours without decimals and fractions with them", () => {
    expect(formatHours(7)).toBe("7h");
    expect(formatHours(7.5)).toBe("7.5h");
    expect(formatHours(0)).toBe("0h");
    expect(formatHours(7.333333)).toBe("7.33h");
  });
});

describe("initials", () => {
  it("takes first and last initial", () => {
    expect(initials("Ann Marie Lee")).toBe("AL");
    expect(initials("ann")).toBe("AN");
    expect(initials("  ")).toBe("?");
  });
});

describe("isNonWorkingDay", () => {
  it("is Monday-indexed and tolerant of missing data", () => {
    expect(isNonWorkingDay("2026-12-12", monFri)).toBe(true); // Saturday
    expect(isNonWorkingDay("2026-12-07", monFri)).toBe(false); // Monday
    expect(isNonWorkingDay("2026-12-12", undefined)).toBe(false);
  });
});

describe("buildGridModel", () => {
  const base = { days, timezone: TZ, canEdit: true, leave: [] as CalendarEntry[] };

  it("places an overnight Sunday shift on Sunday only and totals paid hours", () => {
    const overnight = shift({
      id: "n", startAt: "2026-12-13T14:00:00.000Z", endAt: "2026-12-13T22:00:00.000Z", breakMinutes: 60,
    });
    const m = buildGridModel({ ...base, staff: [person("a", "Ann", monFri)], shifts: [overnight] });
    const row = m.rows[0];
    expect(row.cells.filter((c) => c.shifts.length).map((c) => c.date)).toEqual(["2026-12-13"]);
    expect(row.totalHours).toBe(7);
    expect(row.shiftCount).toBe(1);
    expect(m.dayHours["2026-12-13"]).toBe(7);
    expect(m.dayHours["2026-12-07"]).toBe(0);
  });

  it("buckets by the location's local date, not UTC or the browser zone", () => {
    // 18:30Z is Dec 13 in UTC/London/LA but Dec 14 01:30 in Bangkok.
    const late = shift({ id: "l", startAt: "2026-12-13T18:30:00.000Z", endAt: "2026-12-14T02:30:00.000Z" });
    const wide = [...days, "2026-12-14"];
    const m = buildGridModel({ ...base, days: wide, staff: [person("a", "Ann", monFri)], shifts: [late] });
    expect(m.rows[0].cells.filter((c) => c.shifts.length).map((c) => c.date)).toEqual(["2026-12-14"]);
    expect(m.dayHours["2026-12-14"]).toBe(8);
    expect(m.dayHours["2026-12-13"]).toBe(0);
  });

  it("flags non-working days and keeps staff with no shifts", () => {
    const m = buildGridModel({ ...base, staff: [person("a", "Ann", monFri), person("b", "Bo", monFri)], shifts: [] });
    expect(m.rows).toHaveLength(2);
    expect(m.rows[0].cells.map((c) => c.nonWorking)).toEqual([false, false, false, false, false, true, true]);
  });

  it("places leave by person, day and half", () => {
    const leave: CalendarEntry[] = [
      { staffId: "a", date: "2026-12-08", half: "full", type: "off" },
      { staffId: "a", date: "2026-12-09", half: "am", type: "holiday" },
      { staffId: "a", date: "2026-12-09", half: "pm", type: "sickness" },
    ];
    const m = buildGridModel({ ...base, leave, staff: [person("a", "Ann", monFri)], shifts: [] });
    const [, tue, wed] = m.rows[0].cells;
    expect(tue.leave.full?.type).toBe("off");
    expect(wed.leave.am?.type).toBe("holiday");
    expect(wed.leave.pm?.type).toBe("sickness");
  });

  it("handles the reduced staff shape (no workingDays, no ids) and skips archived", () => {
    const reduced = { profile: { id: "r", sortOrder: 0, locationIds: [], defaultJobRoleId: null }, user: { name: "Rae", image: "" } };
    const archived = person("z", "Zed", monFri);
    (archived.profile as { isArchived: boolean }).isArchived = true;
    const m = buildGridModel({ ...base, staff: [reduced, archived], shifts: [] });
    expect(m.rows.map((r) => r.name)).toEqual(["Rae"]);
    expect(m.rows[0].cells.every((c) => !c.nonWorking)).toBe(true);
  });

  it("ignores drafts when the viewer cannot edit", () => {
    const draft = shift({ published: false });
    const staff = [person("a", "Ann", monFri)];
    expect(buildGridModel({ ...base, canEdit: false, staff, shifts: [draft] }).rows[0].shiftCount).toBe(0);
    expect(buildGridModel({ ...base, canEdit: true, staff, shifts: [draft] }).rows[0].shiftCount).toBe(1);
  });

  it("sorts by sortOrder then name", () => {
    const m = buildGridModel({ ...base, shifts: [], staff: [person("b", "Bo", monFri, 1), person("c", "Cy", monFri, 0), person("a", "Al", monFri, 1)] });
    expect(m.rows.map((r) => r.name)).toEqual(["Cy", "Al", "Bo"]);
  });
});
