import { describe, expect, it } from "vitest";
import type { AttendanceFlag } from "../../../models";
import {
  FLAG_LABEL,
  flagTone,
  formatAccuracy,
  formatClocked,
  lastDays,
  localInputToIso,
  mapUrl,
  shiftDate,
  timeIn,
} from "./attendance.logic";

const point = (accuracyMeters: number) => ({ latitude: 13.7563, longitude: 100.5018, accuracyMeters });

describe("FLAG_LABEL / flagTone", () => {
  it("labels every flag", () => {
    expect(FLAG_LABEL).toEqual({
      late: "Late",
      early_finish: "Early finish",
      on_break: "On break",
      no_clock_out: "No clock-out",
      unscheduled: "Unscheduled",
      manager_entered: "Entered by manager",
      edited: "Edited",
      not_clocked_in: "Not clocked in",
    });
  });

  it("gives every flag a tone", () => {
    const tones: Record<AttendanceFlag, string> = {
      late: "warn",
      early_finish: "warn", on_break: "muted",
      no_clock_out: "bad",
      not_clocked_in: "bad",
      unscheduled: "muted",
      manager_entered: "muted",
      edited: "muted",
    };
    for (const flag of Object.keys(tones) as AttendanceFlag[]) {
      expect(flagTone(flag)).toBe(tones[flag]);
    }
  });
});

describe("formatClocked", () => {
  it("shows hours and two-digit minutes", () => {
    expect(formatClocked(487)).toBe("8h 07m");
    expect(formatClocked(0)).toBe("0h 00m");
    expect(formatClocked(420)).toBe("7h 00m");
    expect(formatClocked(59)).toBe("0h 59m");
    expect(formatClocked(1500)).toBe("25h 00m");
  });
  it("shows a dash when nothing is clocked", () => {
    expect(formatClocked(null)).toBe("—");
    expect(formatClocked(NaN)).toBe("—");
  });
});

describe("formatAccuracy", () => {
  it("shows metres below a kilometre", () => {
    expect(formatAccuracy(point(12))).toBe("±12 m");
    expect(formatAccuracy(point(0))).toBe("±0 m");
    expect(formatAccuracy(point(999.4))).toBe("±999 m");
  });
  it("shows kilometres from 1000 m, after rounding", () => {
    expect(formatAccuracy(point(999.6))).toBe("±1.0 km");
    expect(formatAccuracy(point(1234))).toBe("±1.2 km");
  });
  it("says when there is no position", () => {
    expect(formatAccuracy(null)).toBe("no location");
  });
});

describe("mapUrl", () => {
  it("links to Google Maps at the coordinates", () => {
    expect(mapUrl(point(12))).toBe("https://www.google.com/maps?q=13.7563,100.5018");
    expect(mapUrl({ latitude: -33.8688, longitude: -151.2093, accuracyMeters: 5 })).toBe(
      "https://www.google.com/maps?q=-33.8688,-151.2093",
    );
  });
});

describe("timeIn", () => {
  it("formats an instant in the given zone", () => {
    expect(timeIn("2099-06-01T01:57:00Z", "Asia/Bangkok")).toBe("08:57");
    expect(timeIn("2099-06-01T01:57:00Z", "Europe/London")).toBe("02:57");
    expect(timeIn("2099-06-01T17:30:00Z", "Asia/Bangkok")).toBe("00:30");
  });
  it("falls back to UTC for an unknown zone", () => {
    expect(timeIn("2099-06-01T01:57:00Z", "Not/AZone")).toBe("01:57");
  });
});

describe("lastDays", () => {
  it("returns an inclusive UTC range ending today", () => {
    expect(lastDays(14, new Date("2099-06-14T12:00:00Z"))).toEqual({ from: "2099-06-01", to: "2099-06-14" });
    expect(lastDays(1, new Date("2099-06-14T12:00:00Z"))).toEqual({ from: "2099-06-14", to: "2099-06-14" });
  });
  it("uses the UTC day, whatever the hour", () => {
    expect(lastDays(14, new Date("2099-06-14T23:59:59Z"))).toEqual({ from: "2099-06-01", to: "2099-06-14" });
    expect(lastDays(14, new Date("2099-06-14T00:00:00Z"))).toEqual({ from: "2099-06-01", to: "2099-06-14" });
  });
  it("crosses a month boundary", () => {
    expect(lastDays(14, new Date("2099-03-05T08:00:00Z"))).toEqual({ from: "2099-02-20", to: "2099-03-05" });
  });
});

