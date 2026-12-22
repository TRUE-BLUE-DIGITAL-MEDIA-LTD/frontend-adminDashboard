// @vitest-environment jsdom
import React from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AttendanceDay, AttendanceDayRow, AttendanceView, ShiftRef } from "../../../models";

// react 18.3 exports `act`, but @types/react 18.2 does not declare it yet.
const { act } = React as unknown as { act: (cb: () => unknown) => void };

import AttendanceDayTable from "./AttendanceDayTable";
import { mapUrl } from "./attendance.logic";

const TZ = "Asia/Bangkok";
const P_IN = { latitude: 13.7563, longitude: 100.5018, accuracyMeters: 12.4 };
const P_OUT = { latitude: 13.7, longitude: 100.5, accuracyMeters: 20 };

// 09:00–17:00 in Asia/Bangkok on 2099-06-01
const shift = (id: string): ShiftRef => ({
  id, locationId: "l1", jobRoleId: null, startAt: "2099-06-01T02:00:00.000Z", endAt: "2099-06-01T10:00:00.000Z",
});
const record = (id: string, staffId: string, p: Partial<AttendanceView> = {}): AttendanceView => ({
  id, staffId, locationId: "l1", shiftId: null,
  clockInAt: "2099-06-01T02:00:00.000Z", clockIn: P_IN, clockOutAt: null, clockOut: null,
  inSource: "self", outSource: null, note: null, editedAt: null, editedById: null, ...p,
});
const row = (staffId: string, name: string, p: Partial<AttendanceDayRow>): AttendanceDayRow => ({
  staffId, name, image: "", shift: null, records: [], flags: [], clockedMinutes: null, ...p,
});

const ROWS: AttendanceDayRow[] = [
  row("s1", "Ann", {
    shift: shift("sh1"),
    records: [record("a1", "s1", { shiftId: "sh1", clockInAt: "2099-06-01T02:21:00.000Z" })],
    flags: ["late", "no_clock_out"],
  }),
  row("s2", "Bo", { shift: shift("sh2"), flags: ["not_clocked_in"] }),
  row("s3", "Cy", {
    records: [record("a3", "s3", {
      clockInAt: "2099-06-01T03:02:00.000Z", clockOutAt: "2099-06-01T07:30:00.000Z", clockOut: P_OUT, outSource: "self",
    })],
    flags: ["unscheduled"],
    clockedMinutes: 268,
  }),
  row("s4", "Dee", {
    shift: shift("sh4"),
    records: [
      record("a4", "s4", { shiftId: "sh4", clockOutAt: "2099-06-01T05:00:00.000Z", clockOut: P_OUT, outSource: "self" }),
      record("a5", "s4", {
        shiftId: "sh4", clockInAt: "2099-06-01T06:00:00.000Z",
        clockOutAt: "2099-06-01T10:00:00.000Z", clockOut: P_OUT, outSource: "self",
      }),
    ],
    clockedMinutes: 420,
  }),
  row("s5", "Eve", {
    shift: shift("sh5"),
    records: [record("a6", "s5", {
      shiftId: "sh5", clockOutAt: "2099-06-01T09:00:00.000Z", clockOut: null, outSource: "manager",
      editedAt: "2099-06-01T11:00:00.000Z", editedById: "u9",
    })],
    flags: ["early_finish", "manager_entered", "edited"],
    clockedMinutes: 420,
  }),
];
const DAY: AttendanceDay = { date: "2099-06-01", locationId: "l1", rows: ROWS };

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

const render = (day: AttendanceDay | undefined = DAY, isLoading = false) =>
  act(() => {
    root.render(React.createElement(AttendanceDayTable, { day, timezone: TZ, isLoading, onSelect }));
  });
const tr = (staffId: string) => container.querySelector(`tr[data-staff="${staffId}"]`) as HTMLTableRowElement;
const cell = (staffId: string, col: string) => tr(staffId).querySelector(`[data-col="${col}"]`) as HTMLElement | null;
const chips = (el: Element | null) => Array.from(el?.querySelectorAll("[data-flag]") ?? []).map((c) => c.textContent);

