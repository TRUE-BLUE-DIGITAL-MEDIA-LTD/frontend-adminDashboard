// @vitest-environment jsdom
import React from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Dialog } from "./dialog";
import { Dropdown, type DropdownProps } from "./dropdown";
import { MultiSelect, type MultiSelectProps } from "./multiSelect";

const { act } = React as unknown as { act: (cb: () => unknown) => void };
const h = React.createElement;

let host: HTMLDivElement;
let root: Root;
const seen = vi.fn();

beforeEach(() => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  seen.mockReset();
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

const trigger = () => document.querySelector<HTMLElement>('button[role="combobox"]')!;
const rows = () => Array.from(document.querySelectorAll<HTMLElement>('[role="option"]'));
const row = (text: string) => rows().find((r) => r.textContent === text)!;
const panel = () => document.querySelector("[data-ui-popover]");
const filterBox = () => document.querySelector<HTMLInputElement>('[role="searchbox"]')!;
const labelled = (name: string) => document.querySelector<HTMLElement>(`[aria-label="${name}"]`);
const click = (el: Element) => act(() => (el as HTMLElement).click());
const key = (k: string, init: KeyboardEventInit = {}) =>
  act(() => void document.activeElement!.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true, ...init })));
const type = (el: HTMLInputElement, value: string) =>
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(el, value);
    el.dispatchEvent(new Event("input", { bubbles: true }));
  });

/** Controlled wrapper, like the pages use it. */
function mount(Comp: React.ComponentType<any>, props: any, inDialog?: () => void) {
  function Page() {
    const [value, setValue] = React.useState(props.value);
    const field = h(Comp, {
      ...props,
      value,
      onChange: (e: { value: any }) => {
        seen(e.value);
        setValue(e.value);
      },
    });
    return inDialog ? h(Dialog, { open: true, onClose: inDialog }, field) : field;
  }
  act(() => root.render(h(Page)));
}
const dropdown = (props: DropdownProps, inDialog?: () => void) => mount(Dropdown, props, inDialog);
const multi = (props: MultiSelectProps) => mount(MultiSelect, props);

describe("Dropdown", () => {
  it("emits the value of label/value pairs, plain strings and whole objects", () => {
    dropdown({ options: [{ label: "Pass", value: "p" }, "raw", { title: "No value" }, { label: "All", value: "" }], optionLabel: undefined });
    click(trigger());
    click(rows()[0]);
    expect(trigger().textContent).toBe("Pass");
    for (const i of [1, 2, 3]) {
      click(trigger());
      click(rows()[i]);
    }
    expect(seen.mock.calls.map((c) => c[0])).toEqual(["p", "raw", { title: "No value" }, { label: "All", value: "" }]);
  });

  it("reads optionValue and nested filterBy fields", () => {
    const options = [
      { id: "a", server: "one", serialNo: 7, data: { outboundIP: "1.2.3.4" } },
      { id: "b", server: "two", serialNo: 42 },
    ];
    dropdown({ options, optionValue: "id", optionLabel: "server", filter: true, filterBy: "server,data.outboundIP,serialNo" });
    click(trigger());
    expect(document.activeElement).toBe(filterBox());
    type(filterBox(), "2.3");
    expect(rows().map((r) => r.textContent)).toEqual(["one"]);
    type(filterBox(), "42");
    expect(rows().map((r) => r.textContent)).toEqual(["two"]);
    type(filterBox(), "zzz");
    expect(panel()!.textContent).toContain("No results found");
    type(filterBox(), "TWO");
    key("Enter");
    expect(seen).toHaveBeenCalledWith("b");
    expect(document.activeElement).toBe(trigger());
    click(trigger());
    expect(rows()).toHaveLength(2); // the filter does not stick
  });

  it("matches an object value by deep equality, or by dataKey when given", () => {
    const options = [{ name: "gb", stock: 1 }, { name: "fr", stock: 2 }];
    dropdown({ options, optionLabel: "name", value: { name: "fr", stock: 2 } });
    expect(trigger().textContent).toBe("fr");
    act(() => root.render(null));
    dropdown({ options, optionLabel: "name", value: { name: "fr", stock: 99 }, placeholder: "Pick" });
    expect(trigger().textContent).toBe("Pick");
    act(() => root.render(null));
    dropdown({ options, optionLabel: "name", dataKey: "name", value: { name: "fr", stock: 99 } });
    expect(trigger().textContent).toBe("fr");
  });

  it("does not emit when the selected option is picked again", () => {
    dropdown({ options: ["a", "b"], value: "a" });
    click(trigger());
    expect(row("a").getAttribute("aria-selected")).toBe("true");
    click(row("a"));
    expect(seen).not.toHaveBeenCalled();
    expect(panel()).toBeNull();
  });

  it("clears to undefined without opening", () => {
    dropdown({ options: ["a"], value: "a", showClear: true });
    click(labelled("Clear")!);
    expect(seen.mock.calls).toEqual([[undefined]]);
    expect(panel()).toBeNull();
    expect(labelled("Clear")).toBeNull();
  });

  it("renders templates, passing null and the props to valueTemplate", () => {
    dropdown({
      options: [{ n: "x" }],
      optionLabel: "n",
      placeholder: "Country",
      valueTemplate: (o, p) => (o ? `<${o.n}>` : p.placeholder),
      itemTemplate: (o) => h("b", null, o.n),
      panelFooterTemplate: () => "footer",
    });
    expect(trigger().textContent).toBe("Country");
    click(trigger());
    expect(panel()!.textContent).toContain("footer");
    expect(rows()[0].querySelector("b")!.textContent).toBe("x");
    click(rows()[0]);
    expect(trigger().textContent).toBe("<x>");
  });

  it("cannot open while disabled or loading", () => {
    for (const props of [{ disabled: true }, { loading: true }]) {
      dropdown({ options: ["a"], ...props });
      click(trigger());
      expect(panel()).toBeNull();
      act(() => root.render(null));
    }
  });

  it("shows emptyMessage", () => {
    dropdown({ options: [], emptyMessage: "No providers available" });
    click(trigger());
    expect(panel()!.textContent).toBe("No providers available");
  });

  it("works from the keyboard: arrows, type-ahead, skipping disabled options", () => {
    dropdown({ options: ["apple", { label: "banana", value: 1, disabled: true }, "cherry"] });
    act(() => trigger().focus());
    key("ArrowDown");
    key("ArrowDown");
    const active = document.getElementById(trigger().getAttribute("aria-activedescendant")!)!;
    expect(active.textContent).toBe("cherry");
    key("a");
    key("Enter");
    expect(seen.mock.calls).toEqual([["apple"]]);
  });

  it("Escape closes only the menu inside a dialog", () => {
    const closeDialog = vi.fn();
    dropdown({ options: ["a"], filter: true }, closeDialog);
    click(trigger());
    key("Escape");
    expect(panel()).toBeNull();
    expect(closeDialog).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(trigger());
    key("Escape");
    expect(closeDialog).toHaveBeenCalledTimes(1);
  });

  it("renders a slice of a large list, around the selected option", () => {
    const options = Array.from({ length: 5000 }, (_, i) => `item ${i}`);
    dropdown({ options, value: "item 3000" });
    click(trigger());
    expect(rows().length).toBeLessThan(200);
    expect(row("item 3000").getAttribute("aria-selected")).toBe("true");
    key("End");
    expect(row("item 4999")).toBeTruthy();
    key("Home");
    expect(row("item 0")).toBeTruthy();
    for (let i = 0; i < 70; i++) key("ArrowDown");
    key("Enter");
    expect(seen).toHaveBeenLastCalledWith("item 70");
  });
});

