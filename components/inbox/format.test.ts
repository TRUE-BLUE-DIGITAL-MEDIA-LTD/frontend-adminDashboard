import { describe, expect, it } from "vitest";
import {
  formatBytes,
  formatDayGroup,
  formatFullDate,
  formatRowTime,
  formatSender,
} from "./format";

describe("formatSender", () => {
  it("prefers the display name", () => {
    expect(formatSender("A Visitor", "visitor@gmail.com")).toBe("A Visitor");
  });
  it("falls back to the address", () => {
    expect(formatSender(null, "visitor@gmail.com")).toBe("visitor@gmail.com");
    expect(formatSender("", "visitor@gmail.com")).toBe("visitor@gmail.com");
  });
});

describe("formatBytes", () => {
  it("formats bytes, KB and MB", () => {
    expect(formatBytes(512)).toBe("512 B");
    expect(formatBytes(2048)).toBe("2.0 KB");
    expect(formatBytes(3 * 1024 * 1024)).toBe("3.0 MB");
  });
  it("handles zero", () => {
    expect(formatBytes(0)).toBe("0 B");
  });
});

describe("message dates", () => {
  const now = new Date(2026, 11, 24, 9, 30);
  const at = (...parts: [number, number, number, number, number]) =>
    new Date(...parts).toISOString();

  it("groups by calendar day, not by 24 hours", () => {
    expect(formatDayGroup(at(2026, 11, 24, 0, 1), now)).toBe("Today");
    expect(formatDayGroup(at(2026, 11, 23, 23, 59), now)).toBe("Yesterday");
    expect(formatDayGroup(at(2026, 11, 22, 23, 59), now)).toBe("Earlier");
  });
  it("shows a time for recent mail and a date for older mail", () => {
    expect(formatRowTime(at(2026, 11, 24, 7, 5), now)).toBe("07:05");
    expect(formatRowTime(at(2026, 11, 23, 18, 20), now)).toBe("18:20");
    expect(formatRowTime(at(2026, 11, 9, 8, 0), now)).toBe("9 Dec");
    expect(formatRowTime(at(2025, 11, 9, 8, 0), now)).toBe("9 Dec 2025");
  });
  it("shows the full date in the reading pane", () => {
    expect(formatFullDate(at(2026, 11, 9, 8, 0))).toBe("9 Dec 2026, 08:00");
  });
});
