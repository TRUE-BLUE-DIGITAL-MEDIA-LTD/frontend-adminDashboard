// @vitest-environment jsdom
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
const LOCATIONS = [loc("l1", "Bangkok"), loc("l2", "Phuket")];
const ROLES = [{ id: "j1", name: "Support", colour: "#123456" } as RotaJobRole];
// 09:00–17:00 in Asia/Bangkok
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

describe("ClockCard", () => {
  it("renders Clock in with the shift line in the location's timezone", async () => {
    await renderCard();
    expect(text()).toContain("Today · 09:00–17:00 · Bangkok · Support");
    expect(clockBtn().textContent).toBe("Clock in");
    expect(clockBtn().disabled).toBe(false);
  });

  it.each([
    ["Windows", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36"],
    ["Mac or iPad", "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Safari/605.1.15"],
    ["Android tablet", "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36"],
  ])("offers no clocking on %s, only the status and why", async (_name, ua) => {
    useDevice(ua);
    for (const data of [
      me(),
      me({ open: record() }),
      me({ breakSince: "2099-06-01T05:00:00.000Z" }),
      me({ shift: null, needsLocation: true, locationIds: ["l1", "l2"] }),
    ]) {
      await renderCard(data);
      expect(q("[data-phone-only]")?.textContent).toContain("only works on a phone");
      expect(q("button")).toBeNull();
      expect(q("select")).toBeNull();
    }
    expect(text()).toContain("No shift scheduled");
  });

  it("says when no shift is scheduled", async () => {
    await renderCard(me({ shift: null }));
    expect(text()).toContain("No shift scheduled");
  });

  it("shows the locating label, then clocks in with the position", async () => {
    let gotPosition!: (p: typeof POINT) => void;
    mocks.getPosition.mockImplementationOnce(() => new Promise((r) => { gotPosition = r; }));
    await renderCard();
    await press(clockBtn());
    expect(clockBtn().textContent).toBe("Getting your location…");
    expect(clockBtn().disabled).toBe(true);
    expect(mocks.clockIn).not.toHaveBeenCalled();
    // A second tap while locating must not start a second clock-in.
    await press(clockBtn());
    expect(mocks.getPosition).toHaveBeenCalledTimes(1);
    await asyncAct(async () => { gotPosition(POINT); });
    expect(mocks.clockIn).toHaveBeenCalledTimes(1);
    expect(mocks.clockIn).toHaveBeenCalledWith(POINT);
    expect(mocks.fire).toHaveBeenCalledWith(expect.objectContaining({ title: "Clocked in", icon: "success" }));
    expect(clockBtn().disabled).toBe(false);
  });

  it("location denied: sends nothing and says why, with Try again", async () => {
    mocks.getPosition.mockRejectedValueOnce(new GeoError("denied"));
    await renderCard();
    await press(clockBtn());
    expect(mocks.clockIn).not.toHaveBeenCalled();
    expect(alertText()).toContain(geoMessage("denied"));
    expect(alertText()).toContain("Location is blocked");
    const retry = q<HTMLButtonElement>("button[data-retry]")!;
    expect(retry.textContent).toBe("Try again");
    await press(retry);
    expect(mocks.getPosition).toHaveBeenCalledTimes(2);
    expect(mocks.clockIn).toHaveBeenCalledWith(POINT);
    expect(q('[role="alert"]')).toBeNull();
  });

  it("location timed out: sends nothing and shows the timeout message", async () => {
    mocks.getPosition.mockRejectedValueOnce(new GeoError("timeout"));
    await renderCard();
    await press(clockBtn());
    expect(mocks.clockIn).not.toHaveBeenCalled();
    expect(alertText()).toContain("Could not get your location");
    expect(alertText()).toContain("ask your manager to enter your time");
  });

  it("browser without geolocation: sends nothing", async () => {
    mocks.getPosition.mockRejectedValueOnce(new GeoError("unsupported"));
    await renderCard();
    await press(clockBtn());
    expect(mocks.clockIn).not.toHaveBeenCalled();
    expect(alertText()).toContain(geoMessage("unsupported"));
  });

  it("an API error is shown and is not treated as a location problem", async () => {
    mocks.clockIn.mockRejectedValueOnce({ message: "Already clocked in" });
    await renderCard();
    await press(clockBtn());
    expect(mocks.fire).toHaveBeenCalledWith(expect.objectContaining({ icon: "error" }));
    expect(q('[role="alert"]')).toBeNull();
    expect(mocks.me.refetch).toHaveBeenCalled();
    expect(clockBtn().disabled).toBe(false);
  });

  it("open: shows the clock-in time, the saved accuracy and Clock out", async () => {
    await renderCard(me({ open: record() }));
    expect(text()).toContain("Clocked in 08:57 · location saved ±12 m");
    expect(clockBtn().textContent).toBe("Clock out");
  });

  it("clock out: confirms first, then locates and sends the position only", async () => {
    await renderCard(me({ open: record() }));
    await press(clockBtn());
    expect(mocks.fire).toHaveBeenCalledWith(expect.objectContaining({ showCancelButton: true }));
    expect(mocks.clockOut).toHaveBeenCalledWith(POINT);
    expect(mocks.clockIn).not.toHaveBeenCalled();
    expect(mocks.fire).toHaveBeenCalledWith(expect.objectContaining({ title: "Clocked out", icon: "success" }));
  });

  it("clock out cancelled at the confirm: no position asked, nothing sent", async () => {
    mocks.fire.mockResolvedValueOnce({ isConfirmed: false });
    await renderCard(me({ open: record() }));
    await press(clockBtn());
    expect(mocks.getPosition).not.toHaveBeenCalled();
    expect(mocks.clockOut).not.toHaveBeenCalled();
    expect(clockBtn().disabled).toBe(false);
  });

  it("clock out with location denied sends nothing", async () => {
    mocks.getPosition.mockRejectedValueOnce(new GeoError("denied"));
    await renderCard(me({ open: record() }));
    await press(clockBtn());
    expect(mocks.clockOut).not.toHaveBeenCalled();
    expect(alertText()).toContain("Location is blocked");
  });

  it("needsLocation: disabled until a location is chosen, then sends locationId", async () => {
    await renderCard(me({ shift: null, needsLocation: true, locationIds: ["l1", "l2"] }));
    const select = q<HTMLSelectElement>("select#clock-location")!;
    expect(q('label[for="clock-location"]')).not.toBeNull();
    expect(Array.from(select.options).map((o) => o.textContent)).toEqual(["Choose a location", "Bangkok", "Phuket"]);
    expect(clockBtn().disabled).toBe(true);
    await press(clockBtn());
    expect(mocks.getPosition).not.toHaveBeenCalled();
    act(() => {
      select.value = "l2";
      select.dispatchEvent(new Event("change", { bubbles: true }));
    });
    expect(clockBtn().disabled).toBe(false);
    await press(clockBtn());
    expect(mocks.clockIn).toHaveBeenCalledWith({ ...POINT, locationId: "l2" });
  });

  it("unscheduled with one location fills the location in silently", async () => {
    await renderCard(me({ shift: null, needsLocation: false, locationIds: ["l1"] }));
    expect(q("select#clock-location")).toBeNull();
    await press(clockBtn());
    expect(mocks.clockIn).toHaveBeenCalledWith({ ...POINT, locationId: "l1" });
  });

  it("shows loading, and an error with retry", async () => {
    mocks.me = { data: undefined, isLoading: true, error: null, refetch: vi.fn() };
    await asyncAct(async () => {
      root.render(React.createElement(ClockCard, { locations: LOCATIONS, jobRoles: ROLES }));
    });
    expect(text()).toContain("Loading…");
    expect(q("button[data-clock]")).toBeNull();

    const refetch = vi.fn();
    mocks.me = { data: undefined, isLoading: false, error: new Error("x"), refetch };
    await asyncAct(async () => {
      root.render(React.createElement(ClockCard, { locations: LOCATIONS, jobRoles: ROLES }));
    });
    expect(alertText()).toContain("Could not load your attendance");
    await press(q<HTMLButtonElement>('[role="alert"] button')!);
    expect(refetch).toHaveBeenCalled();
  });
});

describe("ClockCard breaks", () => {
  const breakBtn = () => q<HTMLButtonElement>("button[data-break]");
  const finishBtn = () => q<HTMLButtonElement>("button[data-finish]");
  const PLANNED = { ...SHIFT, breakMinutes: 30 };
  const onBreak = () => me({ shift: PLANNED, breakSince: "2099-06-01T05:30:00.000Z" });

  it("Start break appears only once clocked in to a shift", async () => {
    await renderCard();
    expect(breakBtn()).toBeNull();
    await renderCard(me({ open: record({ shiftId: null }), shift: null }));
    expect(breakBtn()).toBeNull();
    await renderCard(me({ open: record() }));
    expect(breakBtn()!.textContent).toBe("Start break");
  });

  it("Start break sends the position without a prompt", async () => {
    await renderCard(me({ open: record() }));
    await press(breakBtn()!);
    expect(mocks.startBreak).toHaveBeenCalledWith(POINT);
    expect(mocks.clockOut).not.toHaveBeenCalled();
    expect(mocks.fire).toHaveBeenCalledTimes(1);
    expect(mocks.fire).toHaveBeenCalledWith(expect.objectContaining({ title: "Break started" }));
  });

  it("Clock out mid-shift offers a break, and taking it starts one", async () => {
    mocks.fire.mockResolvedValueOnce({ isConfirmed: true });
    await renderCard(me({ open: record() }));
    await press(clockBtn());
    expect(mocks.fire).toHaveBeenCalledWith(
      expect.objectContaining({ title: "Taking a break?", text: "Your shift ends at 17:00.", denyButtonText: "Finish shift" }),
    );
    expect(mocks.startBreak).toHaveBeenCalledWith(POINT);
    expect(mocks.clockOut).not.toHaveBeenCalled();
  });

  it("Clock out from 5 minutes before the end does not mention a break", async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: new Date("2099-06-01T09:55:00.000Z") });
    await renderCard(me({ open: record() }));
    await press(clockBtn());
    expect(mocks.fire).toHaveBeenCalledWith(expect.objectContaining({ title: "Clock out now?" }));
    expect(mocks.clockOut).toHaveBeenCalledWith(POINT);
  });

  it("a failed Start break is retried as a break", async () => {
    mocks.getPosition.mockRejectedValueOnce(new GeoError("timeout"));
    await renderCard(me({ open: record() }));
    await press(breakBtn()!);
    expect(mocks.startBreak).not.toHaveBeenCalled();
    await press(q<HTMLButtonElement>("button[data-retry]")!);
    expect(mocks.startBreak).toHaveBeenCalledWith(POINT);
    expect(mocks.clockOut).not.toHaveBeenCalled();
  });

  it("on a break: says since when and what is planned; End break clocks in", async () => {
    await renderCard(onBreak());
    expect(text()).toContain("On break since 12:30 · 30m planned");
    expect(breakBtn()).toBeNull();
    expect(clockBtn().textContent).toBe("End break");
    await press(clockBtn());
    expect(mocks.clockIn).toHaveBeenCalledWith(POINT);
    expect(mocks.fire).toHaveBeenCalledWith(expect.objectContaining({ title: "Break ended" }));
  });

  it("Finish shift from a break confirms the finish time and asks no position", async () => {
    await renderCard(onBreak());
    await press(finishBtn()!);
    expect(mocks.fire).toHaveBeenCalledWith(
      expect.objectContaining({ text: "Your finish time will be 12:30, when your break started." }),
    );
    expect(mocks.finishShift).toHaveBeenCalledTimes(1);
    expect(mocks.getPosition).not.toHaveBeenCalled();

    mocks.finishShift.mockClear();
    mocks.fire.mockResolvedValueOnce({ isConfirmed: false });
    await press(finishBtn()!);
    expect(mocks.finishShift).not.toHaveBeenCalled();
  });
});

