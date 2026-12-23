// @vitest-environment jsdom
// Edge cases the build plan does not list: which day an edited time lands on, links that no
// longer count, DST days, double submits, and refusals from the server.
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
// 09:00–17:00 in Asia/Bangkok on 2099-06-01
const DAY_SHIFT: ShiftRef = { id: "sh1", locationId: "l1", jobRoleId: null, startAt: "2099-06-01T02:00:00.000Z", endAt: "2099-06-01T10:00:00.000Z" };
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
const STAFF: StaffOption[] = [
  { id: "s1", name: "Ann", shifts: [DAY_SHIFT] },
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
const text = () => document.body.textContent ?? "";
const field = <T extends HTMLElement>(id: string) => q<T>(`#att-${id}`)!;
const submitBtn = () => q<HTMLButtonElement>('button[type="submit"]')!;
const save = () => asyncAct(async () => submitBtn().click());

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

describe("AttendanceEditor edges — add", () => {
  it("never sends a position or a source: a manager entry carries no GPS", async () => {
    await render("add", row({ staffId: "s1", shift: DAY_SHIFT, flags: ["not_clocked_in"] }));
    setValue(field<HTMLInputElement>("out"), "17:00");
    await save();
    const body = mocks.add.mock.calls[0][0] as Record<string, unknown>;
    expect(Object.keys(body).sort()).toEqual(["clockInAt", "clockOutAt", "shiftId", "staffId"]);
  });

  it("a not-clocked-in row still pre-fills its shift when the person is missing from the staff list", async () => {
    await render("add", row({ staffId: "s7", name: "Zed", shift: DAY_SHIFT, flags: ["not_clocked_in"] }), { staff: [] });
    expect(field<HTMLSelectElement>("shift").value).toBe("sh1");
    await save();
    expect(mocks.add).toHaveBeenCalledWith({ staffId: "s7", shiftId: "sh1", clockInAt: "2099-06-01T02:00:00.000Z" });
  });

  it("switching the shift to 'No shift' sends the viewed location and no shiftId", async () => {
    await render("add", row({ staffId: "s1", shift: DAY_SHIFT, flags: ["not_clocked_in"] }));
    setValue(field<HTMLSelectElement>("shift"), "");
    await save();
    expect(mocks.add).toHaveBeenCalledWith({ staffId: "s1", locationId: "l1", clockInAt: "2099-06-01T02:00:00.000Z" });
  });

  it("unscheduled times are taken on the viewed date, not on today", async () => {
    await render("add", null, { date: "2099-12-31" });
    setValue(field<HTMLSelectElement>("staff"), "s3");
    setValue(field<HTMLInputElement>("in"), "23:00");
    setValue(field<HTMLInputElement>("out"), "01:00");
    await save();
    expect(mocks.add).toHaveBeenCalledWith({
      staffId: "s3",
      locationId: "l1",
      clockInAt: "2099-12-31T16:00:00.000Z",
      clockOutAt: "2099-12-31T18:00:00.000Z", // 01:00 on 1 January 2100 in Bangkok
    });
  });

  it("an out time equal to the in time is refused", async () => {
    await render("add", row({ staffId: "s1", shift: DAY_SHIFT, flags: ["not_clocked_in"] }));
    setValue(field<HTMLInputElement>("out"), "09:00");
    await save();
    expect(mocks.add).not.toHaveBeenCalled();
    expect(text()).toContain("must differ from the in time");
    expect(onClose).not.toHaveBeenCalled();
  });

  it("a note of exactly 500 characters after trimming is accepted and sent trimmed", async () => {
    await render("add", row({ staffId: "s1", shift: DAY_SHIFT, flags: ["not_clocked_in"] }));
    setValue(field<HTMLTextAreaElement>("note"), `  ${"x".repeat(500)}  `);
    expect(text()).toContain("500/500");
    await save();
    expect(mocks.add).toHaveBeenCalledWith(expect.objectContaining({ note: "x".repeat(500) }));
  });

  it("a second submit while the first is in flight does not post twice", async () => {
    mocks.add.mockReturnValue(new Promise(() => {})); // never settles
    await render("add", row({ staffId: "s1", shift: DAY_SHIFT, flags: ["not_clocked_in"] }));
    await save();
    expect(submitBtn().disabled).toBe(true);
    await save();
    await asyncAct(async () => {
      q<HTMLFormElement>("form")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    });
    expect(mocks.add).toHaveBeenCalledTimes(1);
    expect(onClose).not.toHaveBeenCalled();
  });

  it("clocks going forward (Europe/London 2099-03-29): local times convert with the right offset on each side", async () => {
    await render("add", null, { timezone: "Europe/London", date: "2099-03-29" });
    setValue(field<HTMLSelectElement>("staff"), "s3");
    setValue(field<HTMLInputElement>("in"), "00:30"); // still GMT
    setValue(field<HTMLInputElement>("out"), "08:00"); // BST
    await save();
    expect(mocks.add).toHaveBeenCalledWith({
      staffId: "s3",
      locationId: "l1",
      clockInAt: "2099-03-29T00:30:00.000Z",
      clockOutAt: "2099-03-29T07:00:00.000Z",
    });
  });

  it("clocks going back (Europe/London 2099-10-25): an evening time uses GMT, a time before the change BST", async () => {
    await render("add", null, { timezone: "Europe/London", date: "2099-10-25" });
    setValue(field<HTMLSelectElement>("staff"), "s3");
    setValue(field<HTMLInputElement>("in"), "00:30"); // BST
    setValue(field<HTMLInputElement>("out"), "09:00"); // GMT
    await save();
    expect(mocks.add).toHaveBeenCalledWith({
      staffId: "s3",
      locationId: "l1",
      clockInAt: "2099-10-24T23:30:00.000Z",
      clockOutAt: "2099-10-25T09:00:00.000Z",
    });
  });
});

describe("AttendanceEditor edges — edit", () => {
  it("renders nothing for a row without records", async () => {
    await render("edit", row({ shift: DAY_SHIFT, flags: ["not_clocked_in"] }));
    expect(q("form")).toBeNull();
  });

  it("a link that no longer counts reads as 'No shift' and is not unlinked by an unrelated save", async () => {
    await render("edit", row({ records: [record({ shiftId: "deleted-shift" })], flags: ["unscheduled"] }));
    expect(field<HTMLSelectElement>("shift").value).toBe("");
    setValue(field<HTMLTextAreaElement>("note"), "Checked with Ann");
    await save();
    expect(mocks.update).toHaveBeenCalledWith({ id: "a1", body: { note: "Checked with Ann" } });
  });

  it("an edited time stays on the record's own day, whatever day is being viewed", async () => {
    await render("edit", row({ records: [record({ shiftId: null })], flags: ["unscheduled"] }), { date: "2099-06-05" });
    setValue(field<HTMLInputElement>("in"), "08:30");
    await save();
    expect(mocks.update).toHaveBeenCalledWith({ id: "a1", body: { clockInAt: "2099-06-01T01:30:00.000Z" } });
  });

  it("an overnight record: changing only the out time keeps it on the next day", async () => {
    // 22:00 on 1 June – 06:00 on 2 June in Bangkok
    const overnight = record({ shiftId: null, clockInAt: "2099-06-01T15:00:10.000Z", clockOutAt: "2099-06-01T23:00:50.000Z" });
    await render("edit", row({ records: [overnight], flags: ["unscheduled"] }));
    expect(field<HTMLInputElement>("in").value).toBe("22:00");
    expect(field<HTMLInputElement>("out").value).toBe("06:00");
    setValue(field<HTMLInputElement>("out"), "06:30");
    await save();
    expect(mocks.update).toHaveBeenCalledWith({ id: "a1", body: { clockOutAt: "2099-06-01T23:30:00.000Z" } });
  });

  it("an overnight record: changing only the note sends no times", async () => {
    const overnight = record({ shiftId: null, clockInAt: "2099-06-01T15:00:10.000Z", clockOutAt: "2099-06-01T23:00:50.000Z" });
    await render("edit", row({ records: [overnight], flags: ["unscheduled"] }));
    setValue(field<HTMLTextAreaElement>("note"), "Night cover");
    await save();
    expect(mocks.update).toHaveBeenCalledWith({ id: "a1", body: { note: "Night cover" } });
  });

  it("a night-shift record: an in time after midnight lands on the next day and leaves the out time alone", async () => {
    // 23:40 on 1 June – 07:30 on 2 June in Bangkok, linked to the 23:30 night shift
    const night = record({ staffId: "s9", shiftId: "sh9", clockInAt: "2099-06-01T16:40:00.000Z", clockOutAt: "2099-06-02T00:30:00.000Z" });
    await render("edit", row({ staffId: "s9", name: "Nok", shift: NIGHT_SHIFT, records: [night] }));
    setValue(field<HTMLInputElement>("in"), "00:10");
    await save();
    expect(mocks.update).toHaveBeenCalledWith({ id: "a1", body: { clockInAt: "2099-06-01T17:10:00.000Z" } });
  });

  it("moving the in time past the out time rolls the out time to the next day, and says so first", async () => {
    await render("edit", row({ shift: DAY_SHIFT, records: [record()] }));
    setValue(field<HTMLInputElement>("in"), "18:00");
    expect(text()).toContain("counts as the next day");
    await save();
    expect(mocks.update).toHaveBeenCalledWith({
      id: "a1",
      body: { clockInAt: "2099-06-01T11:00:00.000Z", clockOutAt: "2099-06-02T10:04:00.000Z" },
    });
  });

  it("typing a time and then restoring it sends nothing (the exact instants are kept)", async () => {
    await render("edit", row({ shift: DAY_SHIFT, records: [record()] }));
    setValue(field<HTMLInputElement>("in"), "10:00");
    setValue(field<HTMLInputElement>("in"), "08:57");
    await save();
    expect(mocks.update).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("a blank note on a record with no note is not a change", async () => {
    await render("edit", row({ shift: DAY_SHIFT, records: [record()] }));
    setValue(field<HTMLTextAreaElement>("note"), "   ");
    await save();
    expect(mocks.update).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("an update never sends positions, sources or the staff member", async () => {
    await render("edit", row({ shift: DAY_SHIFT, records: [record()] }));
    setValue(field<HTMLInputElement>("in"), "09:00");
    setValue(field<HTMLInputElement>("out"), "17:00");
    setValue(field<HTMLSelectElement>("shift"), "");
    setValue(field<HTMLTextAreaElement>("note"), "n");
    await save();
    const { body } = mocks.update.mock.calls[0][0] as { body: Record<string, unknown> };
    expect(Object.keys(body).sort()).toEqual(["clockInAt", "clockOutAt", "note", "shiftId"]);
  });

  it("shows the server's refusal of an update and stays open", async () => {
    mocks.update.mockRejectedValue({ message: "Overlaps another attendance record" });
    await render("edit", row({ shift: DAY_SHIFT, records: [record()] }));
    setValue(field<HTMLInputElement>("out"), "17:30");
    await save();
    expect(errorFires()[0][0]).toEqual(expect.objectContaining({ text: "Overlaps another attendance record" }));
    expect(onClose).not.toHaveBeenCalled();
    expect(submitBtn().disabled).toBe(false);
  });

  it("shows the server's refusal of a delete and stays open", async () => {
    mocks.remove.mockRejectedValue({ message: "You cannot change this record" });
    await render("edit", row({ shift: DAY_SHIFT, records: [record()] }));
    await asyncAct(async () => q<HTMLButtonElement>("[data-delete]")!.click());
    expect(mocks.remove).toHaveBeenCalledTimes(1);
    expect(errorFires()[0][0]).toEqual(expect.objectContaining({ text: "You cannot change this record" }));
    expect(onClose).not.toHaveBeenCalled();
  });

  it("picking another record of the row discards what was typed for the first", async () => {
    const first = record({ clockOutAt: "2099-06-01T05:00:00.000Z" });
    const second = record({ id: "a2", clockInAt: "2099-06-01T06:00:00.000Z", clockOutAt: "2099-06-01T10:00:00.000Z" });
    await render("edit", row({ shift: DAY_SHIFT, records: [first, second] }));
    setValue(field<HTMLTextAreaElement>("note"), "for the first");
    setValue(field<HTMLSelectElement>("record"), "a2");
    expect(field<HTMLTextAreaElement>("note").value).toBe("");
    await save();
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("delete on a multi-record row removes the picked record", async () => {
    const first = record({ clockOutAt: "2099-06-01T05:00:00.000Z" });
    const second = record({ id: "a2", clockInAt: "2099-06-01T06:00:00.000Z", clockOutAt: "2099-06-01T10:00:00.000Z" });
    await render("edit", row({ shift: DAY_SHIFT, records: [first, second] }));
    setValue(field<HTMLSelectElement>("record"), "a2");
    await asyncAct(async () => q<HTMLButtonElement>("[data-delete]")!.click());
    expect(mocks.remove).toHaveBeenCalledWith({ id: "a2" });
  });
});