describe("AttendanceDayTable", () => {
  it("shows the shift and the times in the location's timezone", () => {
    render();
    expect(cell("s1", "shift")!.textContent).toBe("09:00–17:00");
    expect(cell("s1", "in")!.textContent).toContain("09:21");
    expect(cell("s3", "in")!.textContent).toContain("10:02");
    expect(cell("s3", "out")!.textContent).toContain("14:30");
    expect(cell("s3", "clocked")!.textContent).toBe("4h 28m");
  });

  it("puts Late beside the in time and No clock-out beside the out time", () => {
    render();
    expect(chips(cell("s1", "in"))).toEqual(["Late"]);
    expect(chips(cell("s1", "out"))).toEqual(["No clock-out"]);
    expect(chips(cell("s1", "name"))).toEqual([]);
    expect(cell("s1", "clocked")!.textContent).toBe("—");
  });

  it("shows Not clocked in across the In and Out columns", () => {
    render();
    const status = cell("s2", "status") as HTMLTableCellElement;
    expect(status.colSpan).toBe(2);
    expect(chips(status)).toEqual(["Not clocked in"]);
    expect(cell("s2", "in")).toBeNull();
    expect(cell("s2", "out")).toBeNull();
    expect(tr("s2").querySelectorAll("a").length).toBe(0);
  });

  it("marks an unscheduled row in the Shift column and beside the name", () => {
    render();
    expect(cell("s3", "shift")!.textContent).toBe("Unscheduled");
    expect(chips(cell("s3", "name"))).toEqual(["Unscheduled"]);
  });

  it("shows break taken against planned, and On break beside the last out time", () => {
    const base = ROWS[3];
    render({ ...DAY, rows: [
      { ...base, breakMinutes: 75, shift: { ...base.shift!, breakMinutes: 30 }, flags: ["on_break"] },
      row("s9", "Zed", {}),
    ] });
    expect(cell("s4", "break")!.textContent).toBe("1h 15m / 30m planned");
    expect(chips(cell("s4", "out"))).toEqual(["On break"]);
    expect(cell("s9", "break")!.textContent).toBe("—");
  });

  it("lists each record of a two-record row on its own line with the summed time", () => {
    render();
    const ins = Array.from(cell("s4", "in")!.querySelectorAll("[data-record]")).map((e) => e.textContent);
    const outs = Array.from(cell("s4", "out")!.querySelectorAll("[data-record]")).map((e) => e.textContent);
    expect(ins).toEqual(["09:00", "13:00"]);
    expect(outs).toEqual(["12:00", "17:00"]);
    expect(cell("s4", "clocked")!.textContent).toBe("7h 00m");
    expect(cell("s4", "location")!.querySelectorAll("a").length).toBe(4);
  });

  it("links each position to the map in a new tab", () => {
    render();
    const links = Array.from(cell("s3", "location")!.querySelectorAll("a"));
    expect(links.map((a) => a.textContent)).toEqual(["in ±12 m", "out ±20 m"]);
    expect(links[0].getAttribute("href")).toBe("https://www.google.com/maps?q=13.7563,100.5018");
    expect(links[0].getAttribute("href")).toBe(mapUrl(P_IN));
    expect(links[1].getAttribute("href")).toBe(mapUrl(P_OUT));
    for (const a of links) {
      expect(a.getAttribute("target")).toBe("_blank");
      expect(a.getAttribute("rel")).toBe("noopener noreferrer");
    }
  });

  it("shows a manager-entered end as text without a link, and the badges by the name", () => {
    render();
    const location = cell("s5", "location")!;
    const links = Array.from(location.querySelectorAll("a"));
    expect(links.map((a) => a.textContent)).toEqual(["in ±12 m"]);
    expect(location.textContent).toContain("out entered by manager");
    expect(chips(cell("s5", "name"))).toEqual(["Entered by manager", "Edited"]);
    expect(chips(cell("s5", "out"))).toEqual(["Early finish"]);
  });

  it("an open record shows no out end in the Location column", () => {
    render();
    expect(cell("s1", "location")!.textContent).toBe("in ±12 m");
  });

  it("clicking a not-clocked-in row selects that row", () => {
    render();
    act(() => tr("s2").click());
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onSelect).toHaveBeenCalledWith(ROWS[1]);
  });

  it("the name is a button that selects the row once", () => {
    render();
    act(() => (cell("s4", "name")!.querySelector("button") as HTMLButtonElement).click());
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onSelect).toHaveBeenCalledWith(ROWS[3]);
  });

  it("clicking a map link does not open the editor", () => {
    render();
    const link = cell("s3", "location")!.querySelector("a") as HTMLAnchorElement;
    link.addEventListener("click", (e) => e.preventDefault()); // jsdom cannot navigate
    act(() => link.click());
    expect(onSelect).not.toHaveBeenCalled();
  });

  it("shows a loading state", () => {
    render(undefined, true);
    expect(container.querySelector('[aria-busy="true"]')).not.toBeNull();
    expect(container.querySelector("table")).toBeNull();
  });

  it("shows the empty state", () => {
    render({ ...DAY, rows: [] });
    expect(container.textContent).toContain("No shifts or attendance on this day");
    expect(container.querySelector("table")).toBeNull();
  });
});
