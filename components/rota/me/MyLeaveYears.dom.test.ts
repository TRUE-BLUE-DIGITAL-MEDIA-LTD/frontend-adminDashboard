// @vitest-environment jsdom
import React from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { RotaLeave } from "../../../models";

// react 18.3 exports `act`, but @types/react 18.2 does not declare it yet.
const { act } = React as unknown as { act: (cb: () => unknown) => void };

import MyLeaveList from "./MyLeaveList";
import YearSwitch from "./YearSwitch";

let container: HTMLDivElement;
let root: Root;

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

const leave = {
  id: "l1", staffId: "me", type: "holiday", status: "requested",
  startDate: "2027-01-04", startHalf: "am", endDate: "2027-01-08", endHalf: "pm",
  days: [], totalDays: 4,
} as unknown as RotaLeave;

describe("MyLeaveList empty state", () => {
  it("names the year instead of saying 'this year'", () => {
    act(() =>
      root.render(
        React.createElement(MyLeaveList, {
          records: [], todayIso: "2026-12-11", year: 2027, onCancel: () => {}, cancellingId: null,
        }),
      ),
    );
    expect(container.textContent).toContain("No leave in 2027.");
    expect(container.textContent).not.toContain("this year");
  });
});

describe("YearSwitch", () => {
  const render = (onChange = vi.fn(), counts: Record<number, number> = {}) => {
    act(() => root.render(React.createElement(YearSwitch, { years: [2026, 2027], value: 2026, counts, onChange })));
    return onChange;
  };
  it("marks the shown year and switches on click", () => {
    const onChange = render();
    const btns = container.querySelectorAll("button");
    expect(btns).toHaveLength(2);
    expect(btns[0].getAttribute("aria-pressed")).toBe("true");
    expect(btns[1].getAttribute("aria-pressed")).toBe("false");
    act(() => (btns[1] as HTMLButtonElement).click());
    expect(onChange).toHaveBeenCalledWith(2027);
  });
  it("shows how many records the other year holds", () => {
    render(vi.fn(), { 2027: 1 });
    expect(container.querySelectorAll("button")[1].textContent).toContain("2027");
    expect(container.querySelectorAll("button")[1].textContent).toContain("1");
    expect(container.querySelectorAll("button")[0].textContent).toBe("2026");
  });
});

describe("leave record rendering", () => {
  it("lists next-year leave when year matches", () => {
    act(() =>
      root.render(
        React.createElement(MyLeaveList, {
          records: [leave], todayIso: "2026-12-11", year: 2027, onCancel: () => {}, cancellingId: null,
        }),
      ),
    );
    expect(container.querySelector("[data-cancel='l1']")).not.toBeNull();
  });
});
