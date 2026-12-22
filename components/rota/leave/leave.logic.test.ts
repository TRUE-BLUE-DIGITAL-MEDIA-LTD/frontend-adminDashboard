import { describe, expect, it } from "vitest";
import type { LeaveSummaryRow, PendingLeave, RotaLeave, RotaShift } from "../../../models";
import {
  MESSAGE_MAX,
  MORE_TYPES,
  PREVIEW_BATCH,
  PREVIEW_CAP,
  PREVIEW_MAX,
  VISIBLE_TYPES,
  addLeaveSubmitState,
  buildAddPayload,
  buildDecideBody,
  buildSummaryRow,
  buildUpdateBody,
  canSubmitAdd,
  decideEnabled,
  describeShift,
  describeShiftLabelled,
  exceedsRemaining,
  formatDate,
  formatLeaveRange,
  initialAddValues,
  initialEditValues,
  isAlreadyDecided,
  remainingClass,
  mergePreviews,
  previewTargets,
  spanProblem,
  submitLabel,
  toneClass,
  validateAddLeave,
  validateEdit,
} from "./leave.logic";

const row = (over: Partial<LeaveSummaryRow["balance"]> = {}): LeaveSummaryRow => ({
  staffId: "s1",
  name: "Ann",
  image: "",
  balance: {
    allowance: 25.5,
    used: 0.5,
    pending: 0,
    remaining: 25,
    months: [0, 1.5, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.5],
    ...over,
  },
});

describe("buildSummaryRow", () => {
  it("formats halves with formatDays and blanks zero months", () => {
    const vm = buildSummaryRow(row(), [], 2026);
    expect(vm.allowance).toBe("25½");
    expect(vm.used).toBe("½");
    expect(vm.remaining).toBe("25");
    expect(vm.months).toEqual(["–", "1½", "–", "–", "–", "–", "–", "–", "–", "–", "–", "½"]);
    expect(vm.tone).toBe("ok");
  });
  it("flags an override for exactly the viewed year", () => {
    expect(buildSummaryRow(row(), [{ year: 2026, days: 25.5 }], 2026).hasOverride).toBe(true);
    expect(buildSummaryRow(row(), [{ year: 2027, days: 20 }], 2026).hasOverride).toBe(false);
    expect(buildSummaryRow(row(), undefined, 2026).hasOverride).toBe(false);
  });
  it("a null allowance has no text and a dash remaining", () => {
    const vm = buildSummaryRow(row({ allowance: null, remaining: null }), [], 2026);
    expect(vm.allowance).toBeNull();
    expect(vm.remaining).toBe("–");
    expect(vm.tone).toBe("ok");
  });
  it("tone follows remainingTone", () => {
    expect(buildSummaryRow(row({ remaining: 2 }), [], 2026).tone).toBe("low");
    expect(buildSummaryRow(row({ remaining: 0 }), [], 2026).tone).toBe("none");
    expect(toneClass("ok")).not.toBe(toneClass("none"));
    expect(toneClass("low")).not.toBe(toneClass("none"));
  });
});

describe("leave types", () => {
  it("shows three pills and the rest under More", () => {
    expect(VISIBLE_TYPES).toEqual(["holiday", "sickness", "public_holiday"]);
    expect(MORE_TYPES).toHaveLength(10);
    expect(MORE_TYPES).not.toContain("holiday");
    expect(MORE_TYPES).toContain("other");
  });
});

