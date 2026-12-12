// @vitest-environment jsdom
import React from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CalendarEntry, RotaJobRole, RotaShift, StaffListItem } from "../../../models";
import RotaGrid from "./RotaGrid";
import ShiftCard from "./ShiftCard";

// react 18.3 exports `act`, but @types/react 18.2 does not declare it yet.
const { act } = React as unknown as { act: (cb: () => unknown) => void };

const TZ = "Asia/Bangkok";
const days = ["2026-12-07", "2026-12-08", "2026-12-09", "2026-12-10", "2026-12-11", "2026-12-12", "2026-12-13"];
const monFri = [true, true, true, true, true, false, false];

const ann = {
  profile: { id: "a", sortOrder: 0, workingDays: monFri, isArchived: false },
  user: { id: "ua", name: "Ann Lee", email: "a@x.com", image: "", role: "staff" },
} as unknown as StaffListItem;
const bo = { profile: { id: "b", sortOrder: 1, locationIds: [], defaultJobRoleId: null }, user: { name: "Bo Ray", image: "https://img/bo.png" } };

const jobRoles = [{ id: "r1", name: "Chef", colour: "#ff0000", defaultBreakMinutes: 30, isArchived: false }] as RotaJobRole[];

const shift = (over: Partial<RotaShift>): RotaShift =>
  ({
    id: "s1", staffId: "a", locationId: "l", jobRoleId: "r1", breakMinutes: 60, note: null,
    published: true, publishedAt: null, createAt: "", updateAt: "",
    // Sunday 9pm to Monday 5am, Bangkok
    startAt: "2026-12-13T14:00:00.000Z", endAt: "2026-12-13T22:00:00.000Z", ...over,
  }) as RotaShift;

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

function render(props: Record<string, unknown> = {}) {
  act(() =>
    root.render(
      React.createElement(RotaGrid, {
        days,
        view: "week",
        today: "2026-12-09",
        timezone: TZ,
        staff: [ann, bo],
        shifts: [shift({})],
        leave: [{ staffId: "b", date: "2026-12-08", half: "full", type: "off" }] as CalendarEntry[],
        jobRoles,
        canEdit: false,
        ...props,
      } as never),
    ),
  );
}
const cell = (staff: string, date: string) =>
  container.querySelector(`[data-staff="${staff}"][data-date="${date}"]`) as HTMLElement;

