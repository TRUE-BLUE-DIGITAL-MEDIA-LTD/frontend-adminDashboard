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
vi.mock("sweetalert2", () => ({ default: { fire: vi.fn() } }));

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
});

const flush = () => asyncAct(async () => { await new Promise((r) => setTimeout(r, 0)); });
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

  it("previews at most five people", async () => {
    const many = Array.from({ length: 7 }, (_, i) => ({ id: `m${i}`, name: `P${i}` }));
    await asyncAct(async () => {
      root.render(React.createElement(AddLeaveDrawer, { staff: many, locations, onClose }));
    });
    many.forEach((m) => pickStaff(m.id));
    await setDates();
    expect(mocks.preview.mock.calls.length).toBeGreaterThan(0);
    const lastBatch = mocks.preview.mock.calls.slice(-5).map((c: any) => c[0].staffId);
    expect(new Set(lastBatch).size).toBe(5);
    expect(mocks.preview.mock.calls.every((c: any) => !["m5", "m6"].includes(c[0].staffId))).toBe(true);
    expect(document.body.textContent).toContain("first 5 of 7");
  });
});
