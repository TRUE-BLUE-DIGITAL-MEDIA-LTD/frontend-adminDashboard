import moment from "moment-timezone";
import type { RotaShift } from "../../models/rota.model";
import { shiftLocalDate } from "./grid";

/** Drafts whose local start date is within [from, to], and how many people they cover. */
export function draftSummary(
  shifts: RotaShift[],
  from: string,
  to: string,
  timezone: string,
): { shifts: number; people: number } {
  const people = new Set<string>();
  let count = 0;
  for (const s of shifts) {
    if (s.published) continue;
    const day = shiftLocalDate(s.startAt, timezone);
    if (day < from || day > to) continue;
    count += 1;
    people.add(s.staffId);
  }
  return { shifts: count, people: people.size };
}

export function publishPrompt(shifts: number, people: number): string {
  return `Publish ${shifts} ${shifts === 1 ? "shift" : "shifts"} and email ${people} ${people === 1 ? "person" : "people"}?`;
}

function dayRange(from: moment.Moment, to: moment.Moment): string {
  if (from.month() === to.month()) return `${from.format("D")} – ${to.format("D MMM")}`;
  return `${from.format("D MMM")} – ${to.format("D MMM")}`;
}

/** "Copy shifts from 30 Nov – 6 Dec into 7 – 13 Dec?" for the target Monday (plain calendar maths, no browser zone). */
export function copyWeekPrompt(weekStart: string): string {
  const target = moment.utc(weekStart, "YYYY-MM-DD", true);
  const source = target.clone().subtract(7, "days");
  return `Copy shifts from ${dayRange(source, source.clone().add(6, "days"))} into ${dayRange(target, target.clone().add(6, "days"))}?`;
}
