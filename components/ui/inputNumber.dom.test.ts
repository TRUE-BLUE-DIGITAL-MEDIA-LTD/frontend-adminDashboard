// @vitest-environment jsdom
import React, { useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { Label, TextField } from "react-aria-components";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  InputNumber,
  type InputNumberChangeEvent,
  type InputNumberProps,
} from "./inputNumber";

// react 18.3 exports `act`, but @types/react 18.2 does not declare it yet.
const { act } = React as unknown as { act: (cb: () => unknown) => void };

const USD: InputNumberProps = {
  mode: "currency",
  currency: "USD",
  locale: "en-US",
};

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

const input = () => container.querySelector("input")!;

const type = (text: string, caret = text.length) =>
  act(() => {
    input().focus();
    Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      "value",
    )!.set!.call(input(), text);
    input().setSelectionRange(caret, caret);
    input().dispatchEvent(new Event("input", { bubbles: true }));
  });
const press = (key: string) =>
  act(() => {
    input().focus();
    input().dispatchEvent(
      new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }),
    );
  });
const blur = () => act(() => input().blur());

/** Parent that stores the value from onChange or from onValueChange. */
const render = (
  props: InputNumberProps,
  via: "onChange" | "onValueChange" = "onChange",
  store: (value: number | null) => number | null = (value) => value,
) => {
  const values: (number | null)[] = [];
  function Parent() {
    const [value, setValue] = useState(props.value);
    return React.createElement(InputNumber, {
      ...props,
      value,
      [via]: (event: InputNumberChangeEvent) => {
        values.push(event.value);
        setValue(store(event.value));
      },
    });
  }
  act(() => root.render(React.createElement(Parent)));
  return values;
};

describe("InputNumber", () => {
  it("formats currency and reformats only on blur", () => {
    const values = render({ ...USD, value: 1234.5 });
    expect(input().value).toBe("$1,234.50");
    type("5");
    type("50");
    type("5000");
    expect(input().value).toBe("5000");
    expect(values).toEqual([5, 50, 5000]);
    blur();
    expect(input().value).toBe("$5,000.00");
    expect(values).toHaveLength(3);
  });

  it("accepts edits inside formatted text and keeps two decimals", () => {
    const values = render({ ...USD, value: 5 });
    type("$5.200", 4);
    expect(input().value).toBe("$5.20");
    expect(input().selectionStart).toBe(4);
    expect(values).toEqual([5.2]);
  });

  it("rejects letters and leaves the caret in place", () => {
    const values = render({ ...USD, value: 5 });
    type("$5x.00", 3);
    expect(input().value).toBe("$5.00");
    expect(input().selectionStart).toBe(2);
    expect(values).toEqual([]);
  });

  it("emits null when emptied and keeps the field empty if the parent stores 0", () => {
    const values = render({ ...USD, value: 7 }, "onChange", (v) => Number(v));
    type("");
    expect(values).toEqual([null]);
    expect(input().value).toBe("");
    type("3");
    expect(input().value).toBe("3");
    blur();
    expect(input().value).toBe("$3.00");
  });

  it("supports prefix, min and max, and names the event target", () => {
    const names: string[] = [];
    const onChange = vi.fn((e: InputNumberChangeEvent) =>
      names.push((e.originalEvent.target as HTMLInputElement).name),
    );
    act(() =>
      root.render(
        React.createElement(InputNumber, {
          prefix: "% ",
          min: 0,
          max: 100,
          name: "rate",
          value: 7,
          defaultValue: 7,
          onChange,
        }),
      ),
    );
    expect(input().value).toBe("% 7");
    type("% 750");
    expect(onChange.mock.calls[0][0].value).toBe(100);
    expect(input().value).toBe("% 100");
    type("% -7");
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(names).toEqual(["rate"]);
  });

  it("commits through onValueChange on blur and on Enter only", () => {
    const values = render(
      {
        value: 1.5,
        mode: "decimal",
        minFractionDigits: 1,
        maxFractionDigits: 10,
      },
      "onValueChange",
    );
    type("0.0275123456");
    expect(values).toEqual([]);
    expect(input().value).toBe("0.0275123456");
    blur();
    expect(values).toEqual([0.0275123456]);
    type("2");
    press("Enter");
    blur();
    expect(values).toEqual([0.0275123456, 2]);
    expect(input().value).toBe("2.0");
  });

  it("does not emit when nothing was typed", () => {
    // 0.07 * 100 is 7.000000000000001 and shows as 7.
    const values = render({ prefix: "% ", value: 0.07 * 100 }, "onValueChange");
    act(() => input().focus());
    blur();
    expect(values).toEqual([]);
  });

  it("takes whole numbers only when no decimals are configured", () => {
    const values = render({ value: 20 }, "onValueChange");
    type("2.5");
    expect(input().value).toBe("20");
    type("25");
    blur();
    expect(values).toEqual([25]);
  });

  it("steps with the arrow keys without binary noise", () => {
    const values = render({ ...USD, value: 0.1 });
    press("ArrowUp");
    press("ArrowUp");
    press("ArrowDown");
    expect(values).toEqual([1.1, 2.1, 1.1]);
    expect(input().value).toBe("$1.10");
  });

  it("follows the value prop", () => {
    const show = (value: number | null) =>
      act(() => root.render(React.createElement(InputNumber, { value })));
    show(1);
    type("12");
    show(99);
    expect(input().value).toBe("99");
    show(null);
    expect(input().value).toBe("");
  });

  it("is linked to its label by id or by a react-aria TextField", () => {
    act(() =>
      root.render(React.createElement(InputNumber, { id: "editRate" })),
    );
    expect(input().id).toBe("editRate");
    act(() =>
      root.render(
        React.createElement(
          TextField,
          null,
          React.createElement(Label, null, "Top up"),
          React.createElement(InputNumber, { value: 1 }),
        ),
      ),
    );
    expect(input().id).toBe(container.querySelector("label")!.htmlFor);
    expect(input().value).toBe("1");
  });
});
