// @vitest-environment jsdom
import React from "react";
import { createRoot, type Root } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Dialog } from "./dialog";
import { Popover } from "./popover";

const { act } = React as unknown as { act: (cb: () => unknown) => void };
const h = React.createElement;

let host: HTMLDivElement;
let root: Root;
let rect: Partial<DOMRect>;
let panelHeight: number;

beforeEach(() => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  rect = { top: 100, bottom: 140, left: 50, width: 200 };
  panelHeight = 300;
  // jsdom window: 1024 x 768
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(() => rect as DOMRect);
  vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockImplementation(() => panelHeight);
  vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockImplementation(() => 200);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.restoreAllMocks();
});

const panels = () => Array.from(document.querySelectorAll<HTMLElement>("[data-ui-popover]"));

function Case(props: { onClose: () => void; matchWidth?: boolean; onHostClick?: () => void }) {
  const ref = React.useRef<HTMLButtonElement>(null);
  return h(
    "div",
    { onClick: props.onHostClick },
    h("button", { ref, id: "anchor" }, "open"),
    h(Popover, {
      open: true,
      onClose: props.onClose,
      anchorRef: ref,
      matchWidth: props.matchWidth,
      children: h("input", { id: "inside" }),
    }),
  );
}
const render = (el: React.ReactElement) => act(() => root.render(el));
const press = (el: Element) => act(() => void el.dispatchEvent(new MouseEvent("mousedown", { bubbles: true })));
const escape = () =>
  act(() => void (document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true })));

describe("Popover", () => {
  it("sits under the anchor, in the body, at least as wide", () => {
    render(h(Case, { onClose: vi.fn(), matchWidth: true }));
    const [panel] = panels();
    expect(panel.parentElement).toBe(document.body);
    expect(panel.style).toMatchObject({ top: "144px", left: "50px", minWidth: "200px", visibility: "visible" });
  });

  it("flips above when there is more room there, and follows scroll and resize", () => {
    rect = { top: 700, bottom: 740, left: 1000, width: 200 };
    render(h(Case, { onClose: vi.fn() }));
    const [panel] = panels();
    expect(panel.style.top).toBe("auto");
    expect(panel.style.bottom).toBe(`${768 - 700 + 4}px`);
    expect(panel.style.left).toBe(`${1024 - 8 - 200}px`); // kept inside the window
    rect = { top: 300, bottom: 340, left: 20, width: 200 };
    act(() => void window.dispatchEvent(new Event("resize")));
    expect(panel.style.top).toBe("344px");
    rect = { ...rect, top: 260, bottom: 300 };
    act(() => void host.dispatchEvent(new Event("scroll")));
    expect(panel.style.top).toBe("304px");
  });

  it("limits the height to the room left", () => {
    rect = { top: 400, bottom: 440, left: 0, width: 10 };
    panelHeight = 2000;
    render(h(Case, { onClose: vi.fn() }));
    expect(panels()[0].style.maxHeight).toBe(`${400 - 4 - 8}px`);
  });

  it("closes on an outside press only, and keeps panel clicks from the anchor's ancestors", () => {
    const onClose = vi.fn();
    const onHostClick = vi.fn();
    render(h(Case, { onClose, onHostClick }));
    press(document.getElementById("anchor")!);
    press(document.getElementById("inside")!);
    act(() => document.getElementById("inside")!.click());
    expect(onClose).not.toHaveBeenCalled();
    expect(onHostClick).not.toHaveBeenCalled();
    press(document.body);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("Escape closes the newest popover only, returns focus and leaves the dialog open", () => {
    const closeDialog = vi.fn();
    const closeOuter = vi.fn();
    const closeInner = vi.fn();
    render(
      h(
        Dialog,
        { open: true, onClose: closeDialog },
        h(Case, { key: 1, onClose: closeOuter }),
        h(Case, { key: 2, onClose: closeInner }),
      ),
    );
    const inputs = document.querySelectorAll<HTMLElement>("#inside");
    act(() => inputs[1].focus());
    escape();
    expect(closeInner).toHaveBeenCalledTimes(1);
    expect(closeOuter).not.toHaveBeenCalled();
    expect(closeDialog).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(document.querySelectorAll("#anchor")[1]);
  });

  it("renders nothing on the server", () => {
    const original = globalThis.document;
    vi.stubGlobal("document", undefined);
    try {
      expect(renderToString(h(Case, { onClose: vi.fn() }))).not.toContain("data-ui-popover");
    } finally {
      vi.stubGlobal("document", original);
      vi.unstubAllGlobals();
    }
  });
});
