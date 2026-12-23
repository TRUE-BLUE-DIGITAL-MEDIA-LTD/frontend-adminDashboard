// @vitest-environment jsdom
// Edge cases the plan does not list: races, nulls and timezones around the clock card.
import React from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AttendanceMe, AttendanceMineRow, AttendanceView, RotaJobRole, RotaLocation } from "../../../models";

const { act } = React as unknown as { act: (cb: () => unknown) => void };
const asyncAct = act as unknown as (cb: () => Promise<void>) => Promise<void>;

const mocks = vi.hoisted(() => ({
  me: { data: undefined as unknown, isLoading: false, error: null as unknown, refetch: vi.fn() },
  mine: { data: undefined as unknown, isLoading: false, error: null as unknown, refetch: vi.fn() },
  mineInput: vi.fn(),
  clockIn: vi.fn(async (_: unknown): Promise<any> => ({})),
  clockOut: vi.fn(async (_: unknown): Promise<any> => ({})),
  startBreak: vi.fn(async (_: unknown): Promise<any> => ({})),
  finishShift: vi.fn(async (): Promise<any> => ({})),
  getPosition: vi.fn(async (): Promise<any> => ({})),
  fire: vi.fn(async (_: unknown): Promise<any> => ({ isConfirmed: true })),
}));

vi.mock("../../../react-query/rota", () => ({
  useAttendanceMe: () => mocks.me,
  useMyAttendance: (input: unknown) => {
    mocks.mineInput(input);
    return mocks.mine;
  },
  useClockIn: () => ({ mutateAsync: mocks.clockIn, isPending: false }),
  useClockOut: () => ({ mutateAsync: mocks.clockOut, isPending: false }),
  useStartBreak: () => ({ mutateAsync: mocks.startBreak, isPending: false }),
  useFinishShift: () => ({ mutateAsync: mocks.finishShift, isPending: false }),
}));
vi.mock("../../../utils/rota/geolocation", async (importOriginal) => {
  const real = await importOriginal<typeof import("../../../utils/rota/geolocation")>();
  return { ...real, getPosition: mocks.getPosition };
});
vi.mock("../../ui/swal", () => ({ default: { fire: mocks.fire } }));

import { GeoError, geoMessage } from "../../../utils/rota/geolocation";
import ClockCard from "./ClockCard";
import MyAttendance from "./MyAttendance";

const POINT = { latitude: 13.7563, longitude: 100.5018, accuracyMeters: 12.4 };
const loc = (id: string, name: string, timezone = "Asia/Bangkok") =>
  ({ id, name, timezone, isArchived: false, createAt: "", updateAt: "" }) as RotaLocation;
const LOCATIONS = [loc("l1", "Bangkok"), loc("l2", "London", "Europe/London")];
const ROLES = [{ id: "j1", name: "Support", colour: "#123456" } as RotaJobRole];
const SHIFT = { id: "sh1", locationId: "l1", jobRoleId: "j1", startAt: "2099-06-01T02:00:00.000Z", endAt: "2099-06-01T10:00:00.000Z" };
const record = (p: Partial<AttendanceView> = {}): AttendanceView => ({
  id: "a1", staffId: "s1", locationId: "l1", shiftId: "sh1",
  clockInAt: "2099-06-01T01:57:00.000Z", clockIn: POINT, clockOutAt: null, clockOut: null,
  inSource: "self", outSource: null, note: null, editedAt: null, editedById: null, ...p,
});
const me = (p: Partial<AttendanceMe> = {}): AttendanceMe => ({
  open: null, shift: SHIFT, needsLocation: false, locationIds: ["l1"], ...p,
});

