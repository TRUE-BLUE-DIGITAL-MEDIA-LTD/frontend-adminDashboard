// @vitest-environment jsdom
import React from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AttendanceDayRow, AttendanceView, ShiftRef } from "../../../models";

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

import AttendanceEditor, { staffOptions, type StaffOption } from "./AttendanceEditor";

const TZ = "Asia/Bangkok";
const DATE = "2099-06-01";
const POINT = { latitude: 13.7563, longitude: 100.5018, accuracyMeters: 12.4 };
// 09:00–17:00 in Asia/Bangkok on 2099-06-01
const DAY_SHIFT: ShiftRef = { id: "sh2", locationId: "l1", jobRoleId: null, startAt: "2099-06-01T02:00:00.000Z", endAt: "2099-06-01T10:00:00.000Z" };
// 23:30 on 2099-06-01 – 07:30 on 2099-06-02 in Asia/Bangkok
const NIGHT_SHIFT: ShiftRef = { id: "sh9", locationId: "l1", jobRoleId: null, startAt: "2099-06-01T16:30:00.000Z", endAt: "2099-06-02T00:30:00.000Z" };

const record = (p: Partial<AttendanceView> = {}): AttendanceView => ({
  id: "a1", staffId: "s1", locationId: "l1", shiftId: "sh1",
  clockInAt: "2099-06-01T01:57:23.000Z", clockIn: POINT,
  clockOutAt: "2099-06-01T10:04:41.000Z", clockOut: POINT,
  inSource: "self", outSource: "self", note: null, editedAt: null, editedById: null, ...p,
});
const row = (p: Partial<AttendanceDayRow>): AttendanceDayRow => ({
  staffId: "s1", name: "Ann", image: "", shift: null, records: [], flags: [], clockedMinutes: null, ...p,
});
const ANN_SHIFT: ShiftRef = { ...DAY_SHIFT, id: "sh1" };
const EDIT_ROW = row({ shift: ANN_SHIFT, records: [record()] });
const MISSING_ROW = row({ staffId: "s2", name: "Bo", shift: DAY_SHIFT, flags: ["not_clocked_in"] });
const STAFF: StaffOption[] = [
  { id: "s1", name: "Ann", shifts: [ANN_SHIFT] },
  { id: "s2", name: "Bo", shifts: [DAY_SHIFT] },
  { id: "s3", name: "Cy", shifts: [] },
  { id: "s9", name: "Nok", shifts: [NIGHT_SHIFT] },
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

const render = (mode: "add" | "edit", r: AttendanceDayRow | null) =>
  asyncAct(async () => {
    root.render(
      React.createElement(AttendanceEditor, { mode, row: r, staff: STAFF, locationId: "l1", timezone: TZ, date: DATE, onClose }),
    );
  });
const q = <T extends Element>(sel: string) => document.body.querySelector(sel) as T | null;
const text = () => document.body.textContent ?? "";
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
const errorFires = () => mocks.fire.mock.calls.filter((c: any) => c[0]?.icon === "error");

describe("AttendanceEditor — add", () => {
  it("opens from a not-clocked-in row pre-filled with the person, the shift and its start time", async () => {
    await render("add", MISSING_ROW);
    expect(field<HTMLSelectElement>("staff").value).toBe("s2");
    expect(field<HTMLSelectElement>("shift").value).toBe("sh2");
    expect(field<HTMLInputElement>("in").value).toBe("09:00");
    expect(field<HTMLInputElement>("out").value).toBe("");
    expect(q("[data-delete]")).toBeNull();
  });

  it("posts staff, shift and ISO times converted from the location's timezone", async () => {
    await render("add", MISSING_ROW);
    setValue(field<HTMLInputElement>("out"), "17:00");
    await save();
    expect(mocks.add).toHaveBeenCalledTimes(1);
    expect(mocks.add).toHaveBeenCalledWith({
      staffId: "s2",
      shiftId: "sh2",
      clockInAt: "2099-06-01T02:00:00.000Z",
      clockOutAt: "2099-06-01T10:00:00.000Z",
    });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("without an out time the record is left open", async () => {
    await render("add", MISSING_ROW);
    await save();
    expect(mocks.add).toHaveBeenCalledWith({ staffId: "s2", shiftId: "sh2", clockInAt: "2099-06-01T02:00:00.000Z" });
  });

  it("Add record: unscheduled sends the location, and an out time before the in time is the next day", async () => {
    await render("add", null);
    expect(field<HTMLSelectElement>("staff").value).toBe("");
    setValue(field<HTMLSelectElement>("staff"), "s3");
    setValue(field<HTMLInputElement>("in"), "22:00");
    setValue(field<HTMLInputElement>("out"), "06:00");
    setValue(field<HTMLTextAreaElement>("note"), "  Phone was flat  ");
    await save();
    expect(mocks.add).toHaveBeenCalledWith({
      staffId: "s3",
      locationId: "l1",
      clockInAt: "2099-06-01T15:00:00.000Z",
      clockOutAt: "2099-06-01T23:00:00.000Z", // 06:00 on 2 June in Bangkok
      note: "Phone was flat",
    });
  });

  it("offers only the chosen person's shifts of the day", async () => {
    await render("add", null);
    const options = () => Array.from(field<HTMLSelectElement>("shift").options).map((o) => o.value);
    expect(options()).toEqual([""]);
    setValue(field<HTMLSelectElement>("staff"), "s2");
    expect(options()).toEqual(["", "sh2"]);
    setValue(field<HTMLSelectElement>("shift"), "sh2");
    setValue(field<HTMLSelectElement>("staff"), "s3"); // another person: their shift link cannot carry over
    expect(field<HTMLSelectElement>("shift").value).toBe("");
  });

  it("a night shift: a time after midnight is taken on the day nearest the shift start", async () => {
    await render("add", null);
    setValue(field<HTMLSelectElement>("staff"), "s9");
    setValue(field<HTMLSelectElement>("shift"), "sh9");
    setValue(field<HTMLInputElement>("in"), "00:10");
    setValue(field<HTMLInputElement>("out"), "07:30");
    await save();
    expect(mocks.add).toHaveBeenCalledWith({
      staffId: "s9",
      shiftId: "sh9",
      clockInAt: "2099-06-01T17:10:00.000Z", // 00:10 on 2 June in Bangkok
      clockOutAt: "2099-06-02T00:30:00.000Z",
    });
  });

  it("needs a person and an in time", async () => {
    await render("add", null);
    await save();
    expect(mocks.add).not.toHaveBeenCalled();
    expect(text()).toContain("Choose a person");
    expect(text()).toContain("Enter the in time");
    expect(onClose).not.toHaveBeenCalled();
  });

  it("a note over 500 characters blocks the save", async () => {
    await render("add", MISSING_ROW);
    setValue(field<HTMLTextAreaElement>("note"), "x".repeat(501));
    expect(text()).toContain("501/500");
    await save();
    expect(mocks.add).not.toHaveBeenCalled();
    expect(text()).toContain("500 characters or fewer");
    setValue(field<HTMLTextAreaElement>("note"), "x".repeat(500));
    await save();
    expect(mocks.add).toHaveBeenCalledTimes(1);
  });

  it("shows the server's refusal and stays open", async () => {
    mocks.add.mockRejectedValue({ message: "Overlaps another attendance record" });
    await render("add", MISSING_ROW);
    await save();
    expect(errorFires()[0][0]).toEqual(expect.objectContaining({ text: "Overlaps another attendance record" }));
    expect(onClose).not.toHaveBeenCalled();
  });
});

describe("AttendanceEditor — edit", () => {
  it("shows the record's times and has no staff picker", async () => {
    await render("edit", EDIT_ROW);
    expect(q("#att-staff")).toBeNull();
    expect(field<HTMLSelectElement>("shift").value).toBe("sh1");
    expect(field<HTMLInputElement>("in").value).toBe("08:57");
    expect(field<HTMLInputElement>("out").value).toBe("17:04");
  });

  it("sends only the note when only the note changed", async () => {
    await render("edit", EDIT_ROW);
    setValue(field<HTMLTextAreaElement>("note"), "Left for the dentist");
    await save();
    expect(mocks.update).toHaveBeenCalledWith({ id: "a1", body: { note: "Left for the dentist" } });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("sends only the out time when only it changed", async () => {
    await render("edit", EDIT_ROW);
    setValue(field<HTMLInputElement>("out"), "17:30");
    await save();
    expect(mocks.update).toHaveBeenCalledWith({ id: "a1", body: { clockOutAt: "2099-06-01T10:30:00.000Z" } });
  });

  it("sends only the in time when only it changed", async () => {
    await render("edit", EDIT_ROW);
    setValue(field<HTMLInputElement>("in"), "09:00");
    await save();
    expect(mocks.update).toHaveBeenCalledWith({ id: "a1", body: { clockInAt: "2099-06-01T02:00:00.000Z" } });
  });

  it("closes an open record by adding an out time", async () => {
    await render("edit", row({ shift: ANN_SHIFT, records: [record({ clockOutAt: null, clockOut: null, outSource: null })] }));
    setValue(field<HTMLInputElement>("out"), "17:00");
    await save();
    expect(mocks.update).toHaveBeenCalledWith({ id: "a1", body: { clockOutAt: "2099-06-01T10:00:00.000Z" } });
  });

  it("unlinks the shift with null and clears a note with null", async () => {
    await render("edit", row({ shift: ANN_SHIFT, records: [record({ note: "old" })] }));
    setValue(field<HTMLSelectElement>("shift"), "");
    setValue(field<HTMLTextAreaElement>("note"), "  ");
    await save();
    expect(mocks.update).toHaveBeenCalledWith({ id: "a1", body: { shiftId: null, note: null } });
  });

  it("links an unscheduled record to the person's shift", async () => {
    await render("edit", row({ records: [record({ shiftId: null })], flags: ["unscheduled"] }));
    expect(field<HTMLSelectElement>("shift").value).toBe("");
    setValue(field<HTMLSelectElement>("shift"), "sh1");
    await save();
    expect(mocks.update).toHaveBeenCalledWith({ id: "a1", body: { shiftId: "sh1" } });
  });

  it("with nothing changed it closes without a request", async () => {
    await render("edit", EDIT_ROW);
    await save();
    expect(mocks.update).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("refuses to remove an out time", async () => {
    await render("edit", EDIT_ROW);
    setValue(field<HTMLInputElement>("out"), "");
    await save();
    expect(mocks.update).not.toHaveBeenCalled();
    expect(text()).toContain("cannot be removed");
  });

  it("a row with several records lets the manager pick which one to edit", async () => {
    const second = record({ id: "a2", clockInAt: "2099-06-01T06:00:00.000Z", clockOutAt: "2099-06-01T10:00:00.000Z" });
    await render("edit", row({ shift: ANN_SHIFT, records: [record({ clockOutAt: "2099-06-01T05:00:00.000Z" }), second] }));
    const picker = field<HTMLSelectElement>("record");
    expect(Array.from(picker.options).map((o) => o.value)).toEqual(["a1", "a2"]);
    expect(field<HTMLInputElement>("in").value).toBe("08:57");
    setValue(picker, "a2");
    expect(field<HTMLInputElement>("in").value).toBe("13:00");
    setValue(field<HTMLInputElement>("out"), "16:45");
    await save();
    expect(mocks.update).toHaveBeenCalledWith({ id: "a2", body: { clockOutAt: "2099-06-01T09:45:00.000Z" } });
  });

  it("a single record has no picker", async () => {
    await render("edit", EDIT_ROW);
    expect(q("#att-record")).toBeNull();
  });

  it("delete asks first, and does nothing when the confirm is cancelled", async () => {
    mocks.fire.mockResolvedValue({ isConfirmed: false });
    await render("edit", EDIT_ROW);
    await asyncAct(async () => q<HTMLButtonElement>("[data-delete]")!.click());
    expect(mocks.fire).toHaveBeenCalledWith(expect.objectContaining({ showCancelButton: true }));
    expect(mocks.remove).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("delete after the confirm removes the record and closes", async () => {
    await render("edit", EDIT_ROW);
    await asyncAct(async () => q<HTMLButtonElement>("[data-delete]")!.click());
    expect(mocks.remove).toHaveBeenCalledWith({ id: "a1" });
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe("staffOptions", () => {
  it("merges the day's rows with the staff list, one entry per person with their shifts of the day", () => {
    const rows = [
      row({ staffId: "s2", name: "Bo", shift: DAY_SHIFT }),
      row({ staffId: "s2", name: "Bo", shift: NIGHT_SHIFT }),
      row({ staffId: "s3", name: "Cy" }),
    ];
    expect(staffOptions(rows, [{ id: "s1", name: "Ann" }, { id: "s2", name: "Bo (list)" }])).toEqual([
      { id: "s1", name: "Ann", shifts: [] },
      { id: "s2", name: "Bo", shifts: [DAY_SHIFT, NIGHT_SHIFT] },
      { id: "s3", name: "Cy", shifts: [] },
    ]);
  });
});
