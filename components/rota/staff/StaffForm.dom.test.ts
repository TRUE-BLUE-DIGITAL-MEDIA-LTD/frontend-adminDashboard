// @vitest-environment jsdom
import React from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { StaffListItem } from "../../../models";

// react 18.3 exports `act`, but @types/react 18.2 does not declare it yet.
const { act } = React as unknown as { act: (cb: () => unknown) => void };

const asyncAct = act as unknown as (cb: () => Promise<void>) => Promise<void>;

const mocks = vi.hoisted(() => ({
  update: vi.fn(async () => ({})),
  create: vi.fn(async () => ({})),
}));

vi.mock("../../../react-query/rota", () => ({
  useUpdateRotaStaff: () => ({ mutateAsync: mocks.update, isPending: false }),
  useCreateRotaStaff: () => ({ mutateAsync: mocks.create, isPending: false }),
}));
vi.mock("sweetalert2", () => ({ default: { fire: vi.fn() } }));

import StaffForm from "./StaffForm";

const item: StaffListItem = {
  profile: {
    id: "p1",
    createAt: "2026-01-01T00:00:00.000Z",
    updateAt: "2026-01-01T00:00:00.000Z",
    userId: "u1",
    level: "employee",
    locationIds: ["l1"],
    managedLocationIds: [],
    jobRoleIds: ["r1"],
    defaultJobRoleId: "r1",
    workingDays: [true, true, true, true, true, false, false],
    holidayAllowanceDays: 25,
    allowanceOverrides: [],
    startDate: null,
    finalDate: null,
    sortOrder: 0,
    groupName: null,
    isArchived: false,
  },
  user: { id: "u1", name: "Ann", email: "ann@x.com", image: "", role: "staff" },
  hasSignedIn: false,
};
const locations = [
  { id: "l1", name: "Bangkok", timezone: "Asia/Bangkok", isArchived: false },
  { id: "l2", name: "London", timezone: "Europe/London", isArchived: false },
] as never[];
const jobRoles = [
  { id: "r1", name: "Chef", colour: "#ff0000", defaultBreakMinutes: 30, isArchived: false },
] as never[];

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  mocks.update.mockClear();
  mocks.create.mockClear();
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

const render = (isAdmin: boolean) =>
  act(() => {
    root.render(
      React.createElement(StaffForm, {
        mode: "edit",
        item,
        isAdmin,
        locations,
        jobRoles,
        onClose: () => {},
      }),
    );
  });

const q = <T extends Element>(sel: string) =>
  document.body.querySelector(sel) as T | null;

function setValue(el: HTMLInputElement | HTMLSelectElement, value: string) {
  const proto = el instanceof HTMLSelectElement ? HTMLSelectElement : HTMLInputElement;
  const setter = Object.getOwnPropertyDescriptor(proto.prototype, "value")!.set!;
  act(() => {
    setter.call(el, value);
    el.dispatchEvent(new Event(el instanceof HTMLSelectElement ? "change" : "input", { bubbles: true }));
  });
}

describe("StaffForm", () => {
  it("as admin shows the level select and allowance input enabled", () => {
    render(true);
    expect(q<HTMLSelectElement>("#staff-level")!.disabled).toBe(false);
    expect(q<HTMLInputElement>("#staff-allowance")!.disabled).toBe(false);
  });

  it("as manager disables level and allowance but not the working-days toggles", () => {
    render(false);
    expect(q<HTMLSelectElement>("#staff-level")!.disabled).toBe(true);
    expect(q<HTMLInputElement>("#staff-allowance")!.disabled).toBe(true);
    const monday = q<HTMLButtonElement>('button[aria-label="Monday"]')!;
    expect(monday.disabled).toBe(false);
  });

  it("rejects an allowance of 10.3 and does not call the mutation", () => {
    render(true);
    setValue(q<HTMLInputElement>("#staff-allowance")!, "10.3");
    act(() => q<HTMLButtonElement>('button[type="submit"]')!.click());
    expect(document.body.textContent).toContain("Use whole or half days");
    expect(mocks.update).not.toHaveBeenCalled();
    expect(mocks.create).not.toHaveBeenCalled();
  });

  it("choosing level manager reveals the managed-locations field", () => {
    render(true);
    expect(document.body.textContent).not.toContain("Managed locations");
    setValue(q<HTMLSelectElement>("#staff-level")!, "manager");
    expect(document.body.textContent).toContain("Managed locations");
  });

  it("submits only changed fields on a valid edit", async () => {
    render(true);
    setValue(q<HTMLInputElement>("#staff-allowance")!, "26.5");
    await asyncAct(async () => q<HTMLButtonElement>('button[type="submit"]')!.click());
    expect(mocks.update).toHaveBeenCalledWith({
      id: "p1",
      body: { holidayAllowanceDays: 26.5 },
    });
  });
});
