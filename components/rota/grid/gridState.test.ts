import { describe, expect, it } from "vitest";
import type { RotaLocation, RotaMe } from "../../../models/rota.model";
import { canManageLocation, keepPreviousFor, parseGridState, rangeLabel, stepDate } from "./gridState";

const loc = (id: string, timezone: string): RotaLocation => ({
  id, name: id, timezone, isArchived: false, createAt: "", updateAt: "",
});
const locs = [loc("bkk", "Asia/Bangkok"), loc("lon", "Europe/London")];
// 2026-12-13 20:00 UTC = Monday 03:00 in Bangkok (+7), still Sunday in London
const now = new Date("2026-12-13T20:00:00Z");

describe("parseGridState", () => {
  it("defaults to first location, week view, today in the location timezone", () => {
    const s = parseGridState({}, locs, now);
    expect(s.locationId).toBe("bkk");
    expect(s.view).toBe("week");
    expect(s.today).toBe("2026-12-14"); // Bangkok is already Monday
    expect(s.from).toBe("2026-12-14");
    expect(s.to).toBe("2026-12-20");
    expect(s.days).toHaveLength(7);
  });
  it("uses the selected location's timezone for today", () => {
    expect(parseGridState({ location: "lon" }, locs, now).today).toBe("2026-12-13");
  });
  it("falls back on invalid values without throwing", () => {
    const s = parseGridState({ location: "nope", view: "year", date: "2026-02-31" }, locs, now);
    expect(s).toMatchObject({ locationId: "bkk", view: "week", date: "2026-12-14" });
  });
  it("week view spans Monday to Sunday around the date", () => {
    const s = parseGridState({ date: "2026-12-13", view: "week" }, locs, now);
    expect([s.from, s.to]).toEqual(["2026-12-07", "2026-12-13"]);
  });
  it("month view spans the whole calendar month", () => {
    const s = parseGridState({ date: "2026-12-13", view: "month" }, locs, now);
    expect([s.from, s.to, s.days.length]).toEqual(["2026-12-01", "2026-12-31", 31]);
  });
  it("February 2027 has 28 columns", () => {
    const s = parseGridState({ date: "2027-02-10", view: "month" }, locs, now);
    expect([s.from, s.to, s.days.length]).toEqual(["2027-02-01", "2027-02-28", 28]);
  });
  it("copes with no locations and array query values", () => {
    const s = parseGridState({ location: ["lon", "bkk"] }, [], now);
    expect(s.locationId).toBeNull();
    expect(parseGridState({ location: ["lon", "bkk"] }, locs, now).locationId).toBe("lon");
  });
});

describe("stepDate / rangeLabel", () => {
  it("steps a week and a month", () => {
    expect(stepDate("2026-12-13", "week", 1)).toBe("2026-12-20");
    expect(stepDate("2026-12-13", "week", -1)).toBe("2026-12-06");
    expect(stepDate("2026-12-13", "month", 1)).toBe("2027-01-01");
    expect(stepDate("2026-01-31", "month", -1)).toBe("2025-12-01");
  });
  it("labels ranges", () => {
    expect(rangeLabel("week", "2026-12-07", "2026-12-13")).toBe("7 – 13 Dec 2026");
    expect(rangeLabel("week", "2026-12-28", "2027-01-03")).toBe("28 Dec 2026 – 3 Jan 2027");
    expect(rangeLabel("week", "2026-11-30", "2026-12-06")).toBe("30 Nov – 6 Dec 2026");
    expect(rangeLabel("month", "2026-12-01", "2026-12-31")).toBe("December 2026");
  });
});

describe("canManageLocation", () => {
  const me = (over: Partial<RotaMe>) => ({ isRotaAdmin: false, level: "employee", locations: [], jobRoles: [], profile: null, ...over }) as RotaMe;
  it("admins manage everything, managers only their own, employees nothing", () => {
    expect(canManageLocation(me({ isRotaAdmin: true }), "x")).toBe(true);
    const mgr = me({ level: "manager", profile: { managedLocationIds: ["a"] } as never });
    expect(canManageLocation(mgr, "a")).toBe(true);
    expect(canManageLocation(mgr, "b")).toBe(false);
    expect(canManageLocation(me({}), "a")).toBe(false);
    expect(canManageLocation(null, "a")).toBe(false);
  });
});

describe("keepPreviousFor", () => {
  const q = (locationId: string, from: string) => ({ locationId, from, to: from });
  it("keeps data across dates within the same location", () => {
    expect(keepPreviousFor(q("a", "2026-12-07"), q("a", "2026-12-14"))).toBe(true);
  });
  it("drops data when the location changes", () => {
    expect(keepPreviousFor(q("a", "2026-12-07"), q("b", "2026-12-07"))).toBe(false);
  });
  it("drops data when there is no previous query", () => {
    expect(keepPreviousFor(undefined, q("a", "2026-12-07"))).toBe(false);
  });
});