describe("shiftDate", () => {
  it("moves a date by whole days", () => {
    expect(shiftDate("2099-06-01", 1)).toBe("2099-06-02");
    expect(shiftDate("2099-06-01", -1)).toBe("2099-05-31");
    expect(shiftDate("2099-12-31", 1)).toBe("2100-01-01");
    expect(shiftDate("2099-06-01", 0)).toBe("2099-06-01");
  });
});

describe("localInputToIso", () => {
  it("reads a wall-clock time in the zone as a UTC instant", () => {
    expect(localInputToIso("2099-06-01", "09:00", "Asia/Bangkok")).toBe("2099-06-01T02:00:00.000Z");
    expect(localInputToIso("2099-06-01", "00:30", "Asia/Bangkok")).toBe("2099-05-31T17:30:00.000Z");
  });
  it("follows daylight saving in the zone", () => {
    expect(localInputToIso("2099-01-15", "09:00", "Europe/London")).toBe("2099-01-15T09:00:00.000Z");
    expect(localInputToIso("2099-06-01", "09:00", "Europe/London")).toBe("2099-06-01T08:00:00.000Z");
  });
  it("round-trips with timeIn", () => {
    expect(timeIn(localInputToIso("2099-06-01", "23:30", "Asia/Bangkok"), "Asia/Bangkok")).toBe("23:30");
  });
  it("throws on a date or time it cannot read", () => {
    expect(() => localInputToIso("2099-06-01", "", "Asia/Bangkok")).toThrow();
    expect(() => localInputToIso("2099-06-01", "25:00", "Asia/Bangkok")).toThrow();
    expect(() => localInputToIso("not-a-date", "09:00", "Asia/Bangkok")).toThrow();
  });
});

