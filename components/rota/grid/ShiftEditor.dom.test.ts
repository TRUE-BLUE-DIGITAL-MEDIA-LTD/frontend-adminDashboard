// @vitest-environment jsdom
import React from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { RotaJobRole, RotaShift } from "../../../models";

// react 18.3 exports `act`, but @types/react 18.2 does not declare it yet.
const { act } = React as unknown as { act: (cb: () => unknown) => void };
const asyncAct = act as unknown as (cb: () => Promise<void>) => Promise<void>;

const mocks = vi.hoisted(() => ({
  create: vi.fn(),
  update: vi.fn(),
  del: vi.fn(),
  pending: false,
  fire: vi.fn(),
}));

vi.mock("../../../react-query/rota", () => ({
  useCreateRotaShift: () => ({ mutateAsync: mocks.create, isPending: mocks.pending }),
  useUpdateRotaShift: () => ({ mutateAsync: mocks.update, isPending: mocks.pending }),
  useDeleteRotaShift: () => ({ mutateAsync: mocks.del, isPending: mocks.pending }),
}));
vi.mock("../../ui/swal", () => ({ default: { fire: mocks.fire } }));

import ShiftEditor from "./ShiftEditor";

const TZ = "Asia/Bangkok";
const jobRoles = [
  { id: "r1", name: "Chef", colour: "#ff0000", defaultBreakMinutes: 30, isArchived: false },
  { id: "r2", name: "Waiter", colour: "#00ff00", defaultBreakMinutes: 45, isArchived: false },
  { id: "r3", name: "Host", colour: "#0000ff", defaultBreakMinutes: 15, isArchived: false },
] as RotaJobRole[];
const person = { id: "a", name: "Ann Lee", jobRoleIds: ["r1", "r2"] };

const existing = (over: Partial<RotaShift> = {}): RotaShift =>
  ({
    id: "s1", staffId: "a", locationId: "l1", jobRoleId: "r2", breakMinutes: 20, note: "keys",
    published: false, publishedAt: null, createAt: "", updateAt: "",
    startAt: "2026-12-07T02:00:00.000Z", endAt: "2026-12-07T10:00:00.000Z", ...over, // 09:00-17:00 Bangkok
  }) as RotaShift;

let container: HTMLDivElement;
let root: Root;
const onClose = vi.fn();

