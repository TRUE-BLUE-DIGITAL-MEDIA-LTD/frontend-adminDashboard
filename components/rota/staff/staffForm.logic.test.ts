import { describe, expect, it } from "vitest";
import type { StaffListItem } from "../../../models";
import {
  ALLOWANCE_ERROR,
  buildCreatePayload,
  buildUpdatePayload,
  canEditStaff,
  initialValues,
  parseAllowance,
  setLevel,
  toggleLocation,
  validateValues,
} from "./staffForm.logic";

const item = (over: Partial<StaffListItem["profile"]> = {}): StaffListItem => ({
  profile: {
    id: "p1",
    createAt: "2026-01-01T00:00:00.000Z",
    updateAt: "2026-01-01T00:00:00.000Z",
    userId: "u1",
    level: "employee",
    locationIds: ["l1", "l2"],
    managedLocationIds: [],
    jobRoleIds: ["r1", "r2"],
    defaultJobRoleId: "r1",
    workingDays: [true, true, true, true, true, false, false],
    holidayAllowanceDays: 25,
    allowanceOverrides: [{ year: 2027, days: 20.5 }],
    startDate: "2026-01-05",
    finalDate: null,
    sortOrder: 3,
    groupName: null,
    isArchived: false,
    ...over,
  },
  user: { id: "u1", name: "Ann", email: "ann@x.com", image: "", role: "staff" },
  hasSignedIn: false,
});

describe("parseAllowance", () => {
  it("treats blank as not set", () => {
    expect(parseAllowance("  ")).toEqual({ ok: true, value: null });
  });
  it("accepts whole and half days", () => {
    expect(parseAllowance("25")).toEqual({ ok: true, value: 25 });
    expect(parseAllowance("10.5")).toEqual({ ok: true, value: 10.5 });
    expect(parseAllowance("0")).toEqual({ ok: true, value: 0 });
  });
  it("rejects other steps, negatives and text", () => {
    for (const s of ["10.3", "-1", "abc", "1.25"]) {
      expect(parseAllowance(s).ok).toBe(false);
    }
  });
});

describe("initialValues", () => {
  it("defaults a new person to Mon-Fri, employee", () => {
    const v = initialValues();
    expect(v.level).toBe("employee");
    expect(v.workingDays).toEqual([true, true, true, true, true, false, false]);
    expect(v.allowance).toBe("");
  });
  it("copies a staff item", () => {
    const v = initialValues(item());
    expect(v.email).toBe("ann@x.com");
    expect(v.allowance).toBe("25");
    expect(v.overrides).toEqual([{ year: "2027", days: "20.5" }]);
    expect(v.sortOrder).toBe("3");
    expect(v.defaultJobRoleId).toBe("r1");
  });
});

describe("level and location rules", () => {
  it("clears managed locations when level moves away from manager", () => {
    const v = { ...initialValues(item({ level: "manager", managedLocationIds: ["l1"] })) };
    expect(setLevel(v, "employee").managedLocationIds).toEqual([]);
    expect(setLevel(v, "admin").managedLocationIds).toEqual([]);
    expect(setLevel(v, "manager").managedLocationIds).toEqual(["l1"]);
  });
  it("removing a location drops it from managed locations", () => {
    const v = initialValues(item({ level: "manager", managedLocationIds: ["l1", "l2"] }));
    const next = toggleLocation(v, "l1");
    expect(next.locationIds).toEqual(["l2"]);
    expect(next.managedLocationIds).toEqual(["l2"]);
  });
});

describe("validateValues", () => {
  it("flags a bad allowance with the exact message", () => {
    const v = { ...initialValues(item()), allowance: "10.3" };
    expect(validateValues(v, "edit").allowance).toBe(ALLOWANCE_ERROR);
    expect(ALLOWANCE_ERROR).toBe("Use whole or half days");
  });
  it("flags override rows with bad year or days", () => {
    const v = {
      ...initialValues(item()),
      overrides: [
        { year: "1999", days: "10" },
        { year: "2027", days: "1.3" },
      ],
    };
    const e = validateValues(v, "edit");
    expect(e["override-0"]).toBeTruthy();
    expect(e["override-1"]).toBe(ALLOWANCE_ERROR);
  });
  it("requires email and name on create only", () => {
    const e = validateValues(initialValues(), "create");
    expect(e.email).toBeTruthy();
    expect(e.name).toBeTruthy();
    expect(validateValues(initialValues(item()), "edit")).toEqual({});
  });
  it("rejects a final date before the start date", () => {
    const v = { ...initialValues(item()), finalDate: "2026-01-01" };
    expect(validateValues(v, "edit").finalDate).toBeTruthy();
  });
});