describe("edge inputs", () => {
  it("formatClocked rounds to whole minutes and never goes negative", () => {
    expect(formatClocked(59.6)).toBe("1h 00m");
    expect(formatClocked(60)).toBe("1h 00m");
    expect(formatClocked(1440)).toBe("24h 00m");
    expect(formatClocked(-5)).toBe("0h 00m");
  });

  it("formatAccuracy boundaries", () => {
    expect(formatAccuracy(point(999.5))).toBe("±1.0 km");
    expect(formatAccuracy(point(1000))).toBe("±1.0 km");
    expect(formatAccuracy(point(0.4))).toBe("±0 m");
    expect(formatAccuracy(point(25000))).toBe("±25.0 km");
    expect(formatAccuracy(point(NaN))).toBe("no location");
  });

  it("mapUrl keeps zero and full precision coordinates", () => {
    expect(mapUrl({ latitude: 0, longitude: 0, accuracyMeters: 1 })).toBe("https://www.google.com/maps?q=0,0");
    expect(mapUrl({ latitude: 51.50735091, longitude: -0.1277583, accuracyMeters: 1 })).toBe(
      "https://www.google.com/maps?q=51.50735091,-0.1277583",
    );
  });

  it("timeIn shows local midnight as 00:00 and reads instants with milliseconds or offsets", () => {
    expect(timeIn("2099-05-31T17:00:00.000Z", "Asia/Bangkok")).toBe("00:00");
    expect(timeIn("2099-06-01T08:57:59.999+07:00", "Asia/Bangkok")).toBe("08:57");
    expect(timeIn("2099-06-01T16:59:00Z", "Asia/Bangkok")).toBe("23:59");
  });

  it("timeIn follows daylight saving", () => {
    expect(timeIn("2099-01-15T09:00:00Z", "Europe/London")).toBe("09:00");
    expect(timeIn("2099-07-15T09:00:00Z", "Europe/London")).toBe("10:00");
  });

  it("lastDays crosses a year boundary and covers the server's 31 day maximum", () => {
    expect(lastDays(14, new Date("2099-01-05T03:00:00Z"))).toEqual({ from: "2098-12-23", to: "2099-01-05" });
    expect(lastDays(31, new Date("2099-07-31T12:00:00Z"))).toEqual({ from: "2099-07-01", to: "2099-07-31" });
  });

  it("lastDays is the UTC day even when the local day differs", () => {
    // 2099-06-14 00:30 in Bangkok is still 2099-06-13 in UTC.
    expect(lastDays(14, new Date("2099-06-14T00:30:00+07:00"))).toEqual({ from: "2099-05-31", to: "2099-06-13" });
  });

  it("shiftDate handles leap days and daylight saving days", () => {
    expect(shiftDate("2096-02-28", 1)).toBe("2096-02-29");
    expect(shiftDate("2100-02-28", 1)).toBe("2100-03-01");
    expect(shiftDate("2099-03-28", 1)).toBe("2099-03-29");
    expect(shiftDate("2099-03-29", 1)).toBe("2099-03-30");
    expect(shiftDate("2099-10-25", 1)).toBe("2099-10-26");
    expect(shiftDate("2099-06-01", -14)).toBe("2099-05-18");
  });

  it("localInputToIso at the ends of the day and rolled to the next day", () => {
    expect(localInputToIso("2099-06-01", "00:00", "Asia/Bangkok")).toBe("2099-05-31T17:00:00.000Z");
    expect(localInputToIso("2099-06-01", "23:59", "Asia/Bangkok")).toBe("2099-06-01T16:59:00.000Z");
    // An out time earlier than the in time means the next day (Task 6 uses shiftDate for this).
    const clockIn = localInputToIso("2099-06-01", "22:00", "Asia/Bangkok");
    const clockOut = localInputToIso(shiftDate("2099-06-01", 1), "06:00", "Asia/Bangkok");
    expect(clockOut).toBe("2099-06-01T23:00:00.000Z");
    expect(Date.parse(clockOut) - Date.parse(clockIn)).toBe(8 * 3600 * 1000);
  });

  it("localInputToIso gives a valid instant on a daylight saving change day", () => {
    // 01:30 does not exist on the spring-forward day and happens twice on the fall-back day.
    const gap = localInputToIso("2099-03-29", "01:30", "Europe/London");
    const twice = localInputToIso("2099-10-25", "01:30", "Europe/London");
    expect(Number.isNaN(Date.parse(gap))).toBe(false);
    expect(Number.isNaN(Date.parse(twice))).toBe(false);
    expect(gap.startsWith("2099-03-29T0")).toBe(true);
    expect(["2099-10-25T00:30:00.000Z", "2099-10-25T01:30:00.000Z"]).toContain(twice);
    expect(localInputToIso("2099-03-29", "12:00", "Europe/London")).toBe("2099-03-29T11:00:00.000Z");
    expect(localInputToIso("2099-10-25", "12:00", "Europe/London")).toBe("2099-10-25T12:00:00.000Z");
  });

  it("localInputToIso rejects loose input", () => {
    expect(() => localInputToIso("2099-06-01", "9:00", "Asia/Bangkok")).toThrow();
    expect(() => localInputToIso("2099-02-30", "09:00", "Asia/Bangkok")).toThrow();
    expect(() => localInputToIso("2099-06-01", "09:60", "Asia/Bangkok")).toThrow();
  });
});

import { formatDistance, parseLatLng } from "./attendance.logic";

describe("on-site helpers", () => {
  it("formats a distance", () => {
    expect(formatDistance(0)).toBe("0 m");
    expect(formatDistance(849.6)).toBe("850 m");
    expect(formatDistance(1234)).toBe("1.2 km");
  });

  it("reads typed coordinates", () => {
    expect(parseLatLng("13.7563, 100.5018")).toEqual({ latitude: 13.7563, longitude: 100.5018 });
    expect(parseLatLng("  -33.86 151.2  ")).toEqual({ latitude: -33.86, longitude: 151.2 });
    expect(parseLatLng("51,-0.12")).toEqual({ latitude: 51, longitude: -0.12 });
  });

  it("reads a pasted Google Maps link, preferring the pin over the map centre", () => {
    expect(parseLatLng("https://www.google.com/maps?q=13.7563,100.5018")).toEqual({ latitude: 13.7563, longitude: 100.5018 });
    expect(parseLatLng("https://www.google.com/maps/@13.75,100.5,17z")).toEqual({ latitude: 13.75, longitude: 100.5 });
    expect(
      parseLatLng("https://www.google.com/maps/place/Office/@13.75,100.5,17z/data=!3m1!4b1!4m6!3m5!8m2!3d13.7563!4d100.5018"),
    ).toEqual({ latitude: 13.7563, longitude: 100.5018 });
  });

  it("rejects text without a valid position", () => {
    for (const bad of ["", "office", "13.7563", "91, 100", "13, 181", "https://maps.app.goo.gl/abc123", "1, 2, 3"]) {
      expect(parseLatLng(bad)).toBeNull();
    }
  });
});
