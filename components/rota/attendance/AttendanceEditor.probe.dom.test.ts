// @vitest-environment jsdom
// Tester probes: local times that do not exist or happen twice on a DST day, changing the
// person after a pre-fill, and edits that must not close or move a record by accident.
import React from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AttendanceDayRow, AttendanceView, DateStr, ShiftRef } from "../../../models";

const { act } = React as unknown as { act: (cb: () => unknown) => void };
const asyncAct = act as unknown as (cb: () => Promise<void>) => Promise<void>;

const mocks = vi.hoisted(() => ({
  add: vi.fn(async (_: unknown): Promise<any> => ({})),
  update: vi.fn(async (_: unknown): Promise<any> => ({})),
  remove: vi.fn(async (_: unknown): Promise<any> => ({ deleted: true })),
  fire: vi.fn(async (_: unknown): Promise<any> => ({ isConfirmed: true })),
}));

vi.mock("../../../react-query/rota", () => ({
  useAddAttendance: () => ({ mutateAsync: mocks.add, isPending: false }),
  useUpdateAttendance: () => ({ mutateAsync: mocks.update, isPending: false }),
  useDeleteAttendance: () => ({ mutateAsync: mocks.remove, isPending: false }),
}));
vi.mock("../../ui/swal", () => ({ default: { fire: mocks.fire } }));

import AttendanceEditor, { type StaffOption } from "./AttendanceEditor";

const BKK = "Asia/Bangkok";
const LONDON = "Europe/London";
const POINT = { latitude: 13.7563, longitude: 100.5018, accuracyMeters: 12.4 };
// 09:00–17:00 in Asia/Bangkok on 2099-06-01
const DAY_SHIFT: ShiftRef = { id: "sh1", locationId: "l1", jobRoleId: null, startAt: "2099-06-01T02:00:00.000Z", endAt: "2099-06-01T10:00:00.000Z" };

const record = (p: Partial<AttendanceView> = {}): AttendanceView => ({
  id: "a1", staffId: "s1", locationId: "l1", shiftId: "sh1",
  clockInAt: "2099-06-01T01:57:23.000Z", clockIn: POINT,
  clockOutAt: "2099-06-01T10:04:41.000Z", clockOut: POINT,
  inSource: "self", outSource: "self", note: null, editedAt: null, editedById: null, ...p,
});
const row = (p: Partial<AttendanceDayRow>): AttendanceDayRow => ({
  staffId: "s1", name: "Ann", image: "", shift: null, records: [], flags: [], clockedMinutes: null, ...p,
});
const STAFF: StaffOption[] = [
  { id: "s1", name: "Ann", shifts: [DAY_SHIFT] },
  { id: "s3", name: "Cy", shifts: [] },
];

let container: HTMLDivElement;
let root: Root;
const onClose = vi.fn();

