// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { refocusShift } from "./useShiftDrag";

const cellHtml = (date: string, shiftId?: string) =>
  `<td data-staff="s1" data-date="${date}">${shiftId ? `<div data-shift-id="${shiftId}" tabindex="0"></div>` : ""}</td>`;

describe("refocusShift", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    document.body.innerHTML = "";
  });

  it("focuses the card only once it is in the cell it was dropped on", () => {
    const frames: FrameRequestCallback[] = [];
    vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => frames.push(cb));
    const tick = () => frames.shift()?.(0);
    const render = (html: string) => {
      document.body.innerHTML = `<table><tbody><tr>${html}</tr></tbody></table>`;
    };

    // Still in the old cell (and a copy in the drag overlay outside any cell): not focused.
    render(cellHtml("2026-12-01", "a") + cellHtml("2026-12-02"));
    document.body.insertAdjacentHTML("beforeend", `<div data-shift-id="a" tabindex="0" id="overlay"></div>`);
    refocusShift("a", "s1", "2026-12-02");
    tick();
    expect(document.activeElement).toBe(document.body);

    // Re-rendered in the target cell: focused on the next frame.
    render(cellHtml("2026-12-01") + cellHtml("2026-12-02", "a"));
    tick();
    const card = document.querySelector<HTMLElement>('td[data-date="2026-12-02"] [data-shift-id="a"]');
    expect(document.activeElement).toBe(card);
    expect(frames).toHaveLength(0);
  });

  it("gives up after its tries when the card never appears", () => {
    const frames: FrameRequestCallback[] = [];
    vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => frames.push(cb));
    refocusShift("missing", "s1", "2026-12-02", 2);
    let ran = 0;
    while (frames.length && ran < 10) {
      frames.shift()?.(0);
      ran++;
    }
    expect(ran).toBe(3);
  });
});
