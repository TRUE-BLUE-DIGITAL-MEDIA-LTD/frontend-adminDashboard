import { describe, expect, it } from "vitest";
import {
  formatDays,
  leaveTypeLabel,
  remainingTone,
  rotaErrorMessage,
} from "./format";

describe("formatDays", () => {
  it("formats halves and wholes", () => {
    expect(formatDays(0.5)).toBe("½");
    expect(formatDays(25.5)).toBe("25½");
    expect(formatDays(10)).toBe("10");
    expect(formatDays(0)).toBe("0");
    expect(formatDays(null)).toBe("–");
  });
  it("shows a dash for non-finite values", () => {
    expect(formatDays(NaN)).toBe("–");
    expect(formatDays(Infinity)).toBe("–");
    expect(formatDays(-Infinity)).toBe("–");
  });
});

describe("leaveTypeLabel", () => {
  it("labels types", () => {
    expect(leaveTypeLabel("off")).toBe("Off");
    expect(leaveTypeLabel("absence_authorised")).toBe("Absence (Authorised)");
    expect(leaveTypeLabel("holiday")).toBe("Holiday");
  });
});

describe("remainingTone", () => {
  it("maps remaining days to a tone", () => {
    expect(remainingTone(0)).toBe("none");
    expect(remainingTone(-2)).toBe("none");
    expect(remainingTone(3.5)).toBe("low");
    expect(remainingTone(4)).toBe("ok");
    expect(remainingTone(null)).toBe("ok");
    expect(remainingTone(NaN)).toBe("ok");
    expect(remainingTone(Infinity)).toBe("ok");
  });
});

describe("rotaErrorMessage", () => {
  it("reads a string message", () => {
    expect(rotaErrorMessage({ statusCode: 400, message: "Overlaps existing leave" })).toBe(
      "Overlaps existing leave",
    );
  });
  it("takes the first usable entry of an array message", () => {
    expect(rotaErrorMessage({ message: ["", "name is required", "x"] })).toBe("name is required");
  });
  it("falls back for anything else", () => {
    expect(rotaErrorMessage(undefined)).toBe("Something went wrong");
    expect(rotaErrorMessage(null)).toBe("Something went wrong");
    expect(rotaErrorMessage({})).toBe("Something went wrong");
    expect(rotaErrorMessage({ message: [] })).toBe("Something went wrong");
    expect(rotaErrorMessage("boom")).toBe("boom");
    expect(rotaErrorMessage(new Error("bad"))).toBe("bad");
  });
});
