// @vitest-environment jsdom
import React from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { LeaveSummaryRow } from "../../../models";

// react 18.3 exports `act`, but @types/react 18.2 does not declare it yet.
const { act } = React as unknown as { act: (cb: () => unknown) => void };

import LeaveSummaryTable from "./LeaveSummaryTable";

const row = (
  staffId: string,
  name: string,
  balance: Partial<LeaveSummaryRow["balance"]>,
): LeaveSummaryRow => ({
  staffId,
  name,
  image: "",
  balance: {
    allowance: 25,
    used: 0,
    pending: 0,
    remaining: 25,
    months: new Array(12).fill(0),
    ...balance,
  },
});

const rows = [
  row("s1", "Ann", { allowance: 25.5, used: 0.5, remaining: 25, months: [0, 1.5, ...new Array(10).fill(0)] }),
  row("s2", "Bo", { allowance: null, remaining: null }),
  row("s3", "Cy", { allowance: 20, remaining: 0 }),
];

let container: HTMLDivElement;
let root: Root;
const onSelect = vi.fn();

beforeEach(() => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  onSelect.mockClear();
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

const render = (over: Record<string, unknown> = {}) =>
  act(() => {
    root.render(
      React.createElement(LeaveSummaryTable, {
        rows,
        overrides: { s1: [{ year: 2026, days: 25.5 }] },
        year: 2026,
        isLoading: false,
        onSelect,
        ...over,
      }),
    );
  });

const cell = (staff: string, col: string) =>
  container.querySelector(`tr[data-staff="${staff}"] td[data-col="${col}"]`) as HTMLElement;

describe("LeaveSummaryTable", () => {
  it("shows halves with the half sign", () => {
    render();
    expect(cell("s1", "allowance").textContent).toContain("25½");
    expect(cell("s1", "used").textContent).toBe("½");
  });

  it("puts a star beside an overridden allowance only", () => {
    render();
    expect(cell("s1", "allowance").textContent).toContain("*");
    expect(cell("s3", "allowance").textContent).not.toContain("*");
  });

  it("shows a Set link to the staff page for a null allowance", () => {
    render();
    const link = cell("s2", "allowance").querySelector("a")!;
    expect(link.textContent).toBe("Set");
    expect(link.getAttribute("href")).toBe("/rota/staff");
  });

  it("renders zero month cells as a dash and non-zero ones as days", () => {
    render();
    const months = container.querySelectorAll('tr[data-staff="s1"] td[data-col="month"]');
    expect(months).toHaveLength(12);
    expect(months[0].textContent).toBe("–");
    expect(months[1].textContent).toBe("1½");
  });

  it("colours remaining by tone with a theme token and no hex", () => {
    render();
    expect(cell("s3", "remaining").className).toContain("text-rose-500");
    expect(cell("s1", "remaining").className).toContain("text-emerald-500");
    expect(container.innerHTML).not.toMatch(/#[0-9a-f]{3,6}\b/i);
  });

  it("renders a null remaining as a muted dash, not the ok colour", () => {
    render();
    expect(cell("s2", "remaining").textContent).toBe("–");
    expect(cell("s2", "remaining").className).toContain("text-fg-subtle");
    expect(cell("s2", "remaining").className).not.toContain("text-emerald-500");
  });

  it("opens the person on row click but not when Set is clicked", () => {
    render();
    act(() => (container.querySelector('tr[data-staff="s1"]') as HTMLElement).click());
    expect(onSelect).toHaveBeenCalledWith(rows[0]);
    onSelect.mockClear();
    container.addEventListener("click", (e) => e.preventDefault()); // jsdom cannot navigate
    act(() => cell("s2", "allowance").querySelector("a")!.click());
    expect(onSelect).not.toHaveBeenCalled();
  });

  it("makes the name a real button that opens the person exactly once", () => {
    render();
    const btn = container.querySelector('tr[data-staff="s1"] td button') as HTMLButtonElement;
    expect(btn).not.toBeNull();
    expect(btn.type).toBe("button");
    expect(btn.textContent).toBe("Ann");
    act(() => btn.click());
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onSelect).toHaveBeenCalledWith(rows[0]);
  });

  it("shows loading and empty states", () => {
    render({ isLoading: true });
    expect(container.querySelector('[aria-busy="true"]')).not.toBeNull();
    render({ isLoading: false, rows: [] });
    expect(container.textContent).toContain("No staff to show");
  });
});
