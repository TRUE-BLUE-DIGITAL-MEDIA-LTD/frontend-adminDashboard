// @vitest-environment jsdom
// The /rota/attendance page: toolbar defaults, day stepper, states, and which editor mode a row
// opens. The guard is a pass-through here; its rules are tested in
// components/auth/withAuth.dom.test.ts.
import React from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AttendanceDay, AttendanceDayRow, AttendanceView, RotaLocation, RotaMe, ShiftRef, StaffListItem } from "../../../models";

const { act } = React as unknown as { act: (cb: () => unknown) => void };

const state = vi.hoisted(() => ({
  me: null as any,
  day: { data: undefined as any, isLoading: false, error: null as unknown, refetch: (() => {}) as () => void },
  staff: [] as any[],
  dayInputs: [] as Array<{ locationId: string; date: string }>,
  staffArgs: [] as unknown[][],
  editor: [] as any[],
}));

vi.mock("../../../react-query/rota", () => ({
  useRotaMe: () => ({ data: state.me }),
  useAttendanceDay: (input: { locationId: string; date: string }) => {
    state.dayInputs.push(input);
    return state.day;
  },
  useRotaStaff: (...args: unknown[]) => {
    state.staffArgs.push(args);
    return { data: state.staff };
  },
  usePendingLeave: () => ({ data: [] }),
  useAddAttendance: () => ({ mutateAsync: async () => ({}) }),
  useUpdateAttendance: () => ({ mutateAsync: async () => ({}) }),
  useDeleteAttendance: () => ({ mutateAsync: async () => ({}) }),
}));
vi.mock("../../auth/withAuth", () => ({ default: (Page: unknown) => Page }));
vi.mock("../../../layouts/dashboardLayout", () => ({
  default: ({ children }: { children: React.ReactNode }) => React.createElement("div", null, children),
}));
vi.mock("../RotaShell", () => ({
  default: ({ children }: { children: React.ReactNode }) => React.createElement("div", null, children),
}));
vi.mock("./AttendanceEditor", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./AttendanceEditor")>();
  return {
    ...actual,
    default: (props: any) => {
      state.editor.push(props);
      return React.createElement("div", { "data-editor": props.mode });
    },
  };
});

import GuardedPage from "../../../app/rota/attendance/page";

// The mocked guard returns the page itself, which takes the props the guard normally supplies.
const AttendancePage = GuardedPage as React.ComponentType<any>;

const loc = (id: string, name: string, timezone: string): RotaLocation => ({
  id, name, timezone, isArchived: false, createAt: "", updateAt: "",
});
const BKK = loc("l1", "Bangkok", "Asia/Bangkok");
const LDN = loc("l2", "London", "Europe/London");

const profile = (id: string, p: Partial<StaffListItem["profile"]> = {}): StaffListItem["profile"] => ({
  id, createAt: "", updateAt: "", userId: `u-${id}`, level: "employee", locationIds: ["l1"], managedLocationIds: [],
  jobRoleIds: [], workingDays: [true, true, true, true, true, false, false],
  holidayAllowanceDays: null, allowanceOverrides: [], startDate: null, finalDate: null, sortOrder: 0,
  groupName: null, isArchived: false, ...p,
});
const staffItem = (id: string, name: string, p: Partial<StaffListItem["profile"]> = {}): StaffListItem => ({
  profile: profile(id, p), user: { id: `u-${id}`, name, email: `${id}@x.test`, image: "", role: "user" }, hasSignedIn: true,
});
const meOf = (p: Partial<RotaMe>): RotaMe => ({
  profile: null, isRotaAdmin: false, level: "employee", locations: [BKK, LDN], jobRoles: [], ...p,
});
const ADMIN = meOf({ isRotaAdmin: true, level: "admin" });
const MANAGER = meOf({ level: "manager", profile: profile("m1", { level: "manager", locationIds: ["l1", "l2"], managedLocationIds: ["l2"] }) });

const SHIFT: ShiftRef = { id: "sh1", locationId: "l1", jobRoleId: null, startAt: "2099-06-02T02:00:00.000Z", endAt: "2099-06-02T10:00:00.000Z" };
const REC: AttendanceView = {
  id: "a1", staffId: "s1", locationId: "l1", shiftId: "sh1",
  clockInAt: "2099-06-02T02:00:00.000Z", clockIn: { latitude: 1, longitude: 2, accuracyMeters: 5 }, clockOutAt: null, clockOut: null,
  inSource: "self", outSource: null, note: null, editedAt: null, editedById: null,
};
const row = (staffId: string, name: string, p: Partial<AttendanceDayRow> = {}): AttendanceDayRow => ({
  staffId, name, image: "", shift: null, records: [], flags: [], clockedMinutes: null, ...p,
});
const ROWS: AttendanceDayRow[] = [
  row("s1", "Ann", { shift: SHIFT, records: [REC] }),
  row("s2", "Bo", { shift: { ...SHIFT, id: "sh2" }, flags: ["not_clocked_in"] }),
  row("s3", "Cy", { shift: { ...SHIFT, id: "sh3" } }), // shift not started: nothing clocked, no flag
];
const dayOf = (rows: AttendanceDayRow[]): AttendanceDay => ({ date: "2099-06-02", locationId: "l1", rows });

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  // 01:30 on Tue 2 June in Bangkok, 19:30 on Mon 1 June in London.
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2099-06-01T18:30:00.000Z"));
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  state.me = ADMIN;
  state.day = { data: dayOf(ROWS), isLoading: false, error: null, refetch: vi.fn() };
  state.staff = [];
  state.dayInputs = [];
  state.staffArgs = [];
  state.editor = [];
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.useRealTimers();
});

