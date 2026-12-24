// @vitest-environment jsdom
import React from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { RotaLeave } from "../../../models";

const { act } = React as unknown as { act: (cb: () => unknown) => void };
const asyncAct = act as unknown as (cb: () => Promise<void>) => Promise<void>;

const mocks = vi.hoisted(() => ({
  request: vi.fn(async (_: unknown): Promise<any> => ({})),
  preview: vi.fn(async (_: unknown): Promise<any> => ({})),
}));

vi.mock("../../../react-query/rota", () => ({
  useRequestLeave: () => ({ mutateAsync: mocks.request, isPending: false }),
  usePreviewLeave: () => ({ mutateAsync: mocks.preview, isPending: false }),
}));
vi.mock("../../ui/swal", () => ({ default: { fire: vi.fn() } }));

import MyLeaveList from "./MyLeaveList";
import RequestHolidayForm from "./RequestHolidayForm";

let container: HTMLDivElement;
let root: Root;
const onClose = vi.fn();

beforeEach(() => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  vi.useFakeTimers();
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  mocks.request.mockReset();
  mocks.request.mockResolvedValue({});
  mocks.preview.mockReset();
  onClose.mockClear();
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.useRealTimers();
});

const settle = (ms = 400) => asyncAct(async () => { await vi.advanceTimersByTimeAsync(ms); });
const text = () => document.body.textContent ?? "";
const q = <T extends Element>(sel: string) => document.body.querySelector(sel) as T | null;
const send = () => q<HTMLButtonElement>('button[type="submit"]')!;

function setValue(el: HTMLInputElement | HTMLTextAreaElement, value: string) {
  const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement : HTMLInputElement;
  const setter = Object.getOwnPropertyDescriptor(proto.prototype, "value")!.set!;
  act(() => {
    setter.call(el, value);
    el.dispatchEvent(new Event("input", { bubbles: true }));
  });
}
const renderForm = async (remaining: number | null = 5, byYear?: Record<number, number | null>) => {
  await asyncAct(async () => {
    root.render(React.createElement(RequestHolidayForm, { staffId: "s1", remainingByYear: byYear ?? { 2026: remaining }, onClose }));
  });
};
const fill = async (start = "2026-12-14", end = "2026-12-15") => {
  setValue(q<HTMLInputElement>("#holiday-start")!, start);
  setValue(q<HTMLInputElement>("#holiday-end")!, end);
  await settle();
};
const ok = (totalDays: number, year = 2026) => ({ days: [{ date: `${year}-01-01`, year, amount: totalDays }], totalDays, clashingShifts: [], othersOff: [] });

