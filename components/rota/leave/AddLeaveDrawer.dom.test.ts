// @vitest-environment jsdom
import React from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { RotaShift } from "../../../models";

const { act } = React as unknown as { act: (cb: () => unknown) => void };
const asyncAct = act as unknown as (cb: () => Promise<void>) => Promise<void>;

const mocks = vi.hoisted(() => ({
  add: vi.fn(async (_: unknown): Promise<any> => ({ created: 1, skipped: [] })),
  preview: vi.fn(async (_: unknown): Promise<any> => ({})),
}));

vi.mock("../../../react-query/rota", () => ({
  useAddLeave: () => ({ mutateAsync: mocks.add, isPending: false }),
  usePreviewLeave: () => ({ mutateAsync: mocks.preview, isPending: false }),
}));
vi.mock("../../ui/swal", () => ({ default: { fire: vi.fn() } }));

import AddLeaveDrawer from "./AddLeaveDrawer";

const staff = [
  { id: "s1", name: "Ann" },
  { id: "s2", name: "Bo" },
];
const locations = [{ id: "l1", name: "Bangkok", timezone: "Asia/Bangkok", isArchived: false }] as never[];
const noClash = { days: [], totalDays: 1.5, clashingShifts: [], othersOff: [{ name: "Cy", date: "2026-12-14" }] };

let container: HTMLDivElement;
let root: Root;
const onClose = vi.fn();

beforeEach(() => {
  vi.useFakeTimers();
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  mocks.add.mockReset();
  mocks.add.mockResolvedValue({ created: 1, skipped: [] });
  mocks.preview.mockReset();
  mocks.preview.mockResolvedValue(noClash);
  onClose.mockClear();
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.useRealTimers();
});

const flush = () => asyncAct(async () => { await vi.advanceTimersByTimeAsync(350); });
const render = async () => {
  await asyncAct(async () => {
    root.render(React.createElement(AddLeaveDrawer, { staff, locations, onClose }));
  });
};
const q = <T extends Element>(sel: string) => document.body.querySelector(sel) as T | null;
const submit = () => q<HTMLButtonElement>('button[type="submit"]')!;

function setValue(el: HTMLInputElement | HTMLTextAreaElement, value: string) {
  const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement : HTMLInputElement;
  const setter = Object.getOwnPropertyDescriptor(proto.prototype, "value")!.set!;
  act(() => {
    setter.call(el, value);
    el.dispatchEvent(new Event("input", { bubbles: true }));
  });
}
const pickStaff = (id: string) => act(() => q<HTMLInputElement>(`input[data-staff="${id}"]`)!.click());
const setDates = async (start = "2026-12-14", end = "2026-12-15") => {
  setValue(q<HTMLInputElement>("#leave-start")!, start);
  setValue(q<HTMLInputElement>("#leave-end")!, end);
  await flush();
};

