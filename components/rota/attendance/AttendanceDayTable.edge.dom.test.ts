// @vitest-environment jsdom
// Edge cases the build plan does not list: flag placement on multi-record rows, ends with no
// position, rough fixes, rows with nothing clocked yet, the same person twice on a day, and
// times around midnight / a DST change in the location's timezone.
import React from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AttendanceDay, AttendanceDayRow, AttendanceFlag, AttendanceView, ShiftRef } from "../../../models";

const { act } = React as unknown as { act: (cb: () => unknown) => void };

import AttendanceDayTable, { rowKey } from "./AttendanceDayTable";

const P = { latitude: 13.7563, longitude: 100.5018, accuracyMeters: 12.4 };

const shift = (id: string, startAt = "2099-06-01T02:00:00.000Z", endAt = "2099-06-01T10:00:00.000Z"): ShiftRef => ({
  id, locationId: "l1", jobRoleId: null, startAt, endAt,
});
const record = (id: string, staffId: string, p: Partial<AttendanceView> = {}): AttendanceView => ({
  id, staffId, locationId: "l1", shiftId: null,
  clockInAt: "2099-06-01T02:00:00.000Z", clockIn: P, clockOutAt: null, clockOut: null,
  inSource: "self", outSource: null, note: null, editedAt: null, editedById: null, ...p,
});
const row = (staffId: string, name: string, p: Partial<AttendanceDayRow> = {}): AttendanceDayRow => ({
  staffId, name, image: "", shift: null, records: [], flags: [], clockedMinutes: null, ...p,
});
const dayOf = (rows: AttendanceDayRow[]): AttendanceDay => ({ date: "2099-06-01", locationId: "l1", rows });

let container: HTMLDivElement;
let root: Root;
const onSelect = vi.fn();

