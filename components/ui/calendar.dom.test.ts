// @vitest-environment jsdom
import React, { useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Calendar, type CalendarProps } from "./calendar";

// react 18.3 exports `act`, but @types/react 18.2 does not declare it yet.
const { act } = React as unknown as { act: (cb: () => unknown) => void };

type AnyProps = CalendarProps<"single"> | CalendarProps<"range">;

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  vi.useFakeTimers({
    toFake: ["Date"],
    now: new Date(2026, 11, 23, 14, 5, 40),
  });
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.useRealTimers();
});

/** Controlled parent. Returns every emitted value. */
const render = (props: AnyProps) => {
  const values: any[] = [];
  function Parent() {
    const [value, setValue] = useState<any>(props.value);
    return React.createElement(Calendar as React.FC<any>, {
      ...props,
      value,
      onChange: (event: { value: unknown }) => {
        values.push(event.value);
        setValue(event.value);
      },
    });
  }
  act(() => root.render(React.createElement(Parent)));
  return values;
};

const input = () =>
  container.querySelector<HTMLInputElement>("input[role=combobox]")!;
const panel = () =>
  document.querySelector<HTMLElement>('[role=dialog][aria-label^="Choose"]');
const button = (label: string) =>
  Array.from(panel()!.querySelectorAll("button")).find(
    (b) => b.getAttribute("aria-label") === label || b.textContent === label,
  )!;
const click = (el: HTMLElement) => act(() => el.click());
const press = (key: string, el = document.activeElement!) =>
  act(() => {
    el.dispatchEvent(
      new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }),
    );
  });
const type = (el: HTMLInputElement, text: string) =>
  act(() => {
    el.focus();
    Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      "value",
    )!.set!.call(el, text);
    el.dispatchEvent(new Event("input", { bubbles: true }));
  });
const focused = () => document.activeElement?.getAttribute("aria-label");

describe("single date", () => {
  it("picks a local midnight, closes and returns focus", () => {
    const values = render({ value: null, dateFormat: "dd/mm/yy" });
    click(input());
    click(button("December 31, 2026"));
    expect(values).toEqual([new Date(2026, 11, 31)]);
    expect(input().value).toBe("31/12/2026");
    expect(panel()).toBeNull();
    expect(input().getAttribute("aria-expanded")).toBe("false");
  });

  it("moves across the year end with the header arrows", () => {
    const values = render({ value: new Date(2026, 11, 31) });
    click(input());
    click(button("Next month"));
    expect(button("January 1, 2027")).toBeTruthy();
    click(button("January 1, 2027"));
    expect(values).toEqual([new Date(2027, 0, 1)]);
  });

  it("chooses a month and year through the title", () => {
    const values = render({ value: new Date(2026, 11, 31) });
    click(input());
    click(button("December 2026, choose month"));
    click(button("2026, choose year"));
    click(button("2024"));
    click(button("February 2024"));
    expect(values).toEqual([]);
    click(button("February 29, 2024"));
    expect(values).toEqual([new Date(2024, 1, 29)]);
  });

  it("works from the keyboard", () => {
    const values = render({ value: new Date(2026, 11, 31) });
    act(() => input().focus());
    expect(panel()).toBeNull();
    press("ArrowDown");
    expect(focused()).toBe("December 31, 2026");
    press("ArrowRight");
    expect(focused()).toBe("January 1, 2027");
    press("PageUp");
    expect(focused()).toBe("December 1, 2026");
    press("End");
    expect(focused()).toBe("December 5, 2026");
    click(document.activeElement as HTMLElement);
    expect(values).toEqual([new Date(2026, 11, 5)]);
    expect(document.activeElement).toBe(input());
  });

  it("cycles Tab inside the panel and closes when tabbing off the field", () => {
    render({ value: new Date(2026, 11, 31) });
    act(() => input().focus());
    press("ArrowDown");
    press("Tab");
    expect(focused()).toBe("Previous month");
    act(() => input().focus());
    press("Tab");
    expect(panel()).toBeNull();
  });

  it("closes on Escape without a change", () => {
    const values = render({ value: null });
    click(input());
    act(() => input().focus());
    press("Escape");
    expect(panel()).toBeNull();
    expect(values).toEqual([]);
  });

  it("has Today and Clear in the button bar", () => {
    const values = render({ value: null, showButtonBar: true });
    click(input());
    click(button("Today"));
    expect(values).toEqual([new Date(2026, 11, 23)]);
    click(input());
    click(button("Clear"));
    expect(values[1]).toBeNull();
    expect(panel()).toBeNull();
    expect(input().value).toBe("");
  });

  it("applies typed text on blur or Enter, never partial text", () => {
    const values = render({ value: new Date(2026, 0, 5) });
    type(input(), "01/0");
    expect(values).toEqual([]);
    act(() => input().blur());
    expect(input().value).toBe("01/05/2026");
    expect(values).toEqual([]);
    type(input(), "02/28/2026");
    press("Enter", input());
    type(input(), "");
    act(() => input().blur());
    expect(values).toEqual([new Date(2026, 1, 28), null]);
  });

  it("does not open or accept typing when disabled", () => {
    render({ value: null, disabled: true, showIcon: true });
    click(input());
    click(container.querySelector<HTMLElement>('[aria-label="Choose date"]')!);
    expect(panel()).toBeNull();
    expect(input().disabled).toBe(true);
  });

  it("passes name, required, readOnlyInput and placeholder to the input", () => {
    render({
      name: "startDate",
      required: true,
      readOnlyInput: true,
      placeholder: "No date",
    });
    expect(input()).toMatchObject({
      name: "startDate",
      required: true,
      readOnly: true,
      placeholder: "No date",
    });
  });
});

