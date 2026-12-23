// @vitest-environment jsdom
import React from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Button } from "./button";
import { Pagination, pageItems } from "./pagination";
import { Skeleton } from "./skeleton";
import { Tab, Tabs } from "./tabs";
import { Column, DataTable } from "./dataTable";
import { Visibility } from "./icons";
import { Avatar, Checkbox, CircularProgress, IconButton, InputAdornment, Typography } from "./misc";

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
const click = (s: string) => act(() => q<HTMLElement>(s).click());

describe("Button", () => {
  it("does not submit unless asked, and renders label and startIcon", () => {
    const submit = vi.fn((e: React.FormEvent) => e.preventDefault());
    render(
      h(
        "form",
        { onSubmit: submit },
        h(Button, { label: "Download", className: "bg-green-600" }),
        h(Button, { type: "submit", variant: "contained", startIcon: h("i") }, "Go"),
      ),
    );
    const [plain, go] = host.querySelectorAll("button");
    act(() => plain.click());
    expect(submit).not.toHaveBeenCalled();
    expect(plain.textContent).toBe("Download");
    expect(go.querySelector("i")).not.toBeNull();
    act(() => go.click());
    expect(submit).toHaveBeenCalledTimes(1);
  });
});

describe("Pagination", () => {
  it("windows long ranges", () => {
    expect(pageItems(1, 10)).toEqual([1, 2, 3, 4, 5, "end-gap", 10]);
    expect(pageItems(5, 10)).toEqual([1, "start-gap", 4, 5, 6, "end-gap", 10]);
    expect(pageItems(10, 10)).toEqual([1, "start-gap", 6, 7, 8, 9, 10]);
  });

  it("reports (event, page) and follows the page prop", () => {
    const onChange = vi.fn();
    render(h(Pagination, { count: 5, page: 2, onChange, showFirstButton: true, showLastButton: true }));
    click('[aria-label="Go to last page"]');
    expect(onChange.mock.calls[0][1]).toBe(5);
    expect(q('[aria-current="page"]').textContent).toBe("2");
  });

  it("keeps the page itself when none is given", () => {
    render(h(Pagination, { count: 3 }));
    click('[aria-label="Go to next page"]');
    expect(q('[aria-current="page"]').textContent).toBe("2");
  });
});

describe("Tabs", () => {
  it("selects on click and moves focus with arrows", () => {
    const onChange = vi.fn();
    render(
      h(
        Tabs<string>,
        { value: "en", onChange, variant: "scrollable" },
        h(Tab, { key: "en", value: "en", label: "English" }),
        h(Tab, { key: "th", value: "th", label: "Thai" }),
      ),
    );
    const [en, th] = host.querySelectorAll<HTMLButtonElement>('[role="tab"]');
    expect(en.getAttribute("aria-selected")).toBe("true");
    act(() => {
      en.focus();
      en.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
    });
    expect(document.activeElement).toBe(th);
    act(() => th.click());
    expect(onChange.mock.calls[0][1]).toBe("th");
  });
});

describe("DataTable", () => {
  const rows = [{ n: "10" }, { n: "2" }, { n: "33" }];
  const table = () =>
    h(
      DataTable<{ n: string }>,
      { value: rows, paginator: true, rows: 2 },
      h(Column, { field: "n", header: "N", sortable: true }),
      h(Column, { header: "Double", body: (r: { n: string }) => Number(r.n) * 2, sortable: true }),
    );
  const column = () => [...host.querySelectorAll("tbody tr td:first-child")].map((td) => td.textContent);

  it("pages and sorts numerically", () => {
    render(table());
    expect(column()).toEqual(["10", "2"]);
    click("th button");
    expect(column()).toEqual(["2", "10"]);
    click('[aria-label="Go to next page"]');
    expect(column()).toEqual(["33"]);
    click("th button");
    expect(column()).toEqual(["33", "10"]);
    expect(host.querySelectorAll("th button")).toHaveLength(1);
  });
});

describe("small pieces", () => {
  it("renders them with their roles", () => {
    const onChange = vi.fn();
    render(
      h(
        "div",
        null,
        h(Skeleton, { variant: "rectangular", height: 200 }),
        h(Checkbox, { indeterminate: true, checked: false, onChange, inputProps: { "aria-label": "all" } }),
        h(CircularProgress, { size: 18 }),
        h(Avatar, null, h(Visibility)),
        h(Typography, { component: "h1", variant: "h5" }, "Title"),
        h(InputAdornment, { position: "end" }, h(IconButton, { "aria-label": "eye" })),
      ),
    );
    expect(q('[aria-hidden="true"]').style.height).toBe("200px");
    expect(q<HTMLInputElement>('[aria-label="all"]').indeterminate).toBe(true);
    click('[aria-label="all"]');
    expect(onChange).toHaveBeenCalled();
    expect(q('[role="progressbar"]').style.width).toBe("18px");
    expect(q("svg")).not.toBeNull();
    expect(q("h1").textContent).toBe("Title");
    expect(q<HTMLButtonElement>('[aria-label="eye"]').type).toBe("button");
  });
});
