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