const render = (serverMe: RotaMe | null = null) =>
  act(() => {
    root.render(React.createElement(AttendancePage, { user: { role: "user" }, me: serverMe }));
  });
const lastInput = () => state.dayInputs[state.dayInputs.length - 1];
const lastEditor = () => state.editor[state.editor.length - 1];
const btn = (label: string) =>
  Array.from(container.querySelectorAll("button")).find((b) => b.getAttribute("aria-label") === label || b.textContent === label) as HTMLButtonElement;
const locationSelect = () => container.querySelector('select[aria-label="Location"]') as HTMLSelectElement;
const dayText = () => container.querySelector('[aria-label="Day"] span')!.textContent;
const tr = (staffId: string) => container.querySelector(`tr[data-staff="${staffId}"]`) as HTMLTableRowElement;
function choose(el: HTMLSelectElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value")!.set!;
  act(() => {
    setter.call(el, value);
    el.dispatchEvent(new Event("change", { bubbles: true }));
  });
}

describe("/rota/attendance — toolbar defaults", () => {
  it("defaults to the first location and to today in that location's timezone", () => {
    render();
    expect(locationSelect().value).toBe("l1");
    // Already Tuesday in Bangkok although it is still Monday in UTC.
    expect(lastInput()).toEqual({ locationId: "l1", date: "2099-06-02" });
    expect(dayText()).toBe("Tue 2 Jun");
  });

  it("offers every location of the person, in order", () => {
    render();
    expect(Array.from(locationSelect().options).map((o) => [o.value, o.textContent])).toEqual([
      ["l1", "Bangkok"],
      ["l2", "London"],
    ]);
  });

  it("'today' follows the location: switching to London shows Monday", () => {
    render();
    choose(locationSelect(), "l2");
    expect(lastInput()).toEqual({ locationId: "l2", date: "2099-06-01" });
    expect(dayText()).toBe("Mon 1 Jun");
  });

  it("a manager starts on the first location they manage, not one they only work at", () => {
    state.me = MANAGER;
    render();
    expect(locationSelect().value).toBe("l2");
    expect(lastInput()).toEqual({ locationId: "l2", date: "2099-06-01" });
  });

  it("a manager is offered only the locations they manage", () => {
    state.me = MANAGER;
    render();
    expect(Array.from(locationSelect().options).map((o) => o.value)).toEqual(["l2"]);
  });

  it("uses the server-side me until the query has answered", () => {
    state.me = undefined;
    render(MANAGER);
    expect(locationSelect().value).toBe("l2");
  });

  it("with no locations it asks for nothing and Add record is disabled", () => {
    state.me = meOf({ isRotaAdmin: true, level: "admin", locations: [] });
    render();
    expect(container.textContent).toContain("No locations to show.");
    expect(lastInput().locationId).toBe("");
    expect(btn("Add record").disabled).toBe(true);
    expect(container.querySelector("table")).toBeNull();
  });
});

describe("/rota/attendance — day stepper", () => {
  it("steps back and forward one day at a time", () => {
    render();
    act(() => btn("Previous day").click());
    expect(lastInput().date).toBe("2099-06-01");
    expect(dayText()).toBe("Mon 1 Jun");
    act(() => btn("Next day").click());
    act(() => btn("Next day").click());
    expect(lastInput().date).toBe("2099-06-03");
    expect(dayText()).toBe("Wed 3 Jun");
  });

  it("a chosen day is kept when the location changes", () => {
    render();
    act(() => btn("Previous day").click()); // 1 June, chosen while on Bangkok
    act(() => btn("Previous day").click()); // 31 May
    choose(locationSelect(), "l2");
    expect(lastInput()).toEqual({ locationId: "l2", date: "2099-05-31" });
  });

  it("steps across a year end", () => {
    vi.setSystemTime(new Date("2099-12-31T10:00:00.000Z"));
    render();
    expect(lastInput().date).toBe("2099-12-31");
    act(() => btn("Next day").click());
    expect(lastInput().date).toBe("2100-01-01");
    act(() => btn("Previous day").click());
    expect(lastInput().date).toBe("2099-12-31");
  });

  it("steps one calendar day across a DST change", () => {
    state.me = meOf({ isRotaAdmin: true, level: "admin", locations: [LDN] });
    vi.setSystemTime(new Date("2099-03-28T23:30:00.000Z")); // 23:30 GMT, the night the clocks go forward
    render();
    expect(lastInput().date).toBe("2099-03-28");
    act(() => btn("Next day").click());
    expect(lastInput().date).toBe("2099-03-29");
    act(() => btn("Next day").click());
    expect(lastInput().date).toBe("2099-03-30");
  });
});

