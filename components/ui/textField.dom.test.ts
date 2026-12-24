// @vitest-environment jsdom
import React from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { InputLabel, MenuItem, OutlinedInput, Select, TextField } from "./textField";
import { InputText, InputTextarea } from "./inputText";

const { act } = React as unknown as { act: (cb: () => unknown) => void };
const h = React.createElement;

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

const render = (el: React.ReactElement) => act(() => root.render(el));
const q = <T extends Element = HTMLElement>(s: string) => host.querySelector(s) as T;

function change(el: HTMLInputElement | HTMLSelectElement, value: string) {
  const proto = Object.getPrototypeOf(el);
  Object.getOwnPropertyDescriptor(proto, "value")!.set!.call(el, value);
  act(() => {
    el.dispatchEvent(new Event(el.tagName === "SELECT" ? "change" : "input", { bubbles: true }));
  });
}

describe("TextField", () => {
  it("labels the input, puts id and name on it and reports changes", () => {
    const seen: string[] = [];
    render(
      h(TextField, {
        id: "email",
        name: "email",
        label: "Email",
        required: true,
        onChange: (e) => seen.push(`${e.target.name}=${e.target.value}`),
      }),
    );
    const input = q<HTMLInputElement>("#email");
    expect(q<HTMLLabelElement>("label").htmlFor).toBe("email");
    expect(input.required).toBe(true);
    change(input, "a@b.c");
    expect(seen).toEqual(["email=a@b.c"]);
  });

  it("marks errors and ties the helper text to the input", () => {
    render(h(TextField, { error: true, helperText: "Bad email" }));
    const input = q<HTMLInputElement>("input");
    expect(input.getAttribute("aria-invalid")).toBe("true");
    expect(document.getElementById(input.getAttribute("aria-describedby")!)!.textContent).toBe("Bad email");
  });

  it("passes inputProps and renders adornments", () => {
    render(
      h(TextField, {
        inputProps: { maxLength: 6, inputMode: "numeric" },
        InputProps: { endAdornment: h("button", { type: "button" }, "show") },
      }),
    );
    expect(q<HTMLInputElement>("input").maxLength).toBe(6);
    expect(q("button").textContent).toBe("show");
  });

  it("shades only the box of a disabled field, not its label", () => {
    render(h(TextField, { label: "Site ID", disabled: true }));
    expect(q("input").parentElement!.className).toContain("bg-panel-raised");
    expect(q("label").parentElement!.className).not.toContain("bg-");
    render(h(TextField, { label: "Site ID" }));
    expect(q("input").parentElement!.className).not.toContain("bg-panel-raised");
  });

  it("supports multiline", () => {
    render(h(TextField, { multiline: true, rows: 5 }));
    expect(q<HTMLTextAreaElement>("textarea").rows).toBe(5);
  });

  const items = (onClick?: (e: React.MouseEvent<HTMLElement>) => void) => [
    h(MenuItem, { key: "a", value: "a", onClick }, h("div", null, h("span", null, "Alpha"))),
    h(MenuItem, { key: "b", value: "b", onClick }, "Beta"),
  ];

  it("renders a native select with text options", () => {
    const onChange = vi.fn();
    render(h(TextField, { select: true, name: "role", value: "a", onChange }, items()));
    const select = q<HTMLSelectElement>("select");
    expect([...select.options].map((o) => o.textContent)).toEqual(["Alpha", "Beta"]);
    change(select, "b");
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it("keeps sibling elements apart in the option text, but leaves plain text runs alone", () => {
    const label = (owned: boolean) =>
      h("div", null, h("span", null, "example.com"), owned && h("span", null, "own ", h("svg")));
    render(
      h(TextField, { select: true, value: "1" }, [
        h(MenuItem, { key: "1", value: "1" }, label(true)),
        h(MenuItem, { key: "2", value: "2" }, label(false)),
        h(MenuItem, { key: "3", value: "3" }, "Top ", 5, "%"),
      ]),
    );
    expect([...q<HTMLSelectElement>("select").options].map((o) => o.textContent)).toEqual([
      "example.com - own",
      "example.com",
      "Top 5%",
    ]);
  });

  it("calls the chosen MenuItem onClick with the value in the dataset", () => {
    const picked: (string | undefined)[] = [];
    render(
      h(TextField, { select: true, value: "" }, items((e) => picked.push(e.currentTarget.dataset.value))),
    );
    change(q<HTMLSelectElement>("select"), "b");
    expect(picked).toEqual(["b"]);
  });

  it("shows nothing chosen for a value without an option", () => {
    render(h(TextField, { select: true, value: "" }, items()));
    expect(q<HTMLSelectElement>("select").selectedOptions[0].textContent).toBe("");
  });
});

describe("Select, OutlinedInput and InputText", () => {
  it("Select reports the value", () => {
    const seen: string[] = [];
    render(
      h(
        Select<string>,
        { value: "a", onChange: (e) => seen.push(e.target.value) },
        h(MenuItem, { value: "a" }, "A"),
        h(MenuItem, { value: "b" }, "B"),
      ),
    );
    change(q<HTMLSelectElement>("select"), "b");
    expect(seen).toEqual(["b"]);
  });

  it("renders the plain fields with their props", () => {
    render(
      h(
        "div",
        null,
        h(InputLabel, null, "Password"),
        h(OutlinedInput, { name: "password", type: "password", endAdornment: h("i", null, "x") }),
        h(InputText, { name: "title", className: "w-full" }),
        h(InputTextarea, { name: "excerpt", rows: 3 }),
      ),
    );
    expect(q<HTMLInputElement>('[name="password"]').type).toBe("password");
    expect(q("i").textContent).toBe("x");
    expect(q('[name="title"]').className).toContain("w-full");
    expect(q<HTMLTextAreaElement>("textarea").rows).toBe(3);
  });
});