describe("MyAttendance", () => {
  const row = (p: Partial<AttendanceMineRow> = {}): AttendanceMineRow => ({
    record: record({ clockOutAt: "2099-06-01T10:04:00.000Z", clockOut: POINT, outSource: "self" }),
    shift: SHIFT, flags: [], ...p,
  });
  const render = () =>
    asyncAct(async () => {
      root.render(React.createElement(MyAttendance, { locations: LOCATIONS }));
    });

  it("asks for the last 14 UTC days", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2099-06-14T12:00:00Z"));
    await render();
    expect(mocks.mineInput).toHaveBeenCalledWith({ from: "2099-06-01", to: "2099-06-14" });
  });

  it("lists date, in, out, clocked time and flags", async () => {
    mocks.mine = {
      ...mocks.mine,
      data: [
        row({ flags: ["late", "edited"] }),
        row({ record: record({ id: "a2", shiftId: null }), shift: null, flags: ["unscheduled", "no_clock_out"] }),
      ],
    };
    await render();
    const items = Array.from(container.querySelectorAll("li")).map((li) => li.textContent ?? "");
    expect(items).toHaveLength(2);
    expect(items[0]).toContain("Mon 1 Jun 2099");
    expect(items[0]).toContain("08:57");
    expect(items[0]).toContain("17:04");
    expect(items[0]).toContain("8h 07m");
    expect(items[0]).toContain("Late");
    expect(items[0]).toContain("Edited");
    expect(items[1]).toContain("No clock-out");
    expect(items[1]).toContain("Unscheduled");
    expect(items[1]).toContain("—");
  });

  it("shows the break taken after a record", async () => {
    mocks.mine = { ...mocks.mine, data: [row({ breakAfterMinutes: 35 }), row({ record: record({ id: "a2" }), breakAfterMinutes: null })] };
    await render();
    const items = Array.from(container.querySelectorAll("li")).map((li) => li.textContent ?? "");
    expect(items[0]).toContain("then 35m break");
    expect(items[1]).not.toContain("break");
  });

  it("shows loading, empty and error-with-retry states", async () => {
    mocks.mine = { ...mocks.mine, data: undefined, isLoading: true };
    await render();
    expect(text()).toContain("Loading…");

    mocks.mine = { ...mocks.mine, data: [], isLoading: false };
    await render();
    expect(text()).toContain("No attendance yet");

    const refetch = vi.fn();
    mocks.mine = { data: undefined, isLoading: false, error: new Error("x"), refetch };
    await render();
    expect(alertText()).toContain("Could not load your attendance");
    await press(q<HTMLButtonElement>('[role="alert"] button')!);
    expect(refetch).toHaveBeenCalled();
  });
});