describe("add-leave form", () => {
  const ok = () => ({
    ...initialAddValues(),
    staffIds: ["s1"],
    startDate: "2026-12-14",
    endDate: "2026-12-15",
  });

  it("defaults to full days, holiday, paid", () => {
    expect(initialAddValues()).toMatchObject({
      staffIds: [],
      type: "holiday",
      startHalf: "am",
      endHalf: "pm",
      paid: true,
      message: "",
    });
  });
  it("needs an employee, both dates, and a shift choice when shifts clash", () => {
    expect(canSubmitAdd(initialAddValues(), 0, null)).toBe(false);
    expect(canSubmitAdd({ ...ok(), staffIds: [] }, 0, null)).toBe(false);
    expect(canSubmitAdd({ ...ok(), endDate: "" }, 0, null)).toBe(false);
    expect(canSubmitAdd(ok(), 0, null)).toBe(true);
    expect(canSubmitAdd(ok(), 2, null)).toBe(false);
    expect(canSubmitAdd(ok(), 2, "keep")).toBe(true);
  });
  it("rejects a message over 300 characters", () => {
    expect(MESSAGE_MAX).toBe(300);
    expect(validateAddLeave({ ...ok(), message: "x".repeat(300) })).toEqual({});
    expect(validateAddLeave({ ...ok(), message: "x".repeat(301) }).message).toBeTruthy();
  });
  it("rejects an end before the start, and a same-day pm-to-am span", () => {
    expect(validateAddLeave({ ...ok(), endDate: "2026-12-13" }).endDate).toBeTruthy();
    expect(
      validateAddLeave({ ...ok(), endDate: "2026-12-14", startHalf: "pm", endHalf: "am" }).endDate,
    ).toBeTruthy();
    expect(
      validateAddLeave({ ...ok(), endDate: "2026-12-14", startHalf: "pm", endHalf: "pm" }),
    ).toEqual({});
  });
  it("builds the contract body field for field", () => {
    expect(
      buildAddPayload({ ...ok(), startHalf: "pm", message: "  trip  " }, 0, null),
    ).toEqual({
      staffIds: ["s1"],
      type: "holiday",
      startDate: "2026-12-14",
      startHalf: "pm",
      endDate: "2026-12-15",
      endHalf: "pm",
      paid: true,
      message: "trip",
      shiftAction: "keep",
    });
    const blank = buildAddPayload(ok(), 0, null);
    expect(blank.message).toBeNull();
    expect(buildAddPayload(ok(), 3, "delete").shiftAction).toBe("delete");
    expect(buildAddPayload({ ...ok(), paid: false }, 3, "keep").paid).toBe(false);
  });
});

describe("submitLabel", () => {
  it("shows counted days", () => {
    expect(submitLabel(1.5)).toBe("Add 1½ days");
    expect(submitLabel(1)).toBe("Add 1 day");
    expect(submitLabel(0.5)).toBe("Add ½ day");
    expect(submitLabel(3)).toBe("Add 3 days");
    expect(submitLabel(null)).toBe("Add leave");
    expect(submitLabel(0)).toBe("Add leave");
  });
});

describe("previews", () => {
  it("caps the people fetched at five", () => {
    expect(PREVIEW_CAP).toBe(5);
    expect(previewTargets(["a", "b", "c", "d", "e", "f", "g"])).toEqual(["a", "b", "c", "d", "e"]);
    expect(previewTargets(["a"])).toEqual(["a"]);
  });
  it("merges days from the first and dedupes clashes and colleagues", () => {
    const shift = (id: string) => ({ id }) as RotaShift;
    const merged = mergePreviews([
      { days: [], totalDays: 2, clashingShifts: [shift("x")], othersOff: [{ name: "Bo", date: "2026-12-14" }] },
      { days: [], totalDays: 3, clashingShifts: [shift("x"), shift("y")], othersOff: [{ name: "Bo", date: "2026-12-14" }, { name: "Cy", date: "2026-12-15" }] },
    ]);
    expect(merged.totalDays).toBe(2);
    expect(merged.clashingShifts.map((s) => s.id)).toEqual(["x", "y"]);
    expect(merged.othersOff).toHaveLength(2);
  });
});

describe("decide dialog", () => {
  it("only blocks Approve, only with clashes, until a choice is made", () => {
    expect(decideEnabled(false, "ready", 3, null)).toBe(true);
    expect(decideEnabled(true, "ready", 0, null)).toBe(true);
    expect(decideEnabled(true, "ready", 2, null)).toBe(false);
    expect(decideEnabled(true, "ready", 2, "delete")).toBe(true);
    expect(decideEnabled(true, "loading", 0, null)).toBe(false);
    expect(decideEnabled(true, "error", 0, null)).toBe(true);
  });
  it("builds the body; deny never carries a shift action", () => {
    expect(buildDecideBody(true, " ok ", 2, "delete")).toEqual({
      approve: true,
      managerMessage: "ok",
      shiftAction: "delete",
    });
    expect(buildDecideBody(true, "", 0, null)).toEqual({ approve: true, shiftAction: "keep" });
    expect(buildDecideBody(false, "no", 2, "delete")).toEqual({ approve: false, managerMessage: "no" });
  });
});