beforeEach(() => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  onSelect.mockClear();
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

const render = (rows: AttendanceDayRow[] | undefined, timezone = "Asia/Bangkok") =>
  act(() => {
    root.render(
      React.createElement(AttendanceDayTable, { day: rows ? dayOf(rows) : undefined, timezone, isLoading: false, onSelect }),
    );
  });
const trs = () => Array.from(container.querySelectorAll<HTMLTableRowElement>("tbody tr"));
const cell = (tr: Element, col: string) => tr.querySelector(`[data-col="${col}"]`) as HTMLElement | null;
const chips = (el: Element | null) => Array.from(el?.querySelectorAll("[data-flag]") ?? []).map((c) => c.textContent);
/** The text of each record's line in a per-record cell. */
const lines = (el: Element | null) => Array.from(el?.querySelectorAll(":scope > div > div") ?? []).map((d) => d.textContent);

describe("AttendanceDayTable — flag placement on a row with several records", () => {
  it("Late sits on the first record only, Early finish on the last only", () => {
    render([
      row("s1", "Ann", {
        shift: shift("sh1"),
        records: [
          record("a1", "s1", { shiftId: "sh1", clockInAt: "2099-06-01T02:30:00.000Z", clockOutAt: "2099-06-01T05:00:00.000Z", clockOut: P, outSource: "self" }),
          record("a2", "s1", { shiftId: "sh1", clockInAt: "2099-06-01T06:00:00.000Z", clockOutAt: "2099-06-01T09:00:00.000Z", clockOut: P, outSource: "self" }),
        ],
        flags: ["late", "early_finish"],
        clockedMinutes: 330,
      }),
    ]);
    const [tr] = trs();
    expect(lines(cell(tr, "in"))).toEqual(["09:30Late", "13:00"]);
    expect(lines(cell(tr, "out"))).toEqual(["12:00", "16:00Early finish"]);
    expect(cell(tr, "clocked")!.textContent).toBe("5h 30m");
  });

  it("No clock-out sits on the record that is still open, even when it is not the last", () => {
    // A forgotten clock-out released by the next clock-in: first record open, second closed.
    render([
      row("s1", "Ann", {
        shift: shift("sh1"),
        records: [
          record("a1", "s1", { shiftId: "sh1" }),
          record("a2", "s1", { shiftId: "sh1", clockInAt: "2099-06-01T06:00:00.000Z", clockOutAt: "2099-06-01T10:00:00.000Z", clockOut: P, outSource: "self" }),
        ],
        flags: ["no_clock_out"],
        clockedMinutes: 240,
      }),
    ]);
    const [tr] = trs();
    expect(lines(cell(tr, "out"))).toEqual(["—No clock-out", "17:00"]);
    // The open record has no out end; the closed one has both.
    expect(lines(cell(tr, "location"))).toEqual(["in ±12 m", "in ±12 m·out ±12 m"]);
  });

  it("every flag is rendered exactly once in the row", () => {
    const flags: AttendanceFlag[] = ["late", "early_finish", "unscheduled", "manager_entered", "edited"];
    render([
      row("s1", "Ann", {
        shift: shift("sh1"),
        records: [record("a1", "s1", { clockOutAt: "2099-06-01T05:00:00.000Z", clockOut: P, outSource: "self" })],
        flags,
      }),
    ]);
    const [tr] = trs();
    expect(chips(tr).sort()).toEqual(["Early finish", "Edited", "Entered by manager", "Late", "Unscheduled"].sort());
    expect(chips(cell(tr, "name"))).toEqual(["Unscheduled", "Entered by manager", "Edited"]);
  });
});

describe("AttendanceDayTable — positions", () => {
  it("a manager-entered record has no map link at either end", () => {
    render([
      row("s1", "Ann", {
        shift: shift("sh1"),
        records: [record("a1", "s1", {
          shiftId: "sh1", clockIn: null, inSource: "manager",
          clockOutAt: "2099-06-01T10:00:00.000Z", clockOut: null, outSource: "manager",
        })],
        flags: ["manager_entered"],
        clockedMinutes: 480,
      }),
    ]);
    const [tr] = trs();
    expect(tr.querySelectorAll("a").length).toBe(0);
    expect(cell(tr, "location")!.textContent).toBe("in entered by manager·out entered by manager");
  });

  it("a manager-entered in end with a self clock-out links only the out position", () => {
    render([
      row("s1", "Ann", {
        records: [record("a1", "s1", {
          clockIn: null, inSource: "manager",
          clockOutAt: "2099-06-01T10:00:00.000Z", clockOut: { latitude: -33.8688, longitude: 151.2093, accuracyMeters: 8 }, outSource: "self",
        })],
        flags: ["unscheduled", "manager_entered"],
      }),
    ]);
    const links = Array.from(trs()[0].querySelectorAll("a"));
    expect(links.map((a) => a.textContent)).toEqual(["out ±8 m"]);
    // Southern / eastern hemisphere coordinates keep their signs.
    expect(links[0].getAttribute("href")).toBe("https://www.google.com/maps?q=-33.8688,151.2093");
  });

  it("a self end with no position says so and is never called manager-entered", () => {
    render([row("s1", "Ann", { records: [record("a1", "s1", { clockIn: null, inSource: "self" })], flags: ["unscheduled"] })]);
    const location = cell(trs()[0], "location")!;
    expect(location.textContent).toBe("in no location");
    expect(location.querySelectorAll("a").length).toBe(0);
  });

  it("shows a rough fix in kilometres, and a zero-accuracy fix as ±0 m", () => {
    render([
      row("s1", "Ann", {
        records: [record("a1", "s1", {
          clockIn: { latitude: 0, longitude: 0, accuracyMeters: 1234 },
          clockOutAt: "2099-06-01T10:00:00.000Z", clockOut: { latitude: 1, longitude: 2, accuracyMeters: 0 }, outSource: "self",
        })],
        flags: ["unscheduled"],
      }),
    ]);
    const links = Array.from(trs()[0].querySelectorAll("a"));
    expect(links.map((a) => a.textContent)).toEqual(["in ±1.2 km", "out ±0 m"]);
    // Latitude 0 / longitude 0 is a real position, not a missing one.
    expect(links[0].getAttribute("href")).toBe("https://www.google.com/maps?q=0,0");
  });
});

describe("AttendanceDayTable — rows", () => {
  it("a shift with nothing clocked and no flag yet (not started) shows dashes, not 'Not clocked in'", () => {
    render([row("s1", "Ann", { shift: shift("sh1") })]);
    const [tr] = trs();
    expect(cell(tr, "status")).toBeNull();
    expect(cell(tr, "in")!.textContent).toBe("—");
    expect(cell(tr, "out")!.textContent).toBe("—");
    expect(cell(tr, "clocked")!.textContent).toBe("—");
    expect(cell(tr, "location")!.textContent).toBe("");
    expect(chips(tr)).toEqual([]);
    act(() => tr.click());
    expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ staffId: "s1", records: [] }));
  });

  it("zero clocked minutes is 0h 00m, not a dash", () => {
    render([
      row("s1", "Ann", {
        records: [record("a1", "s1", { clockOutAt: "2099-06-01T02:00:20.000Z", clockOut: P, outSource: "self" })],
        flags: ["unscheduled"],
        clockedMinutes: 0,
      }),
    ]);
    expect(cell(trs()[0], "clocked")!.textContent).toBe("0h 00m");
  });

  it("the same person twice on a day gets two rows, and each selects its own row", () => {
    const rows = [
      row("s1", "Ann", { shift: shift("sh1"), flags: ["not_clocked_in"] }),
      row("s1", "Ann", { shift: shift("sh2", "2099-06-01T11:00:00.000Z", "2099-06-01T14:00:00.000Z"), records: [record("a1", "s1", { shiftId: "sh2", clockInAt: "2099-06-01T11:00:00.000Z" })] }),
      row("s1", "Ann", { records: [record("a2", "s1", { clockInAt: "2099-06-01T15:00:00.000Z" })], flags: ["unscheduled"] }),
      row("s1", "Ann", { records: [record("a3", "s1", { clockInAt: "2099-06-01T16:00:00.000Z" })], flags: ["unscheduled"] }),
    ];
    expect(new Set(rows.map(rowKey)).size).toBe(4);
    render(rows);
    expect(trs().length).toBe(4);
    act(() => trs()[2].click());
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onSelect).toHaveBeenCalledWith(rows[2]);
  });

  it("no day at all (query not loaded, not loading) shows the empty state", () => {
    render(undefined);
    expect(container.textContent).toContain("No shifts or attendance on this day");
  });

  it("the header has the seven columns in order", () => {
    render([row("s1", "Ann", { shift: shift("sh1") })]);
    expect(Array.from(container.querySelectorAll("thead th")).map((th) => th.textContent)).toEqual([
      "Name", "Shift", "In", "Out", "Clocked", "Break", "Location",
    ]);
  });
});