const IPHONE =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1";
const useDevice = (ua: string) => vi.spyOn(navigator, "userAgent", "get").mockReturnValue(ua);

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  useDevice(IPHONE);
  mocks.me = { data: me(), isLoading: false, error: null, refetch: vi.fn() };
  mocks.mine = { data: [], isLoading: false, error: null, refetch: vi.fn() };
  mocks.mineInput.mockReset();
  mocks.clockIn.mockReset();
  mocks.clockIn.mockResolvedValue(record());
  mocks.clockOut.mockReset();
  mocks.clockOut.mockResolvedValue(record({ clockOutAt: "2099-06-01T10:04:00.000Z" }));
  mocks.getPosition.mockReset();
  mocks.getPosition.mockResolvedValue(POINT);
  mocks.fire.mockReset();
  // Before the shift ends the clock-out prompt offers a break first; "Finish shift" is its deny button.
  mocks.fire.mockImplementation(async (o: any) =>
    o?.showDenyButton ? { isConfirmed: false, isDenied: true } : { isConfirmed: true });
  mocks.startBreak.mockReset();
  mocks.startBreak.mockResolvedValue({});
  mocks.finishShift.mockReset();
  mocks.finishShift.mockResolvedValue({});
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.useRealTimers();
});

const text = () => container.textContent ?? "";
const q = <T extends Element>(sel: string) => container.querySelector(sel) as T | null;
const clockBtn = () => q<HTMLButtonElement>("button[data-clock]")!;
const alertText = () => q('[role="alert"]')?.textContent ?? "";
const press = (el: HTMLElement) => asyncAct(async () => { el.click(); });
const renderCard = (data: AttendanceMe = me()) => {
  mocks.me = { ...mocks.me, data };
  return asyncAct(async () => {
    root.render(React.createElement(ClockCard, { locations: LOCATIONS, jobRoles: ROLES }));
  });
};
const successCalls = () =>
  mocks.fire.mock.calls.filter(([arg]) => (arg as { icon?: string })?.icon === "success");

describe("ClockCard — no position, no request", () => {
  it("position unavailable: sends nothing and shows the fallback message", async () => {
    mocks.getPosition.mockRejectedValueOnce(new GeoError("unavailable"));
    await renderCard();
    await press(clockBtn());
    expect(mocks.clockIn).not.toHaveBeenCalled();
    expect(alertText()).toContain(geoMessage("unavailable"));
    expect(successCalls()).toHaveLength(0);
    expect(clockBtn().textContent).toBe("Clock in");
    expect(clockBtn().disabled).toBe(false);
  });

  it("an unexpected (non-GeoError) failure while locating still sends nothing", async () => {
    mocks.getPosition.mockRejectedValueOnce(new TypeError("boom"));
    await renderCard();
    await press(clockBtn());
    expect(mocks.clockIn).not.toHaveBeenCalled();
    expect(alertText()).toContain("Could not get your location");
    expect(successCalls()).toHaveLength(0);
  });

  it("clock out timed out: nothing sent, then Try again locates without asking to confirm twice", async () => {
    mocks.getPosition.mockRejectedValueOnce(new GeoError("timeout"));
    await renderCard(me({ open: record() }));
    await press(clockBtn());
    expect(mocks.clockOut).not.toHaveBeenCalled();
    expect(alertText()).toContain(geoMessage("timeout"));
    const confirms = () =>
      mocks.fire.mock.calls.filter(([arg]) => (arg as { showCancelButton?: boolean })?.showCancelButton);
    expect(confirms()).toHaveLength(1);
    await press(q<HTMLButtonElement>("button[data-retry]")!);
    expect(confirms()).toHaveLength(1);
    expect(mocks.clockOut).toHaveBeenCalledTimes(1);
    expect(mocks.clockOut).toHaveBeenCalledWith(POINT);
    expect(mocks.clockIn).not.toHaveBeenCalled();
  });

  it("needsLocation: a retry after a denied position keeps the chosen location", async () => {
    mocks.getPosition.mockRejectedValueOnce(new GeoError("denied"));
    await renderCard(me({ shift: null, needsLocation: true, locationIds: ["l1", "l2"] }));
    const select = q<HTMLSelectElement>("select#clock-location")!;
    act(() => {
      select.value = "l2";
      select.dispatchEvent(new Event("change", { bubbles: true }));
    });
    await press(clockBtn());
    expect(mocks.clockIn).not.toHaveBeenCalled();
    await press(q<HTMLButtonElement>("button[data-retry]")!);
    expect(mocks.clockIn).toHaveBeenCalledTimes(1);
    expect(mocks.clockIn).toHaveBeenCalledWith({ ...POINT, locationId: "l2" });
  });
});