describe("pending requests", () => {
  const pending = (days: { date: string; year: number; amount: number }[], remaining: number | null) =>
    ({
      type: "holiday",
      totalDays: days.reduce((s, d) => s + d.amount, 0),
      days,
      balance: { allowance: 10, used: 0, pending: 0, remaining, months: [] },
    }) as unknown as PendingLeave;
  it("never warns for types that do not use the holiday allowance", () => {
    const d = [{ date: "2026-12-14", year: 2026, amount: 3 }];
    expect(exceedsRemaining({ ...pending(d, 2), type: "sickness" }, 2026)).toBe(false);
  });

  it("warns only when this year's days exceed this year's remaining", () => {
    const d = [{ date: "2026-12-14", year: 2026, amount: 3 }];
    expect(exceedsRemaining(pending(d, 2), 2026)).toBe(true);
    expect(exceedsRemaining(pending(d, 3), 2026)).toBe(false);
    expect(exceedsRemaining(pending(d, null), 2026)).toBe(false);
    expect(exceedsRemaining(pending([{ date: "2027-01-04", year: 2027, amount: 3 }], 0), 2026)).toBe(false);
  });
});

describe("dates", () => {
  it("formats calendar dates without timezone shifts", () => {
    expect(formatDate("2026-12-14")).toBe("Mon 14 Dec 2026");
    expect(formatDate("2027-01-01")).toBe("Fri 1 Jan 2027");
  });
  it("describes ranges and halves", () => {
    const r = (a: string, sh: "am" | "pm", b: string, eh: "am" | "pm") => ({
      startDate: a, startHalf: sh, endDate: b, endHalf: eh,
    });
    expect(formatLeaveRange(r("2026-12-14", "am", "2026-12-14", "pm"))).toBe("Mon 14 Dec 2026");
    expect(formatLeaveRange(r("2026-12-14", "am", "2026-12-14", "am"))).toBe("Mon 14 Dec 2026 (morning)");
    expect(formatLeaveRange(r("2026-12-14", "pm", "2026-12-14", "pm"))).toBe("Mon 14 Dec 2026 (afternoon)");
    expect(formatLeaveRange(r("2026-12-14", "pm", "2026-12-16", "am"))).toBe(
      "Mon 14 Dec 2026 (from midday) – Wed 16 Dec 2026 (until midday)",
    );
  });
  it("shows a shift in its location's timezone", () => {
    const shift = { startAt: "2026-12-14T02:00:00.000Z", endAt: "2026-12-14T10:30:00.000Z" } as RotaShift;
    expect(describeShift(shift, "Asia/Bangkok")).toBe("Mon 14 Dec, 09:00–17:30");
    expect(describeShift(shift, "Not/AZone")).toBe("Mon 14 Dec, 02:00–10:30");
    expect(describeShift(shift)).toBe("Mon 14 Dec, 02:00–10:30");
  });
});

describe("describeShiftLabelled", () => {
  const shift = { startAt: "2026-12-14T02:00:00.000Z", endAt: "2026-12-14T10:30:00.000Z" } as RotaShift;
  it("adds no label when the zone is known", () => {
    expect(describeShiftLabelled(shift, "Asia/Bangkok")).toBe("Mon 14 Dec, 09:00–17:30");
  });
  it("labels the fallback to UTC when the zone is missing or invalid", () => {
    expect(describeShiftLabelled(shift)).toBe("Mon 14 Dec, 02:00–10:30 (UTC)");
    expect(describeShiftLabelled(shift, "Not/AZone")).toBe("Mon 14 Dec, 02:00–10:30 (UTC)");
  });
});

describe("edit record", () => {
  const leave = {
    id: "l1",
    staffId: "s1",
    type: "holiday",
    startDate: "2026-12-14",
    startHalf: "am",
    endDate: "2026-12-15",
    endHalf: "pm",
    paid: true,
    message: "hi",
    managerMessage: null,
  } as RotaLeave;

  it("sends only changed fields, blank messages become null", () => {
    const init = initialEditValues(leave);
    expect(buildUpdateBody(init, init)).toEqual({});
    expect(buildUpdateBody(init, { ...init, endHalf: "am", paid: false })).toEqual({
      endHalf: "am",
      paid: false,
    });
    expect(buildUpdateBody(init, { ...init, message: "  " })).toEqual({ message: null });
    expect(buildUpdateBody(init, { ...init, managerMessage: "seen" })).toEqual({ managerMessage: "seen" });
    expect(buildUpdateBody(init, { ...init, managerMessage: "" })).toEqual({});
  });
  it("validates dates and message length", () => {
    const init = initialEditValues(leave);
    expect(validateEdit(init)).toEqual({});
    expect(validateEdit({ ...init, startDate: "" }).startDate).toBeTruthy();
    expect(validateEdit({ ...init, endDate: "2026-12-01" }).endDate).toBeTruthy();
    expect(validateEdit({ ...init, message: "x".repeat(501) }).message).toBeTruthy();
  });
});

