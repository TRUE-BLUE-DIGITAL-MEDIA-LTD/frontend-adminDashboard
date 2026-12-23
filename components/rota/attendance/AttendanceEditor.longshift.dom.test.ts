// @vitest-environment jsdom
// Tester probes: which calendar day a typed time lands on when the shift is long (the spec allows
// shifts up to 24 hours) or starts just after midnight, and records that begin exactly at midnight.
// Plan, Task 6: "Times are HH:mm on the viewed date"; a time inside the shift must stay on its day.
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
const POINT = { latitude: 13.7563, longitude: 100.5018, accuracyMeters: 12.4 };
const ref = (id: string, startAt: string, endAt: string): ShiftRef => ({ id, locationId: "l1", jobRoleId: null, startAt, endAt });
// 06:00–22:00 in Asia/Bangkok on 2099-06-01 (16 hours)
const LONG = ref("shL", "2099-05-31T23:00:00.000Z", "2099-06-01T15:00:00.000Z");
// 00:00–24:00 in Asia/Bangkok on 2099-06-01 (24 hours)
const FULL = ref("shF", "2099-05-31T17:00:00.000Z", "2099-06-01T17:00:00.000Z");
// 00:30–08:30 in Asia/Bangkok on 2099-06-01
const EARLY = ref("shE", "2099-05-31T17:30:00.000Z", "2099-06-01T01:30:00.000Z");

const record = (p: Partial<AttendanceView> = {}): AttendanceView => ({
  id: "a1", staffId: "s1", locationId: "l1", shiftId: "shL",
  clockInAt: "2099-06-01T11:30:12.000Z", clockIn: POINT,
  clockOutAt: "2099-06-01T15:00:40.000Z", clockOut: POINT,
  inSource: "self", outSource: "self", note: null, editedAt: null, editedById: null, ...p,
});
const row = (p: Partial<AttendanceDayRow>): AttendanceDayRow => ({
  staffId: "s1", name: "Ann", image: "", shift: null, records: [], flags: [], clockedMinutes: null, ...p,
});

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
  onClose.mockClear();
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

const render = (mode: "add" | "edit", r: AttendanceDayRow | null, shifts: ShiftRef[], date: DateStr = "2099-06-01") =>
  asyncAct(async () => {
    const staff: StaffOption[] = [{ id: "s1", name: "Ann", shifts }];
    root.render(React.createElement(AttendanceEditor, { mode, row: r, staff, locationId: "l1", timezone: BKK, date, onClose }));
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

describe("AttendanceEditor — which day a time lands on", () => {
  it("a shift starting 00:30: an early arrival at 23:50 is the evening before", async () => {
    await render("add", row({ shift: EARLY, flags: ["not_clocked_in"] }), [EARLY]);
    expect(field<HTMLInputElement>("in").value).toBe("00:30");
    setValue(field<HTMLInputElement>("in"), "23:50");
    await save();
    expect(mocks.add).toHaveBeenCalledWith({ staffId: "s1", shiftId: "shE", clockInAt: "2099-05-31T16:50:00.000Z" });
  });

  it("a 16-hour shift (06:00–22:00): adding an 18:30 return from a break stays on the shift's day", async () => {
    await render("add", row({ shift: LONG, flags: ["not_clocked_in"] }), [LONG]);
    setValue(field<HTMLInputElement>("in"), "18:30");
    setValue(field<HTMLInputElement>("out"), "22:00");
    await save();
    expect(mocks.add).toHaveBeenCalledWith({
      staffId: "s1",
      shiftId: "shL",
      clockInAt: "2099-06-01T11:30:00.000Z", // 18:30 on 1 June in Bangkok, inside the shift
      clockOutAt: "2099-06-01T15:00:00.000Z",
    });
  });

  it("a 24-hour shift (00:00–24:00): an in time of 13:00 stays on the shift's day", async () => {
    await render("add", row({ shift: FULL, flags: ["not_clocked_in"] }), [FULL]);
    setValue(field<HTMLInputElement>("in"), "13:00");
    await save();
    expect(mocks.add).toHaveBeenCalledWith({ staffId: "s1", shiftId: "shF", clockInAt: "2099-06-01T06:00:00.000Z" });
  });

  it("editing a late-in-shift record by five minutes does not move it to the day before", async () => {
    // Clocked in 18:30:12, out 22:00:40 on a 06:00–22:00 shift; the manager corrects the in time to 18:35.
    await render("edit", row({ shift: LONG, records: [record()] }), [LONG]);
    expect(field<HTMLInputElement>("in").value).toBe("18:30");
    setValue(field<HTMLInputElement>("in"), "18:35");
    await save();
    expect(mocks.update).toHaveBeenCalledWith({ id: "a1", body: { clockInAt: "2099-06-01T11:35:00.000Z" } });
  });
});

describe("AttendanceEditor — midnight", () => {
  it("a record that began exactly at midnight shows 00:00 and can be saved", async () => {
    const midnight = record({ shiftId: null, clockInAt: "2099-05-31T17:00:00.000Z", clockOutAt: "2099-06-01T01:00:00.000Z" });
    await render("edit", row({ records: [midnight], flags: ["unscheduled"] }), []);
    expect(field<HTMLInputElement>("in").value).toBe("00:00");
    expect(field<HTMLInputElement>("out").value).toBe("08:00");
    setValue(field<HTMLInputElement>("out"), "08:15");
    await save();
    expect(mocks.update).toHaveBeenCalledWith({ id: "a1", body: { clockOutAt: "2099-06-01T01:15:00.000Z" } });
  });

  it("an unscheduled record out at exactly midnight is the start of the next day", async () => {
    await render("add", null, []);
    setValue(field<HTMLSelectElement>("staff"), "s1");
    setValue(field<HTMLInputElement>("in"), "16:00");
    setValue(field<HTMLInputElement>("out"), "00:00");
    await save();
    expect(mocks.add).toHaveBeenCalledWith({
      staffId: "s1",
      locationId: "l1",
      clockInAt: "2099-06-01T09:00:00.000Z",
      clockOutAt: "2099-06-01T17:00:00.000Z", // 00:00 on 2 June in Bangkok
    });
  });
});