describe("ClockCard — races", () => {
  it("a second tap while the clock-in is being saved does not send twice", async () => {
    let saved!: (v: AttendanceView) => void;
    mocks.clockIn.mockImplementationOnce(() => new Promise((r) => { saved = r; }));
    await renderCard();
    await press(clockBtn());
    expect(clockBtn().textContent).toBe("Saving…");
    expect(clockBtn().disabled).toBe(true);
    await press(clockBtn());
    expect(mocks.getPosition).toHaveBeenCalledTimes(1);
    expect(mocks.clockIn).toHaveBeenCalledTimes(1);
    await asyncAct(async () => { saved(record()); });
    expect(successCalls()).toHaveLength(1);
  });

  it("a second tap while the clock-out confirm is open asks and sends only once", async () => {
    let answer!: (v: { isConfirmed: boolean; isDenied?: boolean }) => void;
    mocks.fire.mockImplementationOnce(() => new Promise((r) => { answer = r; }));
    await renderCard(me({ open: record() }));
    await press(clockBtn());
    await press(clockBtn());
    expect(mocks.fire).toHaveBeenCalledTimes(1);
    expect(mocks.getPosition).not.toHaveBeenCalled();
    await asyncAct(async () => { answer({ isConfirmed: false, isDenied: true }); });
    expect(mocks.getPosition).toHaveBeenCalledTimes(1);
    expect(mocks.clockOut).toHaveBeenCalledTimes(1);
  });

  it("an API error on clock out is shown, refetches, and no success is claimed", async () => {
    mocks.clockOut.mockRejectedValueOnce({ message: "Not clocked in" });
    await renderCard(me({ open: record() }));
    await press(clockBtn());
    expect(mocks.fire).toHaveBeenCalledWith(expect.objectContaining({ icon: "error" }));
    expect(successCalls()).toHaveLength(0);
    expect(mocks.me.refetch).toHaveBeenCalled();
    expect(q('[role="alert"]')).toBeNull();
  });
});

describe("ClockCard — retry races and repeated failures", () => {
  it("a double tap on Try again locates and sends only once", async () => {
    mocks.getPosition.mockRejectedValueOnce(new GeoError("timeout"));
    await renderCard();
    await press(clockBtn());
    let gotPosition!: (p: typeof POINT) => void;
    mocks.getPosition.mockImplementationOnce(() => new Promise((r) => { gotPosition = r; }));
    const retry = q<HTMLButtonElement>("button[data-retry]")!;
    // Both clicks land before React re-renders, so only the in-flight guard can stop the second.
    await asyncAct(async () => {
      retry.click();
      retry.click();
    });
    expect(mocks.getPosition).toHaveBeenCalledTimes(2);
    // The refusal is hidden while the new attempt runs.
    expect(q('[role="alert"]')).toBeNull();
    expect(clockBtn().textContent).toBe("Getting your location…");
    await asyncAct(async () => { gotPosition(POINT); });
    expect(mocks.clockIn).toHaveBeenCalledTimes(1);
    expect(successCalls()).toHaveLength(1);
  });

  it("a second failure replaces the first reason; nothing is ever sent", async () => {
    mocks.getPosition.mockRejectedValueOnce(new GeoError("timeout"));
    mocks.getPosition.mockRejectedValueOnce(new GeoError("denied"));
    await renderCard();
    await press(clockBtn());
    expect(alertText()).toContain(geoMessage("timeout"));
    await press(q<HTMLButtonElement>("button[data-retry]")!);
    expect(alertText()).toContain(geoMessage("denied"));
    expect(alertText()).not.toContain("Could not get your location");
    expect(container.querySelectorAll('[role="alert"]')).toHaveLength(1);
    expect(mocks.clockIn).not.toHaveBeenCalled();
    expect(successCalls()).toHaveLength(0);
  });

  it("the main button also retries after a failure, and success clears the refusal", async () => {
    mocks.getPosition.mockRejectedValueOnce(new GeoError("denied"));
    await renderCard();
    await press(clockBtn());
    expect(q('[role="alert"]')).not.toBeNull();
    await press(clockBtn());
    expect(mocks.clockIn).toHaveBeenCalledTimes(1);
    expect(q('[role="alert"]')).toBeNull();
  });

  it("unsupported browser: the refusal offers no Try again", async () => {
    mocks.getPosition.mockRejectedValueOnce(new GeoError("unsupported"));
    await renderCard(me({ open: record() }));
    await press(clockBtn());
    expect(alertText()).toContain(geoMessage("unsupported"));
    expect(q("button[data-retry]")).toBeNull();
    expect(mocks.clockOut).not.toHaveBeenCalled();
  });

  it("a position failure after an API error still sends nothing more", async () => {
    mocks.clockIn.mockRejectedValueOnce({ message: "Already clocked in" });
    await renderCard();
    await press(clockBtn());
    expect(mocks.clockIn).toHaveBeenCalledTimes(1);
    mocks.getPosition.mockRejectedValueOnce(new GeoError("unavailable"));
    await press(clockBtn());
    expect(mocks.clockIn).toHaveBeenCalledTimes(1);
    expect(alertText()).toContain(geoMessage("unavailable"));
  });
});