describe("range", () => {
  it("emits [start, null] first, then the ordered range, and stays open", () => {
    const values = render({ selectionMode: "range", value: null });
    click(input());
    click(button("December 20, 2026"));
    expect(values[0]).toEqual([new Date(2026, 11, 20), null]);
    expect(input().value).toBe("12/20/2026");
    click(button("December 10, 2026"));
    expect(values[1]).toEqual([new Date(2026, 11, 10), new Date(2026, 11, 20)]);
    expect(input().value).toBe("12/10/2026 - 12/20/2026");
    expect(panel()!.querySelectorAll('[aria-selected="true"]')).toHaveLength(
      11,
    );
    click(button("December 25, 2026"));
    expect(values[2]).toEqual([new Date(2026, 11, 25), null]);
  });

  it("closes after a full range with hideOnRangeSelection", () => {
    render({
      selectionMode: "range",
      value: [new Date(2026, 11, 1), null],
      hideOnRangeSelection: true,
    });
    click(input());
    click(button("December 2, 2026"));
    expect(panel()).toBeNull();
  });
});

describe("month view", () => {
  it("emits the first day of the month", () => {
    const values = render({
      value: new Date(2026, 11, 15),
      view: "month",
      dateFormat: "mm/yy",
    });
    expect(input().value).toBe("12/2026");
    click(input());
    click(button("Next year"));
    click(button("February 2027"));
    expect(values).toEqual([new Date(2027, 1, 1)]);
    expect(panel()).toBeNull();
  });
});

describe("time", () => {
  const field = (label: string) =>
    panel()!.querySelector<HTMLInputElement>(`input[aria-label="${label}"]`)!;

  it("keeps the time when the day changes and stays open", () => {
    const values = render({
      value: new Date(2026, 11, 1, 23, 59, 59),
      showTime: true,
      hourFormat: "24",
    });
    expect(input().value).toBe("12/01/2026 23:59");
    click(input());
    click(button("December 31, 2026"));
    expect(values).toEqual([new Date(2026, 11, 31, 23, 59)]);
    click(button("Next minute"));
    expect(values[1]).toEqual(new Date(2026, 11, 31, 23, 0));
  });

  it("uses the current time for a first day", () => {
    const values = render({ value: null, showTime: true });
    click(input());
    click(button("December 2, 2026"));
    expect(values).toEqual([new Date(2026, 11, 2, 14, 5)]);
  });

  it("picks only a time, by typing or stepping", () => {
    const values = render({ value: null, timeOnly: true });
    click(input());
    expect(panel()!.querySelector("table")).toBeNull();
    type(field("Hour"), "9");
    type(field("Hour"), "99");
    act(() => field("Hour").blur());
    expect(field("Hour").value).toBe("09");
    type(field("Minute"), "30");
    click(button("Previous minute"));
    expect(
      values.map((v) => [v.getHours(), v.getMinutes(), v.getSeconds()]),
    ).toEqual([
      [9, 5, 0],
      [9, 30, 0],
      [9, 29, 0],
    ]);
    expect(input().value).toBe("09:29");
  });
});

it("renders on the server", () => {
  const html = renderToString(
    React.createElement(Calendar, { value: new Date(2026, 0, 5) }),
  );
  expect(html).toContain("01/05/2026");
});