describe("MultiSelect", () => {
  const options = [{ name: "Ann" }, { name: "Bob" }, { name: "Cid" }];

  it("toggles rows, keeps the pick order and stays open", () => {
    multi({ options, optionLabel: "name", placeholder: "Users" });
    expect(trigger().textContent).toBe("Users");
    click(trigger());
    click(row("Cid"));
    click(row("Ann"));
    expect(seen).toHaveBeenLastCalledWith([options[2], options[0]]);
    expect(trigger().textContent).toBe("Cid, Ann");
    click(row("Cid"));
    expect(seen).toHaveBeenLastCalledWith([options[0]]);
    expect(panel()).not.toBeNull();
  });

  it("selects and unselects all visible options", () => {
    multi({ options, optionLabel: "name", filter: true });
    click(trigger());
    type(filterBox(), "b");
    click(labelled("Select all")!);
    expect(seen).toHaveBeenLastCalledWith([options[1]]);
    expect(labelled("Select all")!.getAttribute("aria-checked")).toBe("true");
    click(labelled("Select all")!);
    expect(seen).toHaveBeenLastCalledWith([]);
  });

  it("summarises above maxSelectedLabels", () => {
    multi({ options, optionLabel: "name", value: options, maxSelectedLabels: 2 });
    expect(trigger().textContent).toBe("3 items selected");
  });

  it("shows removable chips for label/value pairs, and clears to []", () => {
    multi({
      options: [{ label: "Euro", value: "EUR" }, { label: "Baht", value: "THB" }],
      optionLabel: "label",
      value: ["EUR", "THB"],
      display: "chip",
      showClear: true,
    });
    click(labelled("Remove Euro")!);
    expect(seen).toHaveBeenLastCalledWith(["THB"]);
    expect(panel()).toBeNull();
    click(labelled("Clear")!);
    expect(seen).toHaveBeenLastCalledWith([]);
  });

  it("matches equal objects and never walks into React elements", () => {
    const icon = () => h("i");
    multi({
      options: [{ icon: icon(), title: "user" }, { icon: icon(), title: "sms" }],
      optionLabel: "title",
      value: [{ icon: icon(), title: "sms" }],
    });
    expect(trigger().textContent).toBe("sms");
    click(trigger());
    expect(row("sms").getAttribute("aria-selected")).toBe("true");
    expect(row("user").getAttribute("aria-selected")).toBe("false");
  });
});

// A browser re-renders between the two clicks, so a forwarded click closes the menu again.
describe("inside a <label>", () => {
  it.each([
    ["Dropdown", Dropdown, "a"],
    ["MultiSelect", MultiSelect, ["a"]],
  ])("%s: a click on the arrow is not forwarded to a button", (_name, Comp, value) => {
    const Field = (props: any) => h("label", null, "Service", h(Comp as React.ComponentType<any>, props));
    mount(Field, { options: ["a", "b"], value });
    const forwarded = vi.fn();
    trigger().addEventListener("click", forwarded);
    click(trigger().parentElement!.querySelector(":scope > span[aria-hidden]")!);
    expect(forwarded).not.toHaveBeenCalled();
    expect(rows()).toHaveLength(2);
    expect(document.activeElement).toBe(trigger());
  });
});