describe("/rota/attendance — states", () => {
  it("shows the day's rows with times in the location's timezone", () => {
    render();
    expect(tr("s1").querySelector('[data-col="shift"]')!.textContent).toBe("09:00–17:00");
  });

  it("shows a loading state", () => {
    state.day = { data: undefined, isLoading: true, error: null, refetch: vi.fn() };
    render();
    expect(container.querySelector('[aria-busy="true"]')).not.toBeNull();
  });

  it("shows the empty state", () => {
    state.day = { data: dayOf([]), isLoading: false, error: null, refetch: vi.fn() };
    render();
    expect(container.textContent).toContain("No shifts or attendance on this day");
  });

  it("an error shows an alert with Retry, which refetches, and no table", () => {
    const refetch = vi.fn();
    state.day = { data: undefined, isLoading: false, error: new Error("403"), refetch };
    render();
    const alert = container.querySelector('[role="alert"]')!;
    expect(alert.textContent).toContain("Could not load attendance");
    expect(container.querySelector("table")).toBeNull();
    act(() => btn("Retry").click());
    expect(refetch).toHaveBeenCalledTimes(1);
  });
});

describe("/rota/attendance — opening the editor", () => {
  it("is closed to begin with", () => {
    render();
    expect(document.body.querySelector("[data-editor]")).toBeNull();
  });

  it("a row with a record opens edit mode for that row", () => {
    render();
    act(() => tr("s1").click());
    expect(lastEditor()).toEqual(
      expect.objectContaining({ mode: "edit", row: ROWS[0], locationId: "l1", timezone: "Asia/Bangkok", date: "2099-06-02" }),
    );
  });

  it("a not-clocked-in row opens add mode pre-filled from that row", () => {
    render();
    act(() => tr("s2").click());
    expect(lastEditor()).toEqual(expect.objectContaining({ mode: "add", row: ROWS[1] }));
  });

  it("a shift row with nothing clocked yet also opens add mode", () => {
    render();
    act(() => tr("s3").click());
    expect(lastEditor()).toEqual(expect.objectContaining({ mode: "add", row: ROWS[2] }));
  });

  it("Add record opens add mode with no row, on the viewed day and location", () => {
    render();
    choose(locationSelect(), "l2");
    act(() => btn("Next day").click());
    act(() => btn("Add record").click());
    expect(lastEditor()).toEqual(
      expect.objectContaining({ mode: "add", row: null, locationId: "l2", timezone: "Europe/London", date: "2099-06-02" }),
    );
  });

  it("closing the editor removes it", () => {
    render();
    act(() => tr("s1").click());
    expect(document.body.querySelector("[data-editor]")).not.toBeNull();
    act(() => lastEditor().onClose());
    expect(document.body.querySelector("[data-editor]")).toBeNull();
  });
});

describe("/rota/attendance — people offered in the staff picker", () => {
  const LIST = [
    staffItem("s8", "Hana"),
    staffItem("s9", "Gone", { isArchived: true }),
    staffItem("s10", "Elsewhere", { locationIds: ["l2"] }),
    staffItem("s11", "Boss", { level: "admin" }),
    staffItem("m1", "Me Manager", { level: "manager", managedLocationIds: ["l1"] }),
  ];
  const names = () => (lastEditor().staff as Array<{ name: string }>).map((s) => s.name);

  it("asks for the selected location's active staff", () => {
    render();
    expect(state.staffArgs[state.staffArgs.length - 1].slice(0, 2)).toEqual(["l1", false]);
  });

  it("a manager is offered the day's people plus the location's staff, without archived, other-location, admin-level people or themself", () => {
    state.me = meOf({ level: "manager", profile: profile("m1", { level: "manager", managedLocationIds: ["l1"] }) });
    state.staff = LIST;
    render();
    act(() => btn("Add record").click());
    expect(names()).toEqual(["Ann", "Bo", "Cy", "Hana"]);
  });

  it("a rota admin is also offered admin-level people and managers", () => {
    state.staff = LIST;
    render();
    act(() => btn("Add record").click());
    expect(names()).toEqual(["Ann", "Bo", "Boss", "Cy", "Hana", "Me Manager"]);
  });

  it("each person carries their shifts of the day for the shift select", () => {
    render();
    act(() => btn("Add record").click());
    const ann = (lastEditor().staff as Array<{ id: string; shifts: ShiftRef[] }>).find((s) => s.id === "s1")!;
    expect(ann.shifts.map((s) => s.id)).toEqual(["sh1"]);
  });
});