describe("ClockCard — state changing under the card", () => {
  const confirms = () =>
    mocks.fire.mock.calls.filter(([arg]) => (arg as { showCancelButton?: boolean })?.showCancelButton);

  it("clock-in failed, then a manager entered the clock-in: Try again must not clock out unconfirmed", async () => {
    // The card's own advice on a failed position is "ask your manager to enter your time".
    mocks.getPosition.mockRejectedValueOnce(new GeoError("denied"));
    await renderCard();
    await press(clockBtn());
    expect(alertText()).toContain("Location is blocked");
    // The manager adds an open record; the query refetches and the card flips to Clock out.
    await renderCard(me({ open: record({ clockIn: null, inSource: "manager" }) }));
    expect(clockBtn().textContent).toBe("Clock out");
    const retry = q<HTMLButtonElement>("button[data-retry]");
    if (retry) await press(retry);
    expect(mocks.clockIn).not.toHaveBeenCalled();
    // Either the stale "Try again" is gone, or it asked before clocking out.
    expect(mocks.clockOut.mock.calls.length).toBeLessThanOrEqual(confirms().length);
  });

  it("a chosen location the person no longer has is dropped and the button is disabled again", async () => {
    await renderCard(me({ shift: null, needsLocation: true, locationIds: ["l1", "l2"] }));
    const select = q<HTMLSelectElement>("select#clock-location")!;
    act(() => {
      select.value = "l2";
      select.dispatchEvent(new Event("change", { bubbles: true }));
    });
    expect(clockBtn().disabled).toBe(false);
    await renderCard(me({ shift: null, needsLocation: true, locationIds: ["l1", "l3"] }));
    expect(clockBtn().disabled).toBe(true);
    await press(clockBtn());
    expect(mocks.getPosition).not.toHaveBeenCalled();
    expect(mocks.clockIn).not.toHaveBeenCalled();
  });

  it("the location select is locked while locating, so the sent location is the one shown", async () => {
    let gotPosition!: (p: typeof POINT) => void;
    mocks.getPosition.mockImplementationOnce(() => new Promise((r) => { gotPosition = r; }));
    await renderCard(me({ shift: null, needsLocation: true, locationIds: ["l1", "l2"] }));
    const select = () => q<HTMLSelectElement>("select#clock-location")!;
    act(() => {
      select().value = "l1";
      select().dispatchEvent(new Event("change", { bubbles: true }));
    });
    await press(clockBtn());
    expect(select().disabled).toBe(true);
    await asyncAct(async () => { gotPosition(POINT); });
    expect(mocks.clockIn).toHaveBeenCalledWith({ ...POINT, locationId: "l1" });
    expect(select().disabled).toBe(false);
  });

  it("no shift, no location choice needed and no locations at all: sends the position only", async () => {
    await renderCard(me({ shift: null, needsLocation: false, locationIds: [] }));
    await press(clockBtn());
    expect(mocks.clockIn).toHaveBeenCalledWith(POINT);
  });
});