describe("RequestHolidayForm", () => {
  it("shows the counted days from the preview", async () => {
    mocks.preview.mockResolvedValue(ok(1.5));
    await renderForm();
    await fill();
    expect(text()).toContain("1½ working days");
    expect(mocks.preview).toHaveBeenCalledWith({
      staffId: "s1", startDate: "2026-12-14", startHalf: "am", endDate: "2026-12-15", endHalf: "pm",
    });
    expect(send().disabled).toBe(false);
  });

  it("debounces: a quick second edit makes one preview call", async () => {
    mocks.preview.mockResolvedValue(ok(1));
    await renderForm();
    setValue(q<HTMLInputElement>("#holiday-start")!, "2026-12-14");
    setValue(q<HTMLInputElement>("#holiday-end")!, "2026-12-14");
    await settle();
    expect(mocks.preview).toHaveBeenCalledTimes(1);
  });

  it("warns when over the remaining balance but still allows sending", async () => {
    mocks.preview.mockResolvedValue(ok(3));
    await renderForm(2);
    await fill();
    expect(text()).toContain("This is more than your remaining balance");
    expect(send().disabled).toBe(false);
    await asyncAct(async () => send().click());
    expect(mocks.request).toHaveBeenCalledWith({
      type: "holiday", startDate: "2026-12-14", startHalf: "am", endDate: "2026-12-15", endHalf: "pm",
    });
  });

  it("checks each year against its own balance, whatever tab the page shows", async () => {
    mocks.preview.mockResolvedValue(ok(4, 2027));
    await renderForm(0, { 2026: 0, 2027: 10 });
    await fill("2027-01-04", "2027-01-08");
    expect(text()).not.toContain("more than your remaining balance");
    mocks.preview.mockResolvedValue(ok(4, 2027));
    await renderForm(10, { 2026: 10, 2027: 1 });
    await fill("2027-01-05", "2027-01-08");
    expect(text()).toContain("This is more than your remaining balance");
  });

  it("does not warn when remaining is not set", async () => {
    mocks.preview.mockResolvedValue(ok(30));
    await renderForm(null);
    await fill();
    expect(text()).not.toContain("more than your remaining balance");
  });

  it("shows the server message in place of the count and disables Send", async () => {
    mocks.preview.mockRejectedValue({ message: "No working days in that range" });
    await renderForm();
    await fill();
    expect(text()).toContain("No working days in that range");
    expect(text()).not.toMatch(/\d working day/);
    expect(send().disabled).toBe(true);
  });

  it("ignores a stale preview response", async () => {
    let resolveFirst!: (v: unknown) => void;
    mocks.preview
      .mockImplementationOnce(() => new Promise((r) => { resolveFirst = r; }))
      .mockResolvedValueOnce(ok(2));
    await renderForm();
    await fill("2026-12-14", "2026-12-15");
    setValue(q<HTMLInputElement>("#holiday-end")!, "2026-12-16");
    await settle();
    await asyncAct(async () => { resolveFirst(ok(9)); });
    expect(text()).toContain("2 working days");
    expect(text()).not.toContain("9 working days");
  });

  it("sends the chosen type and does not compare other types with the holiday balance", async () => {
    mocks.preview.mockResolvedValue(ok(3));
    await renderForm(2);
    await fill();
    const pick = (label: string) =>
      act(() => [...document.body.querySelectorAll("button")].find((b) => b.textContent === label)!.click());
    pick("Sickness");
    expect(text()).not.toContain("more than your remaining balance");
    pick("More ▾");
    pick("Compassionate");
    await asyncAct(async () => send().click());
    expect(mocks.request).toHaveBeenCalledWith(expect.objectContaining({ type: "compassionate" }));
  });

  it("sends the message and pm start half", async () => {
    mocks.preview.mockResolvedValue(ok(1));
    await renderForm();
    await fill();
    act(() => q<HTMLButtonElement>('#holiday-start-half [data-half="pm"]')!.click());
    await settle();
    setValue(q<HTMLTextAreaElement>("#holiday-message")!, " Family trip ");
    await asyncAct(async () => send().click());
    expect(mocks.request).toHaveBeenCalledWith({
      type: "holiday", startDate: "2026-12-14", startHalf: "pm", endDate: "2026-12-15", endHalf: "pm", message: "Family trip",
    });
  });
});

const rec = (p: Partial<RotaLeave>): RotaLeave =>
  ({
    id: "r", staffId: "s1", type: "holiday", status: "requested", startDate: "2026-12-20", startHalf: "am",
    endDate: "2026-12-21", endHalf: "pm", days: [], totalDays: 2, ...p,
  }) as RotaLeave;

describe("MyLeaveList", () => {
  const render = async (records: RotaLeave[]) =>
    asyncAct(async () => {
      root.render(React.createElement(MyLeaveList, { records, todayIso: "2026-12-11", year: 2026, onCancel: vi.fn(), cancellingId: null }));
    });

  it("offers Cancel for a requested item and not for a denied one", async () => {
    await render([rec({ id: "a", status: "requested" })]);
    expect(q('button[data-cancel="a"]')).not.toBeNull();
    await asyncAct(async () => { root.unmount(); });
    root = createRoot(container);
    await render([rec({ id: "b", status: "denied" })]);
    expect(q('button[data-cancel="b"]')).toBeNull();
    expect(text()).toContain("Denied");
  });

  it("offers no Cancel for manager-recorded sickness", async () => {
    await render([rec({ id: "c", type: "sickness", status: "approved", startDate: "2027-01-10" })]);
    expect(q('button[data-cancel="c"]')).toBeNull();
    expect(text()).toContain("Sickness");
  });
});