describe("payloads", () => {
  it("create sends only create fields", () => {
    const v = {
      ...initialValues(),
      email: " New@X.com ",
      name: " New ",
      locationIds: ["l1"],
      jobRoleIds: ["r1"],
      defaultJobRoleId: "r1",
      allowance: "12.5",
      startDate: "2026-02-01",
    };
    expect(buildCreatePayload(v)).toEqual({
      email: "New@X.com",
      name: "New",
      level: "employee",
      locationIds: ["l1"],
      managedLocationIds: [],
      jobRoleIds: ["r1"],
      defaultJobRoleId: "r1",
      workingDays: [true, true, true, true, true, false, false],
      holidayAllowanceDays: 12.5,
      startDate: "2026-02-01",
    });
  });
  it("admin update sends only what changed, null clears", () => {
    const base = initialValues(item());
    const v = { ...base, allowance: "", finalDate: "2026-12-31", sortOrder: "4" };
    expect(buildUpdatePayload(base, v, true)).toEqual({
      holidayAllowanceDays: null,
      finalDate: "2026-12-31",
      sortOrder: 4,
    });
  });
  it("manager update only ever carries the four permitted fields", () => {
    const base = initialValues(item());
    const v = {
      ...base,
      level: "admin" as const,
      allowance: "99",
      locationIds: ["l1"],
      startDate: "2020-01-01",
      jobRoleIds: ["r1"],
      defaultJobRoleId: "r1",
      sortOrder: "9",
      workingDays: [true, false, false, false, false, false, false],
    };
    const body = buildUpdatePayload(base, v, false);
    expect(Object.keys(body).sort()).toEqual(
      ["jobRoleIds", "sortOrder", "workingDays"].sort(),
    );
  });
  it("returns an empty body when nothing changed", () => {
    const base = initialValues(item());
    expect(buildUpdatePayload(base, { ...base }, true)).toEqual({});
  });
  it("drops archived job roles from a changed list so the save is accepted", () => {
    const base = { ...initialValues(item()), jobRoleIds: ["host"] };
    const v = { ...base, jobRoleIds: ["host", "chef"] };
    const body = buildUpdatePayload(base, v, true, { jobRoleIds: ["chef", "bar"], locationIds: ["l1"] });
    expect(body.jobRoleIds).toEqual(["chef"]);
  });
  it("sends nothing when only archived ids are held and the list is untouched", () => {
    const base = { ...initialValues(item()), jobRoleIds: ["host"] };
    expect(buildUpdatePayload(base, { ...base }, true, { jobRoleIds: ["chef"], locationIds: ["l1"] })).toEqual({});
  });
  it("drops archived locations from changed location lists", () => {
    const base = { ...initialValues(item()), locationIds: ["old"], managedLocationIds: [] };
    const v = { ...base, locationIds: ["old", "l1"] };
    const body = buildUpdatePayload(base, v, true, { jobRoleIds: [], locationIds: ["l1"] });
    expect(body.locationIds).toEqual(["l1"]);
  });
});

describe("canEditStaff", () => {
  const p = (over: Partial<StaffListItem["profile"]>) => item(over).profile;
  it("admins can edit anyone", () => {
    expect(canEditStaff(p({ level: "admin" }), true, "p1")).toBe(true);
    expect(canEditStaff(p({}), true, "p1")).toBe(true);
  });
  it("a manager cannot edit themself or an admin-level person", () => {
    expect(canEditStaff(p({ id: "me", level: "manager" }), false, "me")).toBe(false);
    expect(canEditStaff(p({ id: "x", level: "admin" }), false, "me")).toBe(false);
  });
  it("a manager can edit other non-admin people", () => {
    expect(canEditStaff(p({ id: "x", level: "employee" }), false, "me")).toBe(true);
    expect(canEditStaff(p({ id: "y", level: "manager" }), false, undefined)).toBe(true);
  });
});