describe("AddLeaveDrawer", () => {
  it("disables submit until an employee and both dates are chosen", async () => {
    await render();
    expect(submit().disabled).toBe(true);
    pickStaff("s1");
    expect(submit().disabled).toBe(true);
    setValue(q<HTMLInputElement>("#leave-start")!, "2026-12-14");
    expect(submit().disabled).toBe(true);
    await setDates();
    expect(submit().disabled).toBe(false);
  });

  it("labels the button with the counted days and explains whose days they are", async () => {
    await render();
    pickStaff("s1");
    pickStaff("s2");
    await setDates();
    expect(submit().textContent).toBe("Add 1½ days");
    expect(document.body.textContent).toContain("Days shown for Ann");
    expect(document.body.textContent).toContain("Cy");
  });

  it("rejects a message over 300 characters and does not submit", async () => {
    await render();
    pickStaff("s1");
    await setDates();
    setValue(q<HTMLTextAreaElement>("#leave-message")!, "x".repeat(301));
    expect(document.body.textContent).toContain("301/300");
    expect(document.body.textContent).toContain("Visible to the employee");
    await asyncAct(async () => submit().click());
    expect(document.body.textContent).toContain("300 characters or fewer");
    expect(mocks.add).not.toHaveBeenCalled();
  });

  it("submits startHalf pm when the start toggle is on pm", async () => {
    await render();
    pickStaff("s1");
    await setDates();
    act(() => q<HTMLButtonElement>('#leave-start-half [data-half="pm"]')!.click());
    await flush();
    await asyncAct(async () => submit().click());
    expect(mocks.add).toHaveBeenCalledWith({
      staffIds: ["s1"],
      type: "holiday",
      startDate: "2026-12-14",
      startHalf: "pm",
      endDate: "2026-12-15",
      endHalf: "pm",
      paid: true,
      message: null,
      shiftAction: "keep",
    });
  });

  it("requires a shift choice when the preview shows clashing shifts", async () => {
    mocks.preview.mockResolvedValue({
      ...noClash,
      clashingShifts: [{ id: "sh", locationId: "l1", startAt: "2026-12-14T02:00:00.000Z", endAt: "2026-12-14T10:00:00.000Z" } as RotaShift],
    });
    await render();
    pickStaff("s1");
    await setDates();
    expect(submit().disabled).toBe(true);
    act(() => q<HTMLInputElement>('input[type="radio"][value="keep"]')!.click());
    expect(submit().disabled).toBe(false);
  });

  it("lists every skipped person by name with the reason", async () => {
    mocks.add.mockResolvedValue({
      created: 1,
      skipped: [{ staffId: "s2", reason: "Overlaps existing leave" }],
    });
    await render();
    pickStaff("s1");
    pickStaff("s2");
    await setDates();
    await asyncAct(async () => submit().click());
    expect(document.body.textContent).toContain("1 leave record added");
    expect(document.body.textContent).toContain("Bo");
    expect(document.body.textContent).toContain("Overlaps existing leave");
    expect(onClose).not.toHaveBeenCalled();
  });

  it("cannot submit until the preview of the current inputs has returned", async () => {
    await render();
    pickStaff("s1");
    setValue(q<HTMLInputElement>("#leave-start")!, "2026-12-14");
    setValue(q<HTMLInputElement>("#leave-end")!, "2026-12-15");
    expect(submit().disabled).toBe(true); // typed, preview not yet fired
    await asyncAct(async () => { await vi.advanceTimersByTimeAsync(100); });
    expect(mocks.preview).not.toHaveBeenCalled(); // debounced
    await flush();
    expect(mocks.preview).toHaveBeenCalledTimes(1);
    expect(submit().disabled).toBe(false);
  });

  it("clears a chosen shift action when the dates change, until the new preview resolves", async () => {
    mocks.preview.mockResolvedValue({
      ...noClash,
      clashingShifts: [{ id: "sh", locationId: "l1", startAt: "2026-12-14T02:00:00.000Z", endAt: "2026-12-14T10:00:00.000Z" } as RotaShift],
    });
    await render();
    pickStaff("s1");
    await setDates();
    act(() => q<HTMLInputElement>('input[type="radio"][value="delete"]')!.click());
    expect(submit().disabled).toBe(false);
    setValue(q<HTMLInputElement>("#leave-end")!, "2026-12-16");
    expect(submit().disabled).toBe(true); // old preview no longer counts
    await flush();
    expect(q<HTMLInputElement>('input[type="radio"][value="delete"]')!.checked).toBe(false);
    expect(submit().disabled).toBe(true);
    act(() => q<HTMLInputElement>('input[type="radio"][value="keep"]')!.click());
    expect(submit().disabled).toBe(false);
  });

  it("returning to earlier inputs (A, B, A) never shows the old result as current", async () => {
    const clash = { id: "sh", locationId: "l1", startAt: "2026-12-14T02:00:00.000Z", endAt: "2026-12-14T10:00:00.000Z" } as RotaShift;
    mocks.preview.mockResolvedValue({ ...noClash, clashingShifts: [clash] });
    await render();
    pickStaff("s1");
    await setDates("2026-12-14", "2026-12-15"); // A
    act(() => q<HTMLInputElement>('input[type="radio"][value="delete"]')!.click());
    setValue(q<HTMLInputElement>("#leave-end")!, "2026-12-16"); // B, still debouncing
    setValue(q<HTMLInputElement>("#leave-end")!, "2026-12-15"); // back to A before anything fetched
    expect(mocks.preview).toHaveBeenCalledTimes(1);
    expect(submit().disabled).toBe(true);
    expect(q('input[type="radio"][value="delete"]')).toBeNull(); // no stale clash list
    await asyncAct(async () => { await vi.advanceTimersByTimeAsync(100); });
    expect(submit().disabled).toBe(true);
    expect(q('input[type="radio"][value="delete"]')).toBeNull();
    await flush();
    expect(mocks.preview).toHaveBeenCalledTimes(2);
    expect(q<HTMLInputElement>('input[type="radio"][value="delete"]')!.checked).toBe(false);
    expect(submit().disabled).toBe(true);
  });

  it("shows an invalid span inline at once and uses it as the disabled reason", async () => {
    await render();
    pickStaff("s1");
    await setDates("2026-12-15", "2026-12-14");
    expect(document.body.textContent).toContain("End date must not be before the start date");
    expect(document.body.textContent).not.toContain("Waiting for the clash check");
    expect(submit().disabled).toBe(true);
  });

  it("a failed preview for one of two people is reported and blocks delete", async () => {
    mocks.preview.mockImplementation(async (b: any) =>
      b.staffId === "s2"
        ? Promise.reject({ message: "Staff member not found" })
        : { ...noClash, clashingShifts: [{ id: "sh", locationId: "l1", startAt: "2026-12-14T02:00:00.000Z", endAt: "2026-12-14T10:00:00.000Z" } as RotaShift] },
    );
    await render();
    pickStaff("s1");
    pickStaff("s2");
    await setDates();
    expect(document.body.textContent).toContain("could not be checked for 1 person");
    expect(document.body.textContent).toContain("Bo");
    expect(q<HTMLInputElement>('input[type="radio"][value="delete"]')!.disabled).toBe(true);
    act(() => q<HTMLInputElement>('input[type="radio"][value="keep"]')!.click());
    expect(submit().disabled).toBe(true); // needs the acknowledgement
    act(() => q<HTMLInputElement>("#leave-ack")!.click());
    expect(submit().disabled).toBe(false);
    await asyncAct(async () => submit().click());
    expect(mocks.add).toHaveBeenCalledWith(expect.objectContaining({ shiftAction: "keep" }));
  });

  it("checks every selected person, in batches of five", async () => {
    const many = Array.from({ length: 12 }, (_, i) => ({ id: `m${i}`, name: `P${i}` }));
    await asyncAct(async () => {
      root.render(React.createElement(AddLeaveDrawer, { staff: many, locations, onClose }));
    });
    many.forEach((m) => pickStaff(m.id));
    await setDates();
    const ids = mocks.preview.mock.calls.map((c: any) => c[0].staffId);
    expect(new Set(ids).size).toBe(12);
    expect(document.body.textContent).toContain("applies to everyone selected");
    expect(document.body.textContent).toContain("Days shown for P0");
  });

  it("over 25 people: previews only 25, says so, keep only", async () => {
    const many = Array.from({ length: 26 }, (_, i) => ({ id: `m${i}`, name: `P${i}` }));
    mocks.preview.mockResolvedValue({
      ...noClash,
      clashingShifts: [{ id: "sh", locationId: "l1", startAt: "2026-12-14T02:00:00.000Z", endAt: "2026-12-14T10:00:00.000Z" } as RotaShift],
    });
    await asyncAct(async () => {
      root.render(React.createElement(AddLeaveDrawer, { staff: many, locations, onClose }));
    });
    many.forEach((m) => pickStaff(m.id));
    await setDates();
    const ids = new Set(mocks.preview.mock.calls.map((c: any) => c[0].staffId));
    expect(ids.size).toBe(25);
    expect(ids.has("m25")).toBe(false);
    expect(document.body.textContent).toContain("first 25 of 26");
    expect(q<HTMLInputElement>('input[type="radio"][value="delete"]')!.disabled).toBe(true);
    act(() => q<HTMLInputElement>('input[type="radio"][value="keep"]')!.click());
    expect(submit().disabled).toBe(true);
    act(() => q<HTMLInputElement>("#leave-ack")!.click());
    expect(submit().disabled).toBe(false);
  });
});
