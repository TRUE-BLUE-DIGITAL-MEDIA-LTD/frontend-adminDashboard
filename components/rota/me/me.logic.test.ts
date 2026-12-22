import { describe, expect, it } from "vitest";
import type { RotaLeave, RotaLocation, RotaShift } from "../../../models";
import {
  activeLeaveCount,
  canCancel,
  utcToday,
  dayCountLabel,
  exceedsBalance,
  exceedsBalanceByYear,
  groupLeaveByMonth,
  mergeOwnShifts,
  splitNextShift,
} from "./me.logic";

const loc = (id: string, name = id): RotaLocation =>
  ({ id, name, timezone: "UTC", createAt: "", updateAt: "", isArchived: false }) as RotaLocation;
const shift = (id: string, staffId: string, startAt: string, locationId = "l1"): RotaShift =>
  ({ id, staffId, locationId, startAt, endAt: startAt.replace("T09", "T17"), breakMinutes: 0, published: true }) as RotaShift;
const leave = (p: Partial<RotaLeave>): RotaLeave =>
  ({
    id: "x", staffId: "me", type: "holiday", status: "requested",
    startDate: "2026-12-20", startHalf: "am", endDate: "2026-12-21", endHalf: "pm",
    days: [], totalDays: 2, ...p,
  }) as RotaLeave;

describe("mergeOwnShifts", () => {
  it("keeps only the viewer's shifts, merges locations and sorts by start", () => {
    const out = mergeOwnShifts(
      [
        { location: loc("l1"), shifts: [shift("a", "me", "2026-12-15T09:00:00Z"), shift("b", "other", "2026-12-12T09:00:00Z")] },
        { location: loc("l2"), shifts: [shift("c", "me", "2026-12-13T09:00:00Z", "l2")] },
      ],
      "me",
      "2026-12-11T00:00:00Z",
    );
    expect(out.map((o) => o.shift.id)).toEqual(["c", "a"]);
    expect(out[0].location.id).toBe("l2");
  });
  it("drops shifts that have already ended", () => {
    const out = mergeOwnShifts(
      [{ location: loc("l1"), shifts: [shift("old", "me", "2026-12-10T09:00:00Z"), shift("new", "me", "2026-12-12T09:00:00Z")] }],
      "me",
      "2026-12-11T00:00:00Z",
    );
    expect(out.map((o) => o.shift.id)).toEqual(["new"]);
  });
});

describe("draft shifts", () => {
  it("drops unpublished shifts", () => {
    const draft = { ...shift("d", "me", "2026-12-12T09:00:00Z"), published: false };
    const live = { ...shift("p", "me", "2026-12-13T09:00:00Z"), published: true };
    const out = mergeOwnShifts([{ location: loc("l1"), shifts: [draft, live] }], "me", "2026-12-11T00:00:00Z");
    expect(out.map((o) => o.shift.id)).toEqual(["p"]);
  });
});

describe("utcToday and cancel near midnight", () => {
  // 2026-12-11T02:00Z is still 10 Dec in Los Angeles; leave dates are UTC days, so today is 11 Dec.
  const today = utcToday(new Date("2026-12-11T02:00:00Z"));
  it("is the UTC date", () => expect(today).toBe("2026-12-11"));
  it("approved holiday starting today UTC: no Cancel", () =>
    expect(canCancel(leave({ status: "approved", startDate: "2026-12-11" }), today)).toBe(false));
  it("approved holiday starting tomorrow UTC: Cancel", () =>
    expect(canCancel(leave({ status: "approved", startDate: "2026-12-12" }), today)).toBe(true));
});

describe("splitNextShift", () => {
  it("first is the next shift, rest follow", () => {
    expect(splitNextShift([1, 2, 3])).toEqual({ next: 1, rest: [2, 3] });
    expect(splitNextShift([])).toEqual({ next: null, rest: [] });
  });
});

