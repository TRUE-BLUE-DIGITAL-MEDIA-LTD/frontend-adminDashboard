// @vitest-environment jsdom
import React from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { AttendanceDay, AttendanceView } from "../../../models";
import AttendanceDayTable from "./AttendanceDayTable";

const { act } = React as unknown as { act: (cb: () => unknown) => void };

const record = (over: Partial<AttendanceView>): AttendanceView => ({
  id: "a1", staffId: "s1", locationId: "l1", shiftId: null,
  clockInAt: "2099-06-02T02:00:00.000Z", clockIn: { latitude: 13.7, longitude: 100.5, accuracyMeters: 12 },
  clockOutAt: "2099-06-02T10:00:00.000Z", clockOut: { latitude: 13.8, longitude: 100.6, accuracyMeters: 20 },
  inSource: "self", outSource: "self", note: null, editedAt: null, editedById: null,
  ...over,
});
const dayOf = (r: AttendanceView): AttendanceDay => ({
  date: "2099-06-02", locationId: "l1",
  rows: [{ staffId: "s1", name: "Dana", image: "", shift: null, records: [r], flags: ["unscheduled"], clockedMinutes: 480 }],
});

let container: HTMLDivElement;
let root: Root;
const render = (r: AttendanceView) =>
  act(() =>
    root.render(React.createElement(AttendanceDayTable, { day: dayOf(r), timezone: "Asia/Bangkok", isLoading: false, onSelect: () => undefined })),
  );
const offSite = () => Array.from(container.querySelectorAll('[data-flag="off_site"]')).map((e) => e.textContent);

beforeEach(() => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

describe("AttendanceDayTable off-site", () => {
  it("marks only the end that is off-site, with its distance", () => {
    render(record({ inOffSite: false, inDistanceMeters: 120, outOffSite: true, outDistanceMeters: 850 }));
    expect(offSite()).toEqual(["Off-site · 850 m"]);
    const cell = container.querySelector('[data-col="location"]')!;
    expect(cell.textContent).toBe("in ±12 m·out ±20 mOff-site · 850 m");
  });

  it("marks both ends, in kilometres when far", () => {
    render(record({ inOffSite: true, inDistanceMeters: 2340, outOffSite: true, outDistanceMeters: 9000 }));
    expect(offSite()).toEqual(["Off-site · 2.3 km", "Off-site · 9.0 km"]);
  });

  it("shows nothing when the location has no pin (fields absent or false)", () => {
    render(record({}));
    expect(offSite()).toEqual([]);
    render(record({ inOffSite: false, outOffSite: false, inDistanceMeters: null, outDistanceMeters: null }));
    expect(offSite()).toEqual([]);
  });
});
