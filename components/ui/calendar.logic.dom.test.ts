import { afterEach, describe, expect, it } from "vitest";
import {
  addDays,
  addMonths,
  formatDate,
  formatRange,
  getMonthWeeks,
  parseDate,
  parseRange,
  selectRangeDay,
  stepTime,
  withTime,
} from "./calendar.logic";

const originalTz = process.env.TZ;
afterEach(() => {
  if (originalTz === undefined) delete process.env.TZ;
  else process.env.TZ = originalTz;
});

const day = { dateFormat: "mm/dd/yy" } as const;
const parts = (date: Date) => [
  date.getFullYear(),
  date.getMonth() + 1,
  date.getDate(),
  date.getHours(),
  date.getMinutes(),
];

describe("format and parse", () => {
  const date = new Date(2026, 0, 5, 9, 7, 30);

  it("formats every pattern in use", () => {
    expect(formatDate(date, day)).toBe("01/05/2026");
    expect(formatDate(date, { dateFormat: "dd/mm/yy" })).toBe("05/01/2026");
    expect(formatDate(date, { dateFormat: "mm/yy" })).toBe("01/2026");
    expect(formatDate(date, { ...day, showTime: true })).toBe(
      "01/05/2026 09:07",
    );
    expect(formatDate(date, { ...day, timeOnly: true })).toBe("09:07");
    expect(formatDate(null, day)).toBe("");
    expect(formatDate(new Date("nope"), day)).toBe("");
  });

  it("formats complete and half-picked ranges", () => {
    expect(formatRange([date, null], day)).toBe("01/05/2026");
    expect(formatRange([date, new Date(2026, 1, 1)], day)).toBe(
      "01/05/2026 - 02/01/2026",
    );
    expect(formatRange(null, day)).toBe("");
  });

  it("parses complete dates and rejects partial or impossible ones", () => {
    expect(parts(parseDate("1/5/2026", day)!)).toEqual([2026, 1, 5, 0, 0]);
    expect(parts(parseDate("05/2026", { dateFormat: "mm/yy" })!)).toEqual([
      2026, 5, 1, 0, 0,
    ]);
    expect(
      parts(parseDate("01/05/2026 23:59", { ...day, showTime: true })!),
    ).toEqual([2026, 1, 5, 23, 59]);
    expect(
      parts(parseDate("07:30", { ...day, timeOnly: true }, date)!),
    ).toEqual([2026, 1, 5, 7, 30]);
    for (const text of [
      "",
      "1/5/26",
      "02/30/2026",
      "13/01/2026",
      "01/05/2026 09:00",
      "abc",
    ]) {
      expect(parseDate(text, day)).toBeNull();
    }
    expect(parseDate("24:00", { ...day, timeOnly: true })).toBeNull();
    expect(parseDate("02/29/2028", day)).not.toBeNull();
    expect(parseDate("02/29/2026", day)).toBeNull();
  });

  it("parses only ordered ranges", () => {
    expect(parseRange("01/05/2026 - 01/07/2026", day)).toHaveLength(2);
    expect(parseRange("01/07/2026 - 01/05/2026", day)).toBeNull();
    expect(parseRange("01/07/2026", day)).toBeNull();
  });
});

describe("range selection", () => {
  const a = new Date(2026, 0, 30);
  const b = new Date(2026, 1, 2);
  it("emits [start, null], completes in order, then restarts", () => {
    expect(selectRangeDay(null, a)).toEqual([a, null]);
    expect(selectRangeDay([a, null], b)).toEqual([a, b]);
    expect(selectRangeDay([b, null], a)).toEqual([a, b]);
    expect(selectRangeDay([a, null], a)).toEqual([a, a]);
    expect(selectRangeDay([a, b], b)).toEqual([b, null]);
    expect(selectRangeDay([null, null], b)).toEqual([b, null]);
  });
});

describe("month boundaries", () => {
  it("builds full weeks around a month", () => {
    const weeks = getMonthWeeks(2026, 7); // August 2026 starts on a Saturday.
    expect(weeks).toHaveLength(6);
    expect(parts(weeks[0][0]).slice(0, 3)).toEqual([2026, 7, 26]);
    expect(parts(weeks[5][6]).slice(0, 3)).toEqual([2026, 9, 5]);
    expect(getMonthWeeks(2026, 1)).toHaveLength(4); // Exactly four weeks.
  });

  it("keeps the day inside a shorter month and crosses years", () => {
    expect(parts(addMonths(new Date(2026, 0, 31), 1)).slice(0, 3)).toEqual([
      2026, 2, 28,
    ]);
    expect(parts(addMonths(new Date(2028, 1, 29), 12)).slice(0, 3)).toEqual([
      2029, 2, 28,
    ]);
    expect(parts(addMonths(new Date(2026, 0, 15), -1)).slice(0, 3)).toEqual([
      2025, 12, 15,
    ]);
    expect(parts(addDays(new Date(2026, 11, 31), 1)).slice(0, 3)).toEqual([
      2027, 1, 1,
    ]);
  });
});

describe("DST boundaries", () => {
  it("lists every day once when the clocks change", () => {
    process.env.TZ = "America/New_York";
    expect(new Date(2026, 6, 1).getTimezoneOffset()).toBe(240);
    for (const month of [2, 10]) {
      const days = getMonthWeeks(2026, month)
        .flat()
        .filter((d) => d.getMonth() === month);
      expect(days.map((d) => d.getDate())).toEqual(
        Array.from({ length: month === 2 ? 31 : 30 }, (_, i) => i + 1),
      );
      expect(days.every((d) => d.getHours() === 0)).toBe(true);
    }
    expect(parts(addDays(new Date(2026, 10, 1), 1))).toEqual([
      2026, 11, 2, 0, 0,
    ]);
  });

  it("keeps the day when its midnight does not exist", () => {
    process.env.TZ = "America/Santiago"; // Clocks skip 00:00 on 6 Sep 2026.
    expect(new Date(2026, 8, 6).getHours()).toBe(1);
    const days = getMonthWeeks(2026, 8)
      .flat()
      .filter((d) => d.getMonth() === 8);
    expect(days.map((d) => d.getDate())).toEqual(
      Array.from({ length: 30 }, (_, i) => i + 1),
    );
    expect(parts(parseDate("09/06/2026", day)!).slice(0, 3)).toEqual([
      2026, 9, 6,
    ]);
  });

  it("steps over the skipped hour in both directions", () => {
    process.env.TZ = "America/New_York";
    const one = new Date(2026, 2, 8, 1, 30);
    const three = stepTime(one, "hour", 1);
    expect(three.getHours()).toBe(3);
    expect(stepTime(three, "hour", -1).getHours()).toBe(1);
  });
});

describe("time", () => {
  it("wraps inside the same day", () => {
    const late = new Date(2026, 0, 31, 23, 59);
    expect(parts(stepTime(late, "hour", 1))).toEqual([2026, 1, 31, 0, 59]);
    expect(parts(stepTime(late, "minute", 1))).toEqual([2026, 1, 31, 23, 0]);
    expect(parts(stepTime(new Date(2026, 0, 31), "hour", -1))).toEqual([
      2026, 1, 31, 23, 0,
    ]);
  });
  it("copies hours and minutes onto another day", () => {
    const result = withTime(
      new Date(2026, 1, 1),
      new Date(2025, 5, 5, 8, 45, 12),
    );
    expect(parts(result)).toEqual([2026, 2, 1, 8, 45]);
    expect(result.getSeconds()).toBe(0);
  });
});