describe("groupLeaveByMonth", () => {
  it("groups by start month in date order with a readable label", () => {
    const g = groupLeaveByMonth([
      leave({ id: "b", startDate: "2027-01-05" }),
      leave({ id: "a", startDate: "2026-12-20" }),
      leave({ id: "c", startDate: "2026-12-02" }),
    ]);
    expect(g.map((x) => x.label)).toEqual(["December 2026", "January 2027"]);
    expect(g[0].items.map((i) => i.id)).toEqual(["c", "a"]);
  });
});

describe("canCancel", () => {
  const today = "2026-12-11";
  it("requested holiday: yes", () => expect(canCancel(leave({}), today)).toBe(true));
  it("approved holiday starting after today: yes", () =>
    expect(canCancel(leave({ status: "approved", startDate: "2026-12-12" }), today)).toBe(true));
  it("approved holiday starting today or earlier: no", () => {
    expect(canCancel(leave({ status: "approved", startDate: today }), today)).toBe(false);
    expect(canCancel(leave({ status: "approved", startDate: "2026-12-01" }), today)).toBe(false);
  });
  it("denied or cancelled: no", () => {
    expect(canCancel(leave({ status: "denied" }), today)).toBe(false);
    expect(canCancel(leave({ status: "cancelled" }), today)).toBe(false);
  });
  it("other types: only while still requested", () => {
    expect(canCancel(leave({ type: "sickness" }), today)).toBe(true);
    expect(canCancel(leave({ type: "public_holiday", status: "approved", startDate: "2027-01-01" }), today)).toBe(false);
  });
});

describe("exceedsBalanceByYear", () => {
  const d = (date: string, amount = 1) => ({ date, year: Number(date.slice(0, 4)), amount });
  const jan = [d("2027-01-04"), d("2027-01-05"), d("2027-01-06"), d("2027-01-07"), d("2027-01-08")];
  it("compares a January request with next year's balance, not this year's", () => {
    expect(exceedsBalanceByYear(jan, { 2026: 0, 2027: 10 })).toBe(false);
  });
  it("flags it when next year's balance is too small", () => {
    expect(exceedsBalanceByYear(jan, { 2026: 10, 2027: 1 })).toBe(true);
  });
  it("flags a request spanning two years when only the later part exceeds", () => {
    const span = [d("2026-12-30"), d("2026-12-31"), d("2027-01-01"), d("2027-01-04"), d("2027-01-05")];
    expect(exceedsBalanceByYear(span, { 2026: 5, 2027: 2 })).toBe(true);
    expect(exceedsBalanceByYear(span, { 2026: 5, 2027: 3 })).toBe(false);
  });
  it("never flags an unknown or unloaded year", () => {
    expect(exceedsBalanceByYear(jan, { 2027: null })).toBe(false);
    expect(exceedsBalanceByYear(jan, {})).toBe(false);
  });
});

describe("dayCountLabel / exceedsBalance", () => {
  it("formats singular and plural", () => {
    expect(dayCountLabel(1)).toBe("1 working day");
    expect(dayCountLabel(0.5)).toBe("½ working day");
    expect(dayCountLabel(1.5)).toBe("1½ working days");
    expect(dayCountLabel(3)).toBe("3 working days");
  });
  it("exceeds only with a numeric remaining", () => {
    expect(exceedsBalance(3, 2)).toBe(true);
    expect(exceedsBalance(2, 2)).toBe(false);
    expect(exceedsBalance(3, null)).toBe(false);
  });
});

describe("activeLeaveCount", () => {
  it("counts requested and approved leave only", () => {
    const st = (status: RotaLeave["status"]) => ({ status });
    expect(activeLeaveCount([st("requested"), st("approved"), st("cancelled"), st("denied")])).toBe(2);
    expect(activeLeaveCount([st("cancelled")])).toBe(0);
    expect(activeLeaveCount(undefined)).toBe(0);
  });
});
