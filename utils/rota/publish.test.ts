import { describe, expect, it } from "vitest";
import type { RotaShift } from "../../models/rota.model";
import { copyWeekPrompt, draftSummary, publishPrompt } from "./publish";

const TZ = "Asia/Bangkok";
const s = (id: string, staffId: string, startAt: string, published = false) =>
  ({ id, staffId, startAt, endAt: startAt, published }) as RotaShift;

describe("draftSummary", () => {
  const shifts = [
    s("1", "a", "2026-12-07T02:00:00.000Z"),
    s("2", "a", "2026-12-08T02:00:00.000Z"),
    s("3", "b", "2026-12-09T02:00:00.000Z"),
    s("4", "c", "2026-12-09T02:00:00.000Z", true),
    // outside the displayed range (placeholder data from another week)
    s("5", "d", "2026-12-20T02:00:00.000Z"),
  ];
  it("counts drafts in the range and the distinct people among them", () => {
    expect(draftSummary(shifts, "2026-12-07", "2026-12-13", TZ)).toEqual({ shifts: 3, people: 2 });
  });
  it("uses the location zone for the range edges (18:30Z Sunday is Monday in Bangkok)", () => {
    const edge = [s("e", "a", "2026-12-06T18:30:00.000Z")];
    expect(draftSummary(edge, "2026-12-07", "2026-12-13", TZ)).toEqual({ shifts: 1, people: 1 });
    expect(draftSummary(edge, "2026-12-01", "2026-12-06", TZ)).toEqual({ shifts: 0, people: 0 });
  });
  it("is zero when everything is published", () => {
    expect(draftSummary([s("p", "a", "2026-12-07T02:00:00.000Z", true)], "2026-12-07", "2026-12-13", TZ)).toEqual({ shifts: 0, people: 0 });
  });
});

describe("publishPrompt", () => {
  it("pluralises", () => {
    expect(publishPrompt(3, 2)).toBe("Publish 3 shifts and email 2 people?");
    expect(publishPrompt(1, 1)).toBe("Publish 1 shift and email 1 person?");
    expect(publishPrompt(2, 1)).toBe("Publish 2 shifts and email 1 person?");
  });
});

describe("copyWeekPrompt", () => {
  it("names the source and target weeks", () => {
    expect(copyWeekPrompt("2026-12-07")).toBe("Copy shifts from 30 Nov – 6 Dec into 7 – 13 Dec?");
    expect(copyWeekPrompt("2026-12-14")).toBe("Copy shifts from 7 – 13 Dec into 14 – 20 Dec?");
    expect(copyWeekPrompt("2027-01-04")).toBe("Copy shifts from 28 Dec – 3 Jan into 4 – 10 Jan?");
  });
});
