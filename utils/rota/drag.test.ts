import { describe, expect, it } from "vitest";
import type { RotaShift } from "../../models/rota.model";
import { applyMove, canDropOn, movedShiftTimes, revertMove } from "./drag";

const shift = (over: Partial<RotaShift> = {}): RotaShift =>
  ({
    id: "s1", staffId: "a", locationId: "l", jobRoleId: "r1", breakMinutes: 30, note: null,
    published: true, publishedAt: null, createAt: "", updateAt: "",
    // Monday 2026-12-07, 9pm to 5am Tuesday, Bangkok
    startAt: "2026-12-07T14:00:00.000Z", endAt: "2026-12-07T22:00:00.000Z", ...over,
  }) as RotaShift;

describe("movedShiftTimes", () => {
  it("keeps the Bangkok 9pm-5am wall clock when moved two days later", () => {
    expect(movedShiftTimes(shift(), "2026-12-07", "2026-12-09", "Asia/Bangkok")).toEqual({
      startAt: "2026-12-09T14:00:00.000Z",
      endAt: "2026-12-09T22:00:00.000Z",
    });
  });

  it("keeps 09:00 local across the 2027-03-28 London clock change", () => {
    const s = shift({ startAt: "2027-03-26T09:00:00.000Z", endAt: "2027-03-26T17:00:00.000Z" });
    // Friday GMT -> Monday BST: 09:00 local is 08:00Z after the change.
    expect(movedShiftTimes(s, "2027-03-26", "2027-03-29", "Europe/London")).toEqual({
      startAt: "2027-03-29T08:00:00.000Z",
      endAt: "2027-03-29T16:00:00.000Z",
    });
  });

  it("moving backwards works and the end stays on the day after the start for overnight shifts", () => {
    expect(movedShiftTimes(shift(), "2026-12-07", "2026-12-05", "Asia/Bangkok")).toEqual({
      startAt: "2026-12-05T14:00:00.000Z",
      endAt: "2026-12-05T22:00:00.000Z",
    });
  });

  it("is not affected by the browser timezone (uses the location zone only)", () => {
    const s = shift({ startAt: "2026-12-07T18:30:00.000Z", endAt: "2026-12-08T02:30:00.000Z" }); // Tue 01:30-09:30 Bangkok
    expect(movedShiftTimes(s, "2026-12-08", "2026-12-10", "Asia/Bangkok")).toEqual({
      startAt: "2026-12-09T18:30:00.000Z",
      endAt: "2026-12-10T02:30:00.000Z",
    });
  });
});

describe("applyMove", () => {
  const a = shift({ id: "a", startAt: "2026-12-07T01:00:00.000Z", endAt: "2026-12-07T09:00:00.000Z" });
  const b = shift({ id: "b", staffId: "z", startAt: "2026-12-08T01:00:00.000Z", endAt: "2026-12-08T09:00:00.000Z" });

  it("patches only the moved shift and leaves the others untouched (same references)", () => {
    const out = applyMove([a, b], "a", { staffId: "q", startAt: "2026-12-09T01:00:00.000Z", endAt: "2026-12-09T09:00:00.000Z" });
    expect(out.find((s) => s.id === "a")).toMatchObject({ staffId: "q", startAt: "2026-12-09T01:00:00.000Z" });
    expect(out.find((s) => s.id === "b")).toBe(b);
  });

  it("does not mutate the input and keeps startAt ascending order", () => {
    const input = [a, b];
    const out = applyMove(input, "a", { startAt: "2026-12-09T01:00:00.000Z", endAt: "2026-12-09T09:00:00.000Z" });
    expect(input).toEqual([a, b]);
    expect(a.startAt).toBe("2026-12-07T01:00:00.000Z");
    expect(out.map((s) => s.id)).toEqual(["b", "a"]);
    expect(out.find((s) => s.id === "a")!.staffId).toBe("a"); // staffId omitted from the patch = unchanged
  });

  it("returns the same array when the shift is not in the list", () => {
    const input = [a, b];
    expect(applyMove(input, "nope", { startAt: "x", endAt: "y" })).toBe(input);
  });
});

describe("canDropOn", () => {
  it("allows a shift without a role anywhere", () => {
    expect(canDropOn(shift({ jobRoleId: null }), { jobRoleIds: [] })).toBe(true);
  });
  it("allows when the person has the role and refuses when not", () => {
    expect(canDropOn(shift({ jobRoleId: "r1" }), { jobRoleIds: ["r2", "r1"] })).toBe(true);
    expect(canDropOn(shift({ jobRoleId: "r1" }), { jobRoleIds: ["r2"] })).toBe(false);
  });
  it("lets the server decide when the person's roles are unknown", () => {
    expect(canDropOn(shift({ jobRoleId: "r1" }), {})).toBe(true);
  });
});

describe("revertMove", () => {
  const orig = (id: string) => ({ id, staffId: "a", startAt: "2026-12-07T01:00:00.000Z", endAt: "2026-12-07T09:00:00.000Z" });
  const a = shift({ ...orig("a") });
  const b = shift({ ...orig("b") });

  it("puts one shift back and leaves another (still moved) shift alone", () => {
    const moved = { staffId: "q", startAt: "2026-12-09T01:00:00.000Z", endAt: "2026-12-09T09:00:00.000Z" };
    const cache = applyMove(applyMove([a, b], "a", moved), "b", { ...moved, staffId: "z" });
    const out = revertMove(cache, orig("a"));
    expect(out.find((x) => x.id === "a")).toMatchObject(orig("a"));
    expect(out.find((x) => x.id === "b")).toMatchObject({ staffId: "z", startAt: moved.startAt });
  });

  it("returns the same array when the shift is gone", () => {
    const input = [a];
    expect(revertMove(input, orig("nope"))).toBe(input);
  });
});