describe("AttendanceDayTable — timezones", () => {
  it("a 23:30 night shift shows local times on both sides of midnight", () => {
    render([
      row("s1", "Ann", {
        shift: shift("sh1", "2099-06-01T16:30:00.000Z", "2099-06-02T00:30:00.000Z"),
        records: [record("a1", "s1", {
          shiftId: "sh1", clockInAt: "2099-06-01T16:28:00.000Z",
          clockOutAt: "2099-06-02T00:31:00.000Z", clockOut: P, outSource: "self",
        })],
        clockedMinutes: 483,
      }),
    ]);
    const [tr] = trs();
    expect(cell(tr, "shift")!.textContent).toBe("23:30–07:30");
    expect(cell(tr, "in")!.textContent).toBe("23:28");
    expect(cell(tr, "out")!.textContent).toBe("07:31");
    expect(cell(tr, "clocked")!.textContent).toBe("8h 03m");
  });

  it("uses the location's zone, not the viewer's: the same instants read differently in London", () => {
    const rows = [row("s1", "Ann", { shift: shift("sh1"), records: [record("a1", "s1", { shiftId: "sh1" })] })];
    render(rows, "Europe/London");
    expect(cell(trs()[0], "shift")!.textContent).toBe("03:00–11:00"); // BST = UTC+1 in June
    expect(cell(trs()[0], "in")!.textContent).toBe("03:00");
  });

  it("on the day the clocks go forward, times follow the new offset", () => {
    // Europe/London 2099-03-29: 01:00 GMT -> 02:00 BST. A 00:30–08:00 local shift is 7h30 long.
    render(
      [
        row("s1", "Ann", {
          shift: shift("sh1", "2099-03-29T00:30:00.000Z", "2099-03-29T07:00:00.000Z"),
          records: [record("a1", "s1", {
            shiftId: "sh1", clockInAt: "2099-03-29T00:30:00.000Z",
            clockOutAt: "2099-03-29T07:00:00.000Z", clockOut: P, outSource: "self",
          })],
          clockedMinutes: 390,
        }),
      ],
      "Europe/London",
    );
    const [tr] = trs();
    expect(cell(tr, "shift")!.textContent).toBe("00:30–08:00");
    expect(cell(tr, "in")!.textContent).toBe("00:30");
    expect(cell(tr, "out")!.textContent).toBe("08:00");
    expect(cell(tr, "clocked")!.textContent).toBe("6h 30m");
  });
});