describe("RotaGrid", () => {
  it("renders the overnight shift once, under Sunday only, and the person's total", () => {
    render();
    expect(container.textContent!.split("9pm – 5am").length - 1).toBe(1);
    expect(cell("a", "2026-12-13").textContent).toContain("9pm – 5am");
    expect(cell("a", "2026-12-14")).toBeNull();
    expect(container.querySelector('[data-testid="total-a"]')!.textContent).toContain("7h");
    expect(container.querySelector('[data-testid="count-a"]')!.textContent).toContain("1");
  });

  it("shows an 'off' entry as Off and never as Sickness", () => {
    render();
    expect(cell("b", "2026-12-08").textContent).toContain("Off");
    expect(container.textContent).not.toContain("Sickness");
  });

  it("shows the real type to managers", () => {
    render({ canEdit: true, leave: [{ staffId: "b", date: "2026-12-08", half: "full", type: "sickness" }] });
    expect(cell("b", "2026-12-08").textContent).toContain("Sickness");
  });

  it("marks Saturday and Sunday non-working for a Mon-Fri person", () => {
    render();
    expect(cell("a", "2026-12-12").dataset.nonworking).toBe("true");
    expect(cell("a", "2026-12-13").dataset.nonworking).toBe("true");
    expect(cell("a", "2026-12-07").dataset.nonworking).toBeUndefined();
    // reduced staff shape has no working days: nothing hatched
    expect(cell("b", "2026-12-12").dataset.nonworking).toBeUndefined();
  });

  it("renders the reduced staff shape with name and avatar", () => {
    render();
    expect(container.textContent).toContain("Bo Ray");
    expect(container.querySelector('img[src="https://img/bo.png"]')).not.toBeNull();
    expect(container.textContent).toContain("AL"); // initials fallback for Ann
  });

  it("shows a Draft tag for unpublished shifts, to managers only", () => {
    render({ canEdit: true, shifts: [shift({ published: false })] });
    expect(container.textContent).toContain("Draft");
    act(() => root.unmount());
    root = createRoot(container);
    render({ canEdit: false, shifts: [shift({ published: false })] });
    expect(container.textContent).not.toContain("Draft");
  });

  it("highlights today's column and shows per-day hours", () => {
    render();
    expect(container.querySelector('[data-date="2026-12-09"][data-today="true"]')).not.toBeNull();
    expect(container.querySelector('[data-testid="day-hours-2026-12-13"]')!.textContent).toContain("7h");
  });

  it("uses a coloured left border from the job role and a break icon", () => {
    render();
    const card = container.querySelector('[data-testid="shift-s1"]') as HTMLElement;
    expect(card.style.borderLeftColor).not.toBe("");
    expect(card.querySelector('[data-testid="break-icon"]')).not.toBeNull();
  });

  it("invokes click handlers when provided", () => {
    const onCellClick = vi.fn();
    const onShiftClick = vi.fn();
    render({ canEdit: true, onCellClick, onShiftClick });
    act(() => (container.querySelector('[data-testid="shift-s1"]') as HTMLElement).click());
    expect(onShiftClick).toHaveBeenCalledWith(expect.objectContaining({ id: "s1" }));
    act(() => cell("a", "2026-12-07").click());
    expect(onCellClick).toHaveBeenCalledWith("a", "2026-12-07");
  });

  it("month view uses compact cards (time only)", () => {
    render({ view: "month", jobRoles });
    const card = container.querySelector('[data-testid="shift-s1"]') as HTMLElement;
    expect(card.textContent).toContain("9pm – 5am");
    expect(card.textContent).not.toContain("Chef");
  });

  it("shows an empty state when there is no staff", () => {
    render({ staff: [], shifts: [], leave: [] });
    expect(container.textContent).toContain("No staff");
  });

  it("buckets a shift by the location's local date (Bangkok Dec 14, not Dec 13)", () => {
    const wide = [...days, "2026-12-14"];
    render({
      days: wide,
      shifts: [shift({ id: "late", startAt: "2026-12-13T18:30:00.000Z", endAt: "2026-12-14T02:30:00.000Z" })],
    });
    expect(cell("a", "2026-12-14").querySelector('[data-testid="shift-late"]')).not.toBeNull();
    expect(cell("a", "2026-12-13").querySelector('[data-testid="shift-late"]')).toBeNull();
  });

  it("renders a lone pm leave in the second slot with an empty first slot", () => {
    render({ shifts: [], leave: [{ staffId: "a", date: "2026-12-08", half: "pm", type: "holiday" }] });
    const c = cell("a", "2026-12-08");
    const slots = c.querySelectorAll("[data-slot]");
    expect(slots).toHaveLength(2);
    expect(slots[0].getAttribute("data-slot")).toBe("am");
    expect(slots[0].textContent).toBe("");
    expect(slots[1].querySelector('[data-half="pm"]')!.textContent).toContain("PM");
    expect(slots[1].textContent).toContain("Holiday");
  });

  it("shows AM and PM text in week view for both halves; full day has none", () => {
    render({
      shifts: [],
      leave: [
        { staffId: "a", date: "2026-12-08", half: "am", type: "holiday" },
        { staffId: "a", date: "2026-12-08", half: "pm", type: "sickness" },
        { staffId: "b", date: "2026-12-09", half: "full", type: "holiday" },
      ],
      canEdit: true,
    });
    const t = cell("a", "2026-12-08").textContent!;
    expect(t).toContain("AM");
    expect(t).toContain("PM");
    const full = cell("b", "2026-12-09");
    expect(full.querySelector('[data-half="full"]')).not.toBeNull();
    expect(full.textContent).not.toMatch(/AM|PM/);
  });

  it("ShiftCard root is the same element type with and without onClick", () => {
    render();
    const plain = container.querySelector('[data-testid="shift-s1"]') as HTMLElement;
    expect(plain.tagName).toBe("DIV");
    expect(plain.getAttribute("role")).toBeNull();
    expect(plain.dataset.shiftId).toBe("s1");
    expect(plain.dataset.staff).toBe("a");
    act(() => root.unmount());
    root = createRoot(container);
    render({ onShiftClick: vi.fn() });
    const live = container.querySelector('[data-testid="shift-s1"]') as HTMLElement;
    expect(live.tagName).toBe("DIV");
    expect(live.getAttribute("role")).toBe("button");
    expect(live.tabIndex).toBe(0);
  });

  it("shift card and cell are keyboard activatable", () => {
    const onCellClick = vi.fn();
    const onShiftClick = vi.fn();
    render({ canEdit: true, onCellClick, onShiftClick });
    const key = (el: HTMLElement, k: string) =>
      act(() => el.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true })));
    const card = container.querySelector('[data-testid="shift-s1"]') as HTMLElement;
    key(card, "Enter");
    key(card, " ");
    expect(onShiftClick).toHaveBeenCalledTimes(2);
    expect(onCellClick).not.toHaveBeenCalled(); // card key must not bubble to the cell
    const c = cell("a", "2026-12-07");
    expect(c.tabIndex).toBe(0);
    key(c, "Enter");
    expect(onCellClick).toHaveBeenCalledWith("a", "2026-12-07");
  });

  it("cells are not focusable without onCellClick", () => {
    render();
    expect(cell("a", "2026-12-07").hasAttribute("tabindex")).toBe(false);
  });

  it("labels every cell with the person and the date", () => {
    render();
    expect(cell("a", "2026-12-07").getAttribute("aria-label")).toBe("Ann Lee, Monday 7 Dec");
    expect(cell("b", "2026-12-13").getAttribute("aria-label")).toBe("Bo Ray, Sunday 13 Dec");
  });

  it("with dragging on, a click still opens the editor and the card exposes drag semantics", () => {
    const onShiftClick = vi.fn();
    const onShiftDrop = vi.fn();
    render({ canEdit: true, onShiftClick, onShiftDrop, onCellClick: vi.fn() });
    const card = container.querySelector('[data-testid="shift-s1"]') as HTMLElement;
    expect(card.getAttribute("aria-roledescription")).toBe("draggable shift");
    act(() => card.click());
    expect(onShiftClick).toHaveBeenCalledTimes(1);
    expect(onShiftDrop).not.toHaveBeenCalled();
  });

  it("month view and read-only grids have no drag semantics", () => {
    render({ canEdit: true, onShiftClick: vi.fn(), onShiftDrop: vi.fn(), view: "month" });
    expect(container.querySelector("[aria-roledescription]")).toBeNull();
    render({ canEdit: false, onShiftClick: vi.fn(), onShiftDrop: vi.fn() });
    expect(container.querySelector("[aria-roledescription]")).toBeNull();
  });

  describe("ShiftCard keys while a keyboard drag runs", () => {
    const press = (dragging: boolean, key: string) => {
      const onClick = vi.fn();
      const reachedDocument = vi.fn();
      act(() =>
        root.render(
          React.createElement(ShiftCard, {
            shift: shift({}), timezone: TZ, canEdit: true, onClick, dragging, dragProps: { onKeyDown: vi.fn() },
          } as never),
        ),
      );
      document.addEventListener("keydown", reachedDocument);
      const ev = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true });
      act(() => (container.querySelector("[data-shift-id]") as HTMLElement).dispatchEvent(ev));
      document.removeEventListener("keydown", reachedDocument);
      return { onClick, reachedDocument, ev };
    };

    it("while dragging, Enter and Space neither open the editor nor stop the event", () => {
      for (const key of ["Enter", " "]) {
        const r = press(true, key);
        expect(r.reachedDocument).toHaveBeenCalledTimes(1); // dnd-kit listens on document to drop
        expect(r.ev.defaultPrevented).toBe(false);
        expect(r.onClick).not.toHaveBeenCalled();
      }
    });

    it("when not dragging, Enter opens the editor and the event is stopped", () => {
      const r = press(false, "Enter");
      expect(r.onClick).toHaveBeenCalledTimes(1);
      expect(r.ev.defaultPrevented).toBe(true);
      expect(r.reachedDocument).not.toHaveBeenCalled();
    });
  });
});
