import { describe, expect, it } from "vitest";
import type { RotaShift } from "../../models/rota.model";
import {
  groupShifts,
  localToIso,
  mondayOf,
  monthDays,
  shiftHours,
  shiftLabel,
  shiftLocalDate,
  weekDays,
} from "./grid";

const BKK = "Asia/Bangkok";

function shift(over: Partial<RotaShift>): RotaShift {
  return {
    id: "s1",
    createAt: "2026-12-01T00:00:00.000Z",
    updateAt: "2026-12-01T00:00:00.000Z",
    locationId: "l1",
    staffId: "p1",
    jobRoleId: null,
    startAt: "2026-12-07T14:00:00.000Z",
    endAt: "2026-12-07T22:00:00.000Z",
    breakMinutes: 60,
    note: null,
    published: true,
    publishedAt: null,
    ...over,
  };
}

describe("weekDays / mondayOf / monthDays", () => {
  it("lists seven days Monday first", () => {
    expect(weekDays("2026-12-07")).toEqual([
      "2026-12-07",
      "2026-12-08",
      "2026-12-09",
      "2026-12-10",
      "2026-12-11",
      "2026-12-12",
      "2026-12-13",
    ]);
  });
  it("finds the Monday of a date", () => {
    expect(mondayOf("2026-12-11")).toBe("2026-12-07");
    expect(mondayOf("2026-12-07")).toBe("2026-12-07");
    expect(mondayOf("2026-12-13")).toBe("2026-12-07");
  });
  it("lists every day of a month", () => {
    const d = monthDays("2026-02");
    expect(d).toHaveLength(28);
    expect(d[0]).toBe("2026-02-01");
    expect(d[27]).toBe("2026-02-28");
    expect(monthDays("2026-12")).toHaveLength(31);
  });
});

describe("shift time helpers", () => {
  it("places a shift on its local start date", () => {
    expect(shiftLocalDate("2026-12-07T14:00:00Z", BKK)).toBe("2026-12-07");
    // 18:00Z is already the next day in Bangkok
    expect(shiftLocalDate("2026-12-07T18:00:00Z", BKK)).toBe("2026-12-08");
  });
  it("labels shifts in 12 hour time", () => {
    expect(shiftLabel("2026-12-07T14:00:00Z", "2026-12-07T22:00:00Z", BKK)).toBe(
      "9pm – 5am",
    );
    expect(shiftLabel("2026-12-07T01:30:00Z", "2026-12-07T10:00:00Z", BKK)).toBe(
      "8:30am – 5pm",
    );
    expect(shiftLabel("2026-12-07T05:00:00Z", "2026-12-07T09:00:00Z", BKK)).toBe(
      "12pm – 4pm",
    );
  });
  it("computes paid hours", () => {
    expect(
      shiftHours("2026-12-07T14:00:00Z", "2026-12-07T22:00:00Z", 60),
    ).toBe(7);
    expect(
      shiftHours("2026-12-07T14:00:00Z", "2026-12-07T22:00:00Z", 30),
    ).toBe(7.5);
  });
  it("converts local wall clock to UTC ISO", () => {
    expect(localToIso("2026-12-07", "21:00", BKK)).toBe(
      "2026-12-07T14:00:00.000Z",
    );
  });
});

describe("groupShifts", () => {
  it("keys a Sunday night shift under Sunday only", () => {
    const sun = shift({
      startAt: "2026-12-13T14:00:00.000Z",
      endAt: "2026-12-13T22:00:00.000Z",
    });
    const g = groupShifts([sun], BKK);
    expect(g.p1["2026-12-13"]).toHaveLength(1);
    expect(g.p1["2026-12-14"]).toBeUndefined();
  });
  it("groups several shifts per staff and day", () => {
    const g = groupShifts(
      [
        shift({ id: "a" }),
        shift({ id: "b", startAt: "2026-12-07T02:00:00.000Z", endAt: "2026-12-07T06:00:00.000Z" }),
        shift({ id: "c", staffId: "p2" }),
      ],
      BKK,
    );
    expect(g.p1["2026-12-07"].map((s) => s.id)).toEqual(["b", "a"]);
    expect(g.p2["2026-12-07"]).toHaveLength(1);
  });
});
