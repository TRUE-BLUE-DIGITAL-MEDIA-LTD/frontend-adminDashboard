// @vitest-environment jsdom
import React from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Autocomplete, Combobox, Transition } from "./combobox";
import { Dialog } from "./dialog";
import { TextField } from "./textField";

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

const render = (el: React.ReactElement) => act(() => root.render(el));
const input = () => document.querySelector<HTMLInputElement>('input[role="combobox"]')!;
const rows = () => Array.from(document.querySelectorAll<HTMLElement>('[role="option"]'));
const row = (text: string) => rows().find((r) => r.textContent === text)!;
const labelled = (name: string) => document.querySelector<HTMLElement>(`[aria-label="${name}"]`);
const click = (el: Element) => act(() => (el as HTMLElement).click());
const key = (k: string) =>
  act(() => void input().dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true })));
const type = (value: string) =>
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input(), value);
    input().dispatchEvent(new Event("input", { bubbles: true }));
  });

describe("Combobox", () => {
  const items = [{ id: "1", name: "France" }, { id: "2", name: "Germany" }, { id: "3", name: "Greece" }];
  const afterLeave = vi.fn();

  /** Same shape as the postcode and landing page search bars. */
  function Search({ controlled }: { controlled?: boolean }) {
    const [query, setQuery] = React.useState("");
    const [value, setValue] = React.useState<any>(controlled ? items[1] : undefined);
    const found = items.filter((i) => i.name.toLowerCase().includes(query.toLowerCase()));
    return h(
      Combobox,
      {
        value,
        onChange: (v: any) => {
          seen(v);
          if (controlled) setValue(v);
        },
      },
      h(Combobox.Input, { name: "country", displayValue: (v: any) => v.name, onChange: (e) => setQuery(e.target.value) }),
      h(Combobox.Button, null, "v"),
      h(
        Transition,
        { as: React.Fragment, leave: "x", afterLeave: () => { afterLeave(); setQuery(""); } },
        h(
          Combobox.Options,
          null,
          found.map((i) =>
            h(Combobox.Option, {
              key: i.id,
              value: i,
              className: ({ active }) => (active ? "active" : ""),
              children: ({ selected }) => i.name + (selected ? "*" : ""),
            }),
          ),
        ),
      ),
    );
  }
  const active = () => rows().find((r) => r.className === "active")?.textContent;
  beforeEach(() => afterLeave.mockReset());

  it("filters while typing, picks with Enter and resets the query on close", () => {
    render(h(Search));
    expect(input().value).toBe("");
    type("g");
    expect(rows().map((r) => r.textContent)).toEqual(["Germany", "Greece"]);
    expect(active()).toBe("Germany");
    key("ArrowDown");
    expect(input().getAttribute("aria-activedescendant")).toBe(row("Greece").id);
    key("Enter");
    expect(seen).toHaveBeenCalledWith(items[2]);
    expect(afterLeave).toHaveBeenCalledTimes(1);
    expect(input().value).toBe("Greece"); // uncontrolled: remembers the choice
  });

  it("opens from the button on the selected option and picks with a click", () => {
    render(h(Search, { controlled: true }));
    expect(input().value).toBe("Germany");
    click(labelled("Show options")!);
    expect(active()).toBe("Germany*");
    click(row("France"));
    expect(input().value).toBe("France");
    expect(rows()).toHaveLength(0);
  });

  it("Escape and an outside press close it without choosing, and the dialog stays", () => {
    const closeDialog = vi.fn();
    render(h(Dialog, { open: true, onClose: closeDialog }, h(Search, { controlled: true })));
    type("fr");
    key("Escape");
    expect(rows()).toHaveLength(0);
    expect(input().value).toBe("Germany");
    expect(closeDialog).not.toHaveBeenCalled();
    click(labelled("Show options")!);
    act(() => void document.body.dispatchEvent(new MouseEvent("mousedown", { bubbles: true })));
    expect(rows()).toHaveLength(0);
    expect(seen).not.toHaveBeenCalled();
  });
});

describe("Autocomplete", () => {
  const names: Record<string, string> = { en: "English", th: "Thai", de: "German" };
  function Languages() {
    const [value, setValue] = React.useState(["en"]);
    return h(Autocomplete<string>, {
      multiple: true,
      options: Object.keys(names),
      getOptionLabel: (v) => names[v],
      value,
      onChange: (_, next) => {
        seen([...next]);
        if (!next.includes("en")) next.push("en"); // pages do this
        setValue(next);
      },
      renderInput: (params) => h(TextField, { ...params, label: "Supported languages" }),
    });
  }

  it("adds, toggles and removes values as chips of a labelled TextField", () => {
    render(h(Languages));
    expect(document.querySelector("label")!.htmlFor).toBe(input().id);
    click(input());
    expect(rows().map((r) => r.textContent)).toEqual(["English", "Thai", "German"]);
    type("ger");
    key("Enter");
    expect(seen).toHaveBeenLastCalledWith(["en", "de"]);
    expect(input().value).toBe("");
    expect(rows()).toHaveLength(0);
    click(labelled("Remove German")!);
    expect(seen).toHaveBeenLastCalledWith(["en"]);
    click(input());
    click(row("Thai"));
    key("Backspace");
    expect(seen).toHaveBeenLastCalledWith(["en"]);
    click(labelled("Clear")!);
    expect(seen).toHaveBeenLastCalledWith([]);
    expect(labelled("Remove English")).not.toBeNull();
  });
});