describe("ClockCard — nulls and request shape", () => {
  it("a matched shift sends the position only, even when the person has several locations", async () => {
    await renderCard(me({ locationIds: ["l1", "l2"] }));
    expect(q("select#clock-location")).toBeNull();
    await press(clockBtn());
    const body = mocks.clockIn.mock.calls[0][0] as Record<string, unknown>;
    expect(Object.keys(body).sort()).toEqual(["accuracyMeters", "latitude", "longitude"]);
    expect(body).toEqual(POINT);
  });

  it("a shift with no job role and an unknown location renders without blanks", async () => {
    await renderCard(me({ shift: { ...SHIFT, jobRoleId: null } }));
    expect(text()).toContain("Today · 09:00–17:00 · Bangkok");
    expect(text()).not.toContain("Bangkok ·");

    await renderCard(me({ shift: { ...SHIFT, locationId: "gone", jobRoleId: null } }));
    expect(text()).toContain("Today · ");
    expect(text()).not.toMatch(/undefined|null|· ·/);
    expect(clockBtn().disabled).toBe(false);
  });

  it("an open record entered by a manager has no saved location and can be clocked out", async () => {
    await renderCard(me({ open: record({ clockIn: null, inSource: "manager" }) }));
    expect(text()).toContain("Clocked in 08:57 · entered by manager");
    expect(text()).not.toContain("location saved");
    await press(clockBtn());
    expect(mocks.clockOut).toHaveBeenCalledWith(POINT);
  });

  it("open: no location select even if the payload says needsLocation", async () => {
    await renderCard(me({ open: record(), needsLocation: true, locationIds: ["l1", "l2"] }));
    expect(q("select#clock-location")).toBeNull();
    expect(clockBtn().textContent).toBe("Clock out");
    expect(clockBtn().disabled).toBe(false);
  });

  it("a rough fix shows its accuracy in km; the open time is in the record's location zone", async () => {
    await renderCard(
      me({
        shift: null,
        open: record({
          locationId: "l2", shiftId: null,
          clockInAt: "2099-06-01T07:57:00.000Z", // 08:57 BST
          clockIn: { ...POINT, accuracyMeters: 1234 },
        }),
      }),
    );
    expect(text()).toContain("Clocked in 08:57 · location saved ±1.2 km");
  });

  it("the Clock in / Clock out and Try again buttons are at least 44px tall", async () => {
    mocks.getPosition.mockRejectedValueOnce(new GeoError("denied"));
    await renderCard();
    await press(clockBtn());
    const minHeight = (el: Element) => Number(/min-h-\[(\d+)px\]/.exec(el.className)?.[1] ?? 0);
    expect(minHeight(clockBtn())).toBeGreaterThanOrEqual(44);
    expect(minHeight(q("button[data-retry]")!)).toBeGreaterThanOrEqual(44);
  });
});

