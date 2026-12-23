// @vitest-environment jsdom
import React from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PendingLeave, RotaShift } from "../../../models";

const { act } = React as unknown as { act: (cb: () => unknown) => void };
const asyncAct = act as unknown as (cb: () => Promise<void>) => Promise<void>;

const mocks = vi.hoisted(() => ({
  decide: vi.fn(async (_: unknown) => ({})),
  preview: vi.fn(async (_: unknown): Promise<any> => ({})),
}));

vi.mock("../../../react-query/rota", () => ({
  useDecideLeave: () => ({ mutateAsync: mocks.decide, isPending: false }),
  usePreviewLeave: () => ({ mutateAsync: mocks.preview, isPending: false }),
}));
vi.mock("../../ui/swal", () => ({ default: { fire: vi.fn() } }));

import DecideLeaveDialog from "./DecideLeaveDialog";

const leave = {
  id: "l1",
  staffId: "s1",
  name: "Ann",
  image: "",
  type: "holiday",
  startDate: "2026-12-14",
  startHalf: "am",
  endDate: "2026-12-15",
  endHalf: "pm",
  status: "requested",
  paid: true,
  message: null,
  managerMessage: null,
  days: [],
  totalDays: 2,
  balance: { allowance: 25, used: 0, pending: 2, remaining: 25, months: [] },
} as unknown as PendingLeave;

const shift = {
  id: "sh1",
  locationId: "l1",
  staffId: "s1",
  startAt: "2026-12-14T09:00:00.000Z",
  endAt: "2026-12-14T17:00:00.000Z",
} as RotaShift;
const locations = [{ id: "l1", name: "Bangkok", timezone: "Asia/Bangkok", isArchived: false }] as never[];

let container: HTMLDivElement;
let root: Root;
const onClose = vi.fn();
const onFailed = vi.fn();

beforeEach(() => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  mocks.decide.mockClear();
  mocks.preview.mockReset();
  onClose.mockClear();
  onFailed.mockClear();
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

const render = async (approve: boolean) => {
  await asyncAct(async () => {
    root.render(
      React.createElement(DecideLeaveDialog, { leave, approve, locations, onClose, onFailed }),
    );
    await new Promise((r) => setTimeout(r, 0));
  });
};
const q = <T extends Element>(sel: string) => document.body.querySelector(sel) as T | null;
const confirmBtn = () => q<HTMLButtonElement>('button[type="submit"]')!;

describe("DecideLeaveDialog", () => {
  it("keeps Approve disabled until a shift action is chosen when shifts clash", async () => {
    mocks.preview.mockResolvedValue({ days: [], totalDays: 2, clashingShifts: [shift], othersOff: [] });
    await render(true);
    expect(confirmBtn().textContent).toBe("Approve");
    expect(confirmBtn().disabled).toBe(true);
    expect(document.body.textContent).toContain("Keep shifts");
    expect(document.body.textContent).toContain("Delete these shifts");
    act(() => q<HTMLInputElement>('input[type="radio"][value="delete"]')!.click());
    expect(confirmBtn().disabled).toBe(false);
    await asyncAct(async () => confirmBtn().click());
    expect(mocks.decide).toHaveBeenCalledWith({
      id: "l1",
      body: { approve: true, shiftAction: "delete" },
    });
  });

  it("approves straight away when nothing clashes, sending keep", async () => {
    mocks.preview.mockResolvedValue({ days: [], totalDays: 2, clashingShifts: [], othersOff: [] });
    await render(true);
    expect(confirmBtn().disabled).toBe(false);
    await asyncAct(async () => confirmBtn().click());
    expect(mocks.decide).toHaveBeenCalledWith({ id: "l1", body: { approve: true, shiftAction: "keep" } });
  });

  it("deny needs no shift choice, never previews and sends no shift action", async () => {
    await render(false);
    expect(mocks.preview).not.toHaveBeenCalled();
    expect(confirmBtn().textContent).toBe("Deny");
    expect(confirmBtn().disabled).toBe(false);
    await asyncAct(async () => confirmBtn().click());
    expect(mocks.decide).toHaveBeenCalledWith({ id: "l1", body: { approve: false } });
  });

  it("on a 409 shows the message, closes and asks for a refresh", async () => {
    mocks.preview.mockResolvedValue({ days: [], totalDays: 2, clashingShifts: [], othersOff: [] });
    mocks.decide.mockRejectedValueOnce({ statusCode: 409, message: "Already decided" });
    await render(true);
    await asyncAct(async () => confirmBtn().click());
    expect(onFailed).toHaveBeenCalled();
    expect(onClose).toHaveBeenCalled();
  });

  it("keeps the dialog and the typed message open on any other error", async () => {
    mocks.preview.mockResolvedValue({ days: [], totalDays: 2, clashingShifts: [], othersOff: [] });
    mocks.decide.mockRejectedValueOnce({ statusCode: 500, message: "Boom" });
    await render(true);
    const box = q<HTMLTextAreaElement>("#decide-message")!;
    const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!;
    act(() => {
      setter.call(box, "typed note");
      box.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await asyncAct(async () => confirmBtn().click());
    expect(onClose).not.toHaveBeenCalled();
    expect(onFailed).not.toHaveBeenCalled();
    expect(q<HTMLTextAreaElement>("#decide-message")!.value).toBe("typed note");
  });

  it("keeps Approve disabled until the preview has loaded", async () => {
    let release: (v: unknown) => void = () => {};
    mocks.preview.mockReturnValue(new Promise((r) => (release = r)));
    await render(true);
    expect(confirmBtn().disabled).toBe(true);
    await asyncAct(async () => release({ days: [], totalDays: 2, clashingShifts: [], othersOff: [] }));
    expect(confirmBtn().disabled).toBe(false);
  });
});
