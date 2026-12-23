// @vitest-environment jsdom
import React from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useEditorPanels } from "./useEditorPanels";

const { act } = React as unknown as { act: (cb: () => unknown) => void };

let root: Root;
let panels: ReturnType<typeof useEditorPanels>;
let matches = false;
let onChange: () => void = () => {};

function Probe() {
  panels = useEditorPanels();
  return null;
}

function mount(narrow: boolean) {
  matches = narrow;
  act(() => root.render(React.createElement(Probe)));
}

beforeEach(() => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  window.matchMedia = vi.fn().mockImplementation(() => ({
    get matches() {
      return matches;
    },
    addEventListener: (_: string, cb: () => void) => (onChange = cb),
    removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia;
  root = createRoot(document.createElement("div"));
});
afterEach(() => act(() => root.unmount()));

describe("useEditorPanels", () => {
  it("opens every panel on a wide screen and toggles each on its own", () => {
    mount(false);
    expect(panels.open).toEqual({ blocks: true, layers: true, properties: true });
    act(() => panels.toggle("layers"));
    expect(panels.open).toEqual({ blocks: true, layers: false, properties: true });
  });

  it("starts closed on a narrow screen and shows one panel at a time", () => {
    mount(true);
    expect(panels.open).toEqual({ blocks: false, layers: false, properties: false });
    act(() => panels.toggle("blocks"));
    act(() => panels.toggle("properties"));
    expect(panels.open).toEqual({ blocks: false, layers: false, properties: true });
    act(() => panels.toggle("properties"));
    expect(panels.open.properties).toBe(false);
  });

  it("closes the panels when the screen becomes narrow", () => {
    mount(false);
    matches = true;
    act(() => onChange());
    expect(panels.open).toEqual({ blocks: false, layers: false, properties: false });
  });
});
