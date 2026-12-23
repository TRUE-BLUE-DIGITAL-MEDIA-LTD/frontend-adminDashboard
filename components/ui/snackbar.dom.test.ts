// @vitest-environment jsdom
import React from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Alert, Snackbar, type SnackbarProps } from "./snackbar";

const { act } = React as unknown as { act: (cb: () => unknown) => Promise<void> };
const h = React.createElement;

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  vi.useFakeTimers();
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(async () => {
  await act(async () => root.unmount());
  document.body.innerHTML = "";
  vi.useRealTimers();
});
const wait = (ms: number) => act(async () => void vi.advanceTimersByTime(ms));

describe("Snackbar", () => {
  const onClose = vi.fn();
  beforeEach(() => onClose.mockReset());
  const render = (props: Partial<SnackbarProps> = {}) =>
    act(async () =>
      root.render(
        h(Snackbar, { open: true, autoHideDuration: 6000, onClose, ...props }, h(Alert, { variant: "filled", severity: "error" }, "Bad")),
      ),
    );

  it("asks to close after the delay, unaffected by re-renders", async () => {
    await render();
    expect(container.querySelector('[role="alert"]')!.textContent).toBe("Bad");
    await wait(4000);
    await render();
    await wait(2000);
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledWith(expect.any(Event), "timeout");
    await render({ open: false });
    expect(container.innerHTML).toBe("");
  });

  it("waits while hovered", async () => {
    await render();
    const bar = container.firstElementChild!;
    await act(async () => void bar.dispatchEvent(new MouseEvent("mouseover", { bubbles: true })));
    await wait(10000);
    expect(onClose).not.toHaveBeenCalled();
    await act(async () => void bar.dispatchEvent(new MouseEvent("mouseout", { bubbles: true })));
    await wait(6000);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("closes on Escape", async () => {
    await render();
    await act(async () => void document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })));
    expect(onClose).toHaveBeenCalledWith(expect.any(Event), "escapeKeyDown");
  });
});
