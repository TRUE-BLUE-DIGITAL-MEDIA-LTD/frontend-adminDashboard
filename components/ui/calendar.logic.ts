import type { Nullable } from "./types";

// Every value here is a local date. Days are built from year / month / day
// parts, never by adding milliseconds, so DST changes cannot shift a day.

export type DateFormat = "mm/dd/yy" | "dd/mm/yy" | "mm/yy";
export type RangeValue = (Date | null)[];

export type FormatOptions = {
  dateFormat: DateFormat;
  showTime?: boolean;
  timeOnly?: boolean;
};

export const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

export const WEEK_DAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

const pad = (n: number, length = 2) => String(n).padStart(length, "0");

export const isValidDate = (value: unknown): value is Date =>
  value instanceof Date && !Number.isNaN(value.getTime());

export const startOfDay = (date: Date) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate());

export const addDays = (date: Date, days: number) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);

/** Moves by whole months, keeping the day inside the target month. */
export const addMonths = (date: Date, months: number) => {
  const year = date.getFullYear();
  const month = date.getMonth() + months;
  const lastDay = new Date(year, month + 1, 0).getDate();
  return new Date(year, month, Math.min(date.getDate(), lastDay));
};

export const isSameDay = (a: Nullable<Date>, b: Nullable<Date>) =>
  isValidDate(a) &&
  isValidDate(b) &&
  startOfDay(a).getTime() === startOfDay(b).getTime();

/** The weeks shown for a month, Sunday first, with the neighbouring days. */
export const getMonthWeeks = (year: number, month: number): Date[][] => {
  const offset = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const weekCount = Math.ceil((offset + daysInMonth) / 7);
  return Array.from({ length: weekCount }, (_, week) =>
    Array.from(
      { length: 7 },
      (_, day) => new Date(year, month, 1 - offset + week * 7 + day),
    ),
  );
};

const formatTime = (date: Date) =>
  `${pad(date.getHours())}:${pad(date.getMinutes())}`;

export const formatDate = (
  date: Nullable<Date>,
  { dateFormat, showTime, timeOnly }: FormatOptions,
): string => {
  if (!isValidDate(date)) return "";
  if (timeOnly) return formatTime(date);
  // As in the original format tokens, "yy" is the four digit year.
  const text = dateFormat
    .replace("dd", pad(date.getDate()))
    .replace("mm", pad(date.getMonth() + 1))
    .replace("yy", pad(date.getFullYear(), 4));
  return showTime ? `${text} ${formatTime(date)}` : text;
};

export const formatRange = (
  value: Nullable<RangeValue>,
  options: FormatOptions,
): string => {
  const start = formatDate(value?.[0], options);
  const end = formatDate(value?.[1], options);
  return start && end ? `${start} - ${end}` : start;
};

/** Returns null when the text is not a complete, real date. */
export const parseDate = (
  text: string,
  { dateFormat, showTime, timeOnly }: FormatOptions,
  now = new Date(),
): Date | null => {
  let rest = text.trim();
  let hours = 0;
  let minutes = 0;

  if (showTime || timeOnly) {
    const time = rest.match(/(?:^|\s)(\d{1,2}):(\d{2})$/);
    if (time) {
      hours = Number(time[1]);
      minutes = Number(time[2]);
      if (hours > 23 || minutes > 59) return null;
      rest = rest.slice(0, time.index).trim();
    } else if (timeOnly) {
      return null;
    }
  }
  if (timeOnly) {
    if (rest) return null;
    return new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
      hours,
      minutes,
    );
  }

  const tokens = dateFormat.split("/");
  const parts = rest.split("/");
  if (parts.length !== tokens.length) return null;
  let year = 0;
  let month = 0;
  let day = 1;
  for (let i = 0; i < tokens.length; i++) {
    const isYear = tokens[i] === "yy";
    if (!(isYear ? /^\d{4}$/ : /^\d{1,2}$/).test(parts[i])) return null;
    const number = Number(parts[i]);
    if (isYear) year = number;
    else if (tokens[i] === "mm") month = number - 1;
    else day = number;
  }
  const date = new Date(year, month, day, hours, minutes);
  const isReal =
    date.getFullYear() === year &&
    date.getMonth() === month &&
    date.getDate() === day;
  return isReal ? date : null;
};

export const parseRange = (
  text: string,
  options: FormatOptions,
): RangeValue | null => {
  const parts = text.split(" - ");
  if (parts.length !== 2) return null;
  const start = parseDate(parts[0], options);
  const end = parseDate(parts[1], options);
  return start && end && end >= start ? [start, end] : null;
};

/** First pick gives [start, null], the second completes it, a third restarts. */
export const selectRangeDay = (
  value: Nullable<RangeValue>,
  day: Date,
): RangeValue => {
  const start = value?.[0];
  if (!isValidDate(start) || value?.[1]) return [day, null];
  return day >= start ? [start, day] : [day, start];
};

/** Puts the hours and minutes of `time` on `day`, with the seconds at zero. */
export const withTime = (day: Date, time: Date) =>
  new Date(
    day.getFullYear(),
    day.getMonth(),
    day.getDate(),
    time.getHours(),
    time.getMinutes(),
  );

export type TimeUnit = "hour" | "minute";

export const setTimePart = (date: Date, unit: TimeUnit, amount: number) => {
  const next = new Date(date);
  if (unit === "hour") next.setHours(amount);
  else next.setMinutes(amount);
  return next;
};

/** Steps one hour or minute and wraps inside the same day. */
export const stepTime = (date: Date, unit: TimeUnit, direction: 1 | -1) => {
  if (unit === "minute") {
    return setTimePart(date, unit, (date.getMinutes() + direction + 60) % 60);
  }
  let hour = date.getHours();
  let next = date;
  // An hour skipped by DST resolves to another one: keep going past it.
  for (let i = 0; i < 3; i++) {
    hour = (hour + direction + 24) % 24;
    next = setTimePart(date, unit, hour);
    if (next.getHours() === hour) break;
  }
  return next;
};