describe("addLeaveSubmitState", () => {
  const base = {
    previewing: false,
    previewComplete: true,
    failedCount: 0,
    clashCount: 0,
    shiftAction: null as "keep" | "delete" | null,
    acknowledged: false,
    selectedCount: 2,
  };
  it("waits for a completed preview of the current inputs", () => {
    expect(addLeaveSubmitState({ ...base, previewing: true }).canSubmit).toBe(false);
    expect(addLeaveSubmitState({ ...base, previewComplete: false }).canSubmit).toBe(false);
    expect(addLeaveSubmitState(base)).toMatchObject({ canSubmit: true, deleteAvailable: true, reason: null });
  });
  it("needs a shift choice when shifts clash", () => {
    expect(addLeaveSubmitState({ ...base, clashCount: 1 }).canSubmit).toBe(false);
    expect(addLeaveSubmitState({ ...base, clashCount: 1, shiftAction: "delete" }).canSubmit).toBe(true);
  });
  it("any failed check makes delete unavailable and needs the acknowledgement", () => {
    const failed = { ...base, failedCount: 1, clashCount: 1, shiftAction: "keep" as const };
    expect(addLeaveSubmitState(failed)).toMatchObject({ canSubmit: false, deleteAvailable: false, needsAcknowledge: true });
    expect(addLeaveSubmitState({ ...failed, acknowledged: true }).canSubmit).toBe(true);
    expect(addLeaveSubmitState({ ...failed, acknowledged: true, shiftAction: "delete" }).canSubmit).toBe(false);
    expect(addLeaveSubmitState({ ...base, failedCount: 1 }).canSubmit).toBe(false);
    expect(addLeaveSubmitState({ ...base, failedCount: 1, acknowledged: true }).canSubmit).toBe(true);
  });
  it("more than 25 people: keep only, acknowledgement required", () => {
    expect(PREVIEW_MAX).toBe(25);
    expect(PREVIEW_BATCH).toBe(5);
    const s = addLeaveSubmitState({ ...base, selectedCount: 26 });
    expect(s).toMatchObject({ canSubmit: false, deleteAvailable: false });
    expect(addLeaveSubmitState({ ...base, selectedCount: 25 }).deleteAvailable).toBe(true);
    expect(addLeaveSubmitState({ ...base, selectedCount: 26, acknowledged: true }).canSubmit).toBe(true);
  });
});

describe("mergePreviews keeps distinct people with the same name", () => {
  it("counts a name twice when one preview lists it twice", () => {
    const p = (off: { name: string; date: string }[]) => ({ days: [], totalDays: 1, clashingShifts: [], othersOff: off });
    const merged = mergePreviews([
      p([{ name: "Sam", date: "2026-12-14" }, { name: "Sam", date: "2026-12-14" }]),
      p([{ name: "Sam", date: "2026-12-14" }]),
    ]);
    expect(merged.othersOff).toHaveLength(2);
  });
});

describe("misc", () => {
  it("recognises the lost-race 409", () => {
    expect(isAlreadyDecided({ statusCode: 409, message: "Already decided" })).toBe(true);
    expect(isAlreadyDecided({ statusCode: 400, message: "x" })).toBe(false);
    expect(isAlreadyDecided(new Error("boom"))).toBe(false);
  });
  it("a null remaining is muted, not the ok colour", () => {
    expect(remainingClass(null)).toBe("text-fg-subtle");
    expect(remainingClass(10)).toBe(toneClass("ok"));
  });
});

describe("spanProblem", () => {
  const v = { startDate: "2026-12-14", startHalf: "am", endDate: "2026-12-13", endHalf: "pm" } as const;
  it("explains a filled but invalid span, and stays quiet otherwise", () => {
    expect(spanProblem(v)).toMatch(/before the start/);
    expect(spanProblem({ ...v, endDate: "2026-12-14", startHalf: "pm", endHalf: "am" })).toBe("Leave must end after it starts");
    expect(spanProblem({ ...v, endDate: "" })).toBeNull();
    expect(spanProblem({ ...v, endDate: "2026-12-15" })).toBeNull();
  });
});