describe("MyAttendance — dates and timezones", () => {
  const row = (p: Partial<AttendanceMineRow> = {}): AttendanceMineRow => ({
    record: record({ clockOutAt: "2099-06-01T10:04:00.000Z", clockOut: POINT, outSource: "self" }),
    shift: SHIFT, flags: [], ...p,
  });
  const render = () =>
    asyncAct(async () => {
      root.render(React.createElement(MyAttendance, { locations: LOCATIONS }));
    });
  const items = () => Array.from(container.querySelectorAll("li")).map((li) => li.textContent ?? "");

  it("the 14-day window is UTC days at the end of a UTC day and across a month start", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2099-06-14T23:59:59.999Z"));
    await render();
    expect(mocks.mineInput).toHaveBeenLastCalledWith({ from: "2099-06-01", to: "2099-06-14" });

    vi.setSystemTime(new Date("2099-03-01T00:00:00.000Z"));
    await render();
    expect(mocks.mineInput).toHaveBeenLastCalledWith({ from: "2099-02-16", to: "2099-03-01" });
  });

  it("a clock-in after local midnight is dated on the location's local day", async () => {
    mocks.mine = {
      ...mocks.mine,
      data: [
        // 01:30 on 2 Jun in Bangkok, still 1 Jun in UTC; out 09:00 local.
        row({ record: record({ id: "n1", clockInAt: "2099-06-01T18:30:00.000Z", clockOutAt: "2099-06-02T02:00:00.000Z" }) }),
        // Same instants at the London location: 19:30 on 1 Jun to 03:00 on 2 Jun (BST).
        row({ record: record({ id: "n2", locationId: "l2", clockInAt: "2099-06-01T18:30:00.000Z", clockOutAt: "2099-06-02T02:00:00.000Z" }) }),
      ],
    };
    await render();
    const [bangkok, london] = items();
    expect(bangkok).toContain("Tue 2 Jun 2099");
    expect(bangkok).toContain("In 01:30 · Out 09:00");
    expect(bangkok).toContain("7h 30m");
    expect(london).toContain("Mon 1 Jun 2099");
    expect(london).toContain("In 19:30 · Out 03:00");
    expect(london).toContain("7h 30m");
  });

  it("an open record shows a dash for out and for clocked time, never NaN", async () => {
    mocks.mine = { ...mocks.mine, data: [row({ record: record(), flags: [] })] };
    await render();
    const [open] = items();
    expect(open).toContain("In 08:57 · Out —");
    expect(open).not.toMatch(/NaN|0h 00m/);
    expect(open.match(/—/g)).toHaveLength(2);
  });

  it("clocked time across a DST change uses elapsed time, not wall-clock difference", async () => {
    // Europe/London 2099-03-29: clocks go forward at 01:00 UTC. 00:30 GMT to 03:30 BST is 2 elapsed hours.
    mocks.mine = {
      ...mocks.mine,
      data: [
        row({
          record: record({ id: "d1", locationId: "l2", clockInAt: "2099-03-29T00:30:00.000Z", clockOutAt: "2099-03-29T02:30:00.000Z" }),
          shift: null,
        }),
      ],
    };
    await render();
    const [dst] = items();
    expect(dst).toContain("Sun 29 Mar 2099");
    expect(dst).toContain("In 00:30 · Out 03:30");
    expect(dst).toContain("2h 00m");
  });

  it("clocked time with seconds is whole minutes, and an unknown location does not break the row", async () => {
    mocks.mine = {
      ...mocks.mine,
      data: [
        // 8h 07m 30s elapsed.
        row({ record: record({ id: "f1", clockInAt: "2099-06-01T01:57:20.000Z", clockOutAt: "2099-06-01T10:04:50.000Z" }) }),
        row({ record: record({ id: "f2", locationId: "gone", shiftId: null }), shift: null, flags: ["unscheduled"] }),
      ],
    };
    await render();
    const [withSeconds, unknown] = items();
    expect(withSeconds).toMatch(/8h 0[78]m/);
    expect(withSeconds).not.toMatch(/\d\.\d/);
    expect(unknown).toMatch(/In \d{2}:\d{2} · Out —/);
    expect(unknown).toContain("Unscheduled");
    expect(unknown).not.toMatch(/Invalid|NaN|undefined/);
  });

  it("renders every flag label once, and repeated rows keep their own flags", async () => {
    mocks.mine = {
      ...mocks.mine,
      data: [
        row({ flags: ["late", "early_finish", "manager_entered", "edited"] }),
        row({ record: record({ id: "a2" }), flags: ["no_clock_out"] }),
      ],
    };
    await render();
    const [first, second] = items();
    for (const label of ["Late", "Early finish", "Entered by manager", "Edited"]) expect(first).toContain(label);
    expect(first).not.toContain("No clock-out");
    expect(second).toContain("No clock-out");
    expect(second).not.toContain("Late");
  });
});