beforeEach(() => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  for (const m of [mocks.add, mocks.update, mocks.remove, mocks.fire]) m.mockReset();
  mocks.add.mockResolvedValue({});
  mocks.update.mockResolvedValue({});
  mocks.remove.mockResolvedValue({ deleted: true });
  mocks.fire.mockResolvedValue({ isConfirmed: true });
  onClose.mockClear();
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

type Opts = { staff?: StaffOption[]; timezone?: string; date?: DateStr };
const render = (mode: "add" | "edit", r: AttendanceDayRow | null, o: Opts = {}) =>
  asyncAct(async () => {
    root.render(
      React.createElement(AttendanceEditor, {
        mode, row: r, staff: o.staff ?? STAFF, locationId: "l1", timezone: o.timezone ?? BKK, date: o.date ?? "2099-06-01", onClose,
      }),
    );
  });
const q = <T extends Element>(sel: string) => document.body.querySelector(sel) as T | null;
const field = <T extends HTMLElement>(id: string) => q<T>(`#att-${id}`)!;
const save = () => asyncAct(async () => q<HTMLButtonElement>('button[type="submit"]')!.click());

function setValue(el: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement, value: string) {
  const proto =
    el instanceof HTMLTextAreaElement ? HTMLTextAreaElement : el instanceof HTMLSelectElement ? HTMLSelectElement : HTMLInputElement;
  const setter = Object.getOwnPropertyDescriptor(proto.prototype, "value")!.set!;
  act(() => {
    setter.call(el, value);
    el.dispatchEvent(new Event(el instanceof HTMLSelectElement ? "change" : "input", { bubbles: true }));
  });
}
const MIN = 60_000;
const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:00\.000Z$/;

describe("AttendanceEditor probes — DST local times", () => {
  it("a local time that does not exist (01:30 as the clocks go forward) still posts valid instants, out after in", async () => {
    await render("add", null, { timezone: LONDON, date: "2099-03-29" });
    setValue(field<HTMLSelectElement>("staff"), "s3");
    setValue(field<HTMLInputElement>("in"), "01:30");
    setValue(field<HTMLInputElement>("out"), "03:00");
    await save();
    expect(mocks.add).toHaveBeenCalledTimes(1);
    const body = mocks.add.mock.calls[0][0] as { clockInAt: string; clockOutAt: string };
    expect(body.clockInAt).toMatch(ISO);
    expect(body.clockOutAt).toBe("2099-03-29T02:00:00.000Z");
    const span = Date.parse(body.clockOutAt) - Date.parse(body.clockInAt);
    expect(span).toBeGreaterThan(0);
    expect(span).toBeLessThanOrEqual(90 * MIN);
    // never before the viewed local day began
    expect(Date.parse(body.clockInAt)).toBeGreaterThanOrEqual(Date.parse("2099-03-29T00:00:00.000Z"));
  });

  it("a local time that happens twice (01:30 and 01:45 as the clocks go back) is 15 minutes apart, not 75 or next day", async () => {
    await render("add", null, { timezone: LONDON, date: "2099-10-25" });
    setValue(field<HTMLSelectElement>("staff"), "s3");
    setValue(field<HTMLInputElement>("in"), "01:30");
    setValue(field<HTMLInputElement>("out"), "01:45");
    await save();
    expect(mocks.add).toHaveBeenCalledTimes(1);
    const body = mocks.add.mock.calls[0][0] as { clockInAt: string; clockOutAt: string };
    expect(Date.parse(body.clockOutAt) - Date.parse(body.clockInAt)).toBe(15 * MIN);
  });
});

describe("AttendanceEditor probes — add", () => {
  it("changing the person after a pre-fill drops the first person's shift and sends the location", async () => {
    await render("add", row({ shift: DAY_SHIFT, flags: ["not_clocked_in"] }));
    expect(field<HTMLSelectElement>("shift").value).toBe("sh1");
    setValue(field<HTMLSelectElement>("staff"), "s3");
    expect(field<HTMLSelectElement>("shift").value).toBe("");
    await save();
    expect(mocks.add).toHaveBeenCalledWith({ staffId: "s3", locationId: "l1", clockInAt: "2099-06-01T02:00:00.000Z" });
  });

  it("an unknown timezone falls back to UTC and does not throw", async () => {
    await render("add", null, { timezone: "Not/AZone" });
    setValue(field<HTMLSelectElement>("staff"), "s3");
    setValue(field<HTMLInputElement>("in"), "09:00");
    await save();
    expect(mocks.add).toHaveBeenCalledWith({ staffId: "s3", locationId: "l1", clockInAt: "2099-06-01T09:00:00.000Z" });
  });
});

describe("AttendanceEditor probes — edit", () => {
  it("changing the in time of an open record does not close it", async () => {
    await render("edit", row({ shift: DAY_SHIFT, records: [record({ clockOutAt: null, clockOut: null, outSource: null })] }));
    expect(field<HTMLInputElement>("out").value).toBe("");
    setValue(field<HTMLInputElement>("in"), "09:10");
    await save();
    expect(mocks.update).toHaveBeenCalledWith({ id: "a1", body: { clockInAt: "2099-06-01T02:10:00.000Z" } });
  });

  it("an unscheduled overnight record: nudging the in time later the same evening sends only the in time", async () => {
    // 23:00 on 1 June – 01:00 on 2 June, Bangkok
    const r = record({ shiftId: null, clockInAt: "2099-06-01T16:00:12.000Z", clockOutAt: "2099-06-01T18:00:40.000Z" });
    await render("edit", row({ records: [r], flags: ["unscheduled"] }), { date: "2099-06-01" });
    expect(field<HTMLInputElement>("in").value).toBe("23:00");
    expect(field<HTMLInputElement>("out").value).toBe("01:00");
    setValue(field<HTMLInputElement>("in"), "23:30");
    await save();
    expect(mocks.update).toHaveBeenCalledWith({ id: "a1", body: { clockInAt: "2099-06-01T16:30:00.000Z" } });
  });

  it("in and out inside the same minute: a note-only change is allowed and sends no times", async () => {
    const r = record({ clockInAt: "2099-06-01T02:00:05.000Z", clockOutAt: "2099-06-01T02:00:50.000Z" });
    await render("edit", row({ shift: DAY_SHIFT, records: [r] }));
    setValue(field<HTMLTextAreaElement>("note"), "Tapped by mistake");
    await save();
    expect(mocks.update).toHaveBeenCalledWith({ id: "a1", body: { note: "Tapped by mistake" } });
  });

  it("a whitespace-only note on a record that has one clears it with null", async () => {
    await render("edit", row({ shift: DAY_SHIFT, records: [record({ note: "old" })] }));
    setValue(field<HTMLTextAreaElement>("note"), "   ");
    await save();
    expect(mocks.update).toHaveBeenCalledWith({ id: "a1", body: { note: null } });
  });
});