beforeEach(() => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  mocks.pending = false;
  for (const m of [mocks.create, mocks.update, mocks.del, mocks.fire, onClose]) m.mockReset();
  mocks.create.mockResolvedValue({ shift: existing(), warnings: [] });
  mocks.update.mockResolvedValue({ shift: existing(), warnings: [] });
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

const render = (props: Record<string, unknown> = {}) =>
  act(() =>
    root.render(
      React.createElement(ShiftEditor, {
        locationId: "l1", timezone: TZ, person, date: "2026-12-07", shift: null, jobRoles, onClose, ...props,
      } as never),
    ),
  );

const q = <T extends Element>(sel: string) => document.body.querySelector(sel) as T | null;

function setValue(el: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement, value: string) {
  const proto =
    el instanceof HTMLSelectElement ? HTMLSelectElement : el instanceof HTMLTextAreaElement ? HTMLTextAreaElement : HTMLInputElement;
  const setter = Object.getOwnPropertyDescriptor(proto.prototype, "value")!.set!;
  act(() => {
    setter.call(el, value);
    el.dispatchEvent(new Event(el instanceof HTMLSelectElement ? "change" : "input", { bubbles: true }));
  });
}
const save = () => asyncAct(async () => q<HTMLButtonElement>('button[type="submit"]')!.click());

describe("ShiftEditor", () => {
  it("an end time earlier than the start submits an endAt on the next day (location timezone)", async () => {
    render();
    setValue(q("#shift-start")!, "21:00");
    setValue(q("#shift-end")!, "05:00");
    await save();
    expect(mocks.create).toHaveBeenCalledTimes(1);
    const body = (mocks.create.mock.calls[0] as any[])[0];
    expect(body.startAt).toBe("2026-12-07T14:00:00.000Z");
    expect(body.endAt).toBe("2026-12-07T22:00:00.000Z"); // 05:00 on 2026-12-08, Bangkok
    expect(body).toMatchObject({ locationId: "l1", staffId: "a", published: false });
  });

  it("rejects equal start and end without calling the server", async () => {
    render();
    setValue(q("#shift-start")!, "09:00");
    setValue(q("#shift-end")!, "09:00");
    await save();
    expect(document.body.textContent).toContain("End time must differ from start time");
    expect(mocks.create).not.toHaveBeenCalled();
  });

  it("rejects a break that is not shorter than the shift, and a fractional break", async () => {
    render();
    setValue(q("#shift-start")!, "09:00");
    setValue(q("#shift-end")!, "10:00");
    setValue(q("#shift-break")!, "60");
    await save();
    expect(document.body.textContent).toContain("Break must be shorter than the shift");
    setValue(q("#shift-break")!, "10.5");
    await save();
    expect(document.body.textContent).toContain("whole number of minutes");
    expect(mocks.create).not.toHaveBeenCalled();
  });

  it("starts with no role when the person has several", () => {
    render();
    expect(q<HTMLSelectElement>("#shift-role")!.value).toBe("");
    expect(q<HTMLInputElement>("#shift-break")!.value).toBe("0");
  });

  it("ignores roles that are no longer active when picking the only role", () => {
    render({ person: { ...person, jobRoleIds: ["archived", "r2"] } });
    expect(q<HTMLSelectElement>("#shift-role")!.value).toBe("r2");
  });

  it("keeps an existing shift without a role as it is", () => {
    render({ person: { ...person, jobRoleIds: ["r1"] }, shift: existing({ jobRoleId: null }) });
    expect(q<HTMLSelectElement>("#shift-role")!.value).toBe("");
  });

  it("prefills the person's only role and its break, and follows the role until the break is edited", () => {
    render({ person: { ...person, jobRoleIds: ["r1"] } });
    expect(q<HTMLSelectElement>("#shift-role")!.value).toBe("r1");
    expect(q<HTMLInputElement>("#shift-break")!.value).toBe("30");
  });

  it("the break follows the chosen role until it is edited", () => {
    render();
    setValue(q("#shift-role")!, "r1");
    expect(q<HTMLInputElement>("#shift-break")!.value).toBe("30");
    setValue(q("#shift-role")!, "r2");
    expect(q<HTMLInputElement>("#shift-break")!.value).toBe("45");
    setValue(q("#shift-break")!, "10");
    setValue(q("#shift-role")!, "r1");
    expect(q<HTMLInputElement>("#shift-break")!.value).toBe("10");
  });

  it("offers only the person's roles plus No role", () => {
    render();
    const labels = Array.from(q<HTMLSelectElement>("#shift-role")!.options).map((o) => o.textContent);
    expect(labels).toEqual(["No role", "Chef", "Waiter"]);
  });

  it("disables Save while the mutation is pending", () => {
    mocks.pending = true;
    render();
    expect(q<HTMLButtonElement>('button[type="submit"]')!.disabled).toBe(true);
  });

  it("shows the server message when the mutation rejects and stays open", async () => {
    mocks.create.mockRejectedValue({ message: "Shift overlaps another shift for this person" });
    render();
    await save();
    expect(q('[role="alert"]')!.textContent).toContain("Shift overlaps another shift for this person");
    expect(onClose).not.toHaveBeenCalled();
  });

  it("closes after save and reports server warnings without blocking", async () => {
    mocks.create.mockResolvedValue({ shift: existing(), warnings: ["Ann has approved leave on 2026-12-07"] });
    render();
    await save();
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(mocks.fire.mock.calls)).toContain("Ann has approved leave on 2026-12-07");
  });

  it("Publish now is off for a new shift and creates it as published when switched on", async () => {
    render();
    const toggle = q<HTMLInputElement>("#shift-publish")!;
    expect(toggle.checked).toBe(false);
    act(() => toggle.click());
    await save();
    expect((mocks.create.mock.calls[0] as any[])[0].published).toBe(true);
  });

  it("editing loads the location-zone times and PATCHes; a published shift's toggle is locked", async () => {
    render({ shift: existing({ published: true, publishedAt: "2026-12-01T00:00:00.000Z" }) });
    expect(q<HTMLInputElement>("#shift-start")!.value).toBe("09:00");
    expect(q<HTMLInputElement>("#shift-end")!.value).toBe("17:00");
    expect(q<HTMLInputElement>("#shift-break")!.value).toBe("20");
    expect(q<HTMLTextAreaElement>("#shift-note")!.value).toBe("keys");
    const toggle = q<HTMLInputElement>("#shift-publish")!;
    expect(toggle.checked).toBe(true);
    expect(toggle.disabled).toBe(true);
    setValue(q("#shift-end")!, "18:00");
    await save();
    const call = mocks.update.mock.calls[0] as any[];
    expect(call[0].id).toBe("s1");
    expect(call[0].body).toMatchObject({ startAt: "2026-12-07T02:00:00.000Z", endAt: "2026-12-07T11:00:00.000Z", breakMinutes: 20, jobRoleId: "r2" });
    expect(call[0].body.published).toBeUndefined();
  });

  it("Delete asks for confirmation and removes the shift", async () => {
    mocks.fire.mockResolvedValue({ isConfirmed: true });
    mocks.del.mockResolvedValue({ deleted: true });
    render({ shift: existing() });
    const del = Array.from(document.body.querySelectorAll("button")).find((b) => b.textContent === "Delete")!;
    await asyncAct(async () => del.click());
    expect(mocks.del).toHaveBeenCalledWith({ id: "s1" });
    expect(onClose).toHaveBeenCalled();
  });

  it("is a labelled modal dialog and focuses the Start input on open", () => {
    render();
    const dialog = q<HTMLElement>('[role="dialog"]')!;
    expect(dialog.getAttribute("aria-modal")).toBe("true");
    const title = document.getElementById(dialog.getAttribute("aria-labelledby")!)!;
    expect(title.textContent).toBe("Add shift");
    expect(document.activeElement).toBe(q("#shift-start"));
  });

  it("Escape closes the editor, but not while a save is pending", () => {
    render();
    act(() => document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })));
    expect(onClose).toHaveBeenCalledTimes(1);
    onClose.mockClear();
    mocks.pending = true;
    render();
    act(() => document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })));
    expect(onClose).not.toHaveBeenCalled();
  });

  it("Escape still closes the editor while a toast shows, but not under a modal alert", () => {
    const esc = () => act(() => document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })));
    const toast = document.createElement("div");
    toast.className = "swal2-container swal2-top-end";
    toast.innerHTML = '<div class="swal2-popup swal2-toast"></div>';
    document.body.appendChild(toast);
    render();
    esc();
    expect(onClose).toHaveBeenCalledTimes(1);
    toast.remove();
    onClose.mockClear();

    const modal = document.createElement("div");
    modal.className = "swal2-container swal2-center";
    modal.innerHTML = '<div class="swal2-popup"></div>';
    document.body.appendChild(modal);
    esc();
    expect(onClose).not.toHaveBeenCalled();
    modal.remove();
  });

  it("returns focus to the opener when it unmounts", () => {
    const opener = document.createElement("button");
    document.body.appendChild(opener);
    opener.focus();
    render();
    expect(document.activeElement).toBe(q("#shift-start"));
    act(() => root.render(React.createElement("div")));
    expect(document.activeElement).toBe(opener);
    opener.remove();
  });

  it("locks the times of a shift of 24 hours or longer and does not resend them", async () => {
    render({ shift: existing({ startAt: "2026-12-07T02:00:00.000Z", endAt: "2026-12-08T02:00:00.000Z" }) });
    expect(q<HTMLInputElement>("#shift-start")!.disabled).toBe(true);
    expect(q<HTMLInputElement>("#shift-end")!.disabled).toBe(true);
    expect(document.body.textContent).toContain("24 hours or longer");
    setValue(q("#shift-note")!, "changed");
    await save();
    const body = (mocks.update.mock.calls[0] as any[])[0].body;
    expect(body.startAt).toBeUndefined();
    expect(body.endAt).toBeUndefined();
    expect(body.note).toBe("changed");
  });
});
