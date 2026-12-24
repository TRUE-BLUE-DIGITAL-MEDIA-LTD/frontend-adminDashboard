import type { Editor } from "grapesjs";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  attachFitZoom,
  computeCenterOffset,
  computeFitZoom,
  parseDeviceWidth,
} from "./fit-zoom";

describe("computeFitZoom", () => {
  it("returns 100 when the device fits with room to spare", () => {
    expect(computeFitZoom(1600, 1200)).toBe(100);
  });

  it("returns exactly 100 when the device just fits after the gutter", () => {
    // 1240 - 40 gutter = 1200 available for a 1200px device
    expect(computeFitZoom(1240, 1200)).toBe(100);
  });

  it("shrinks proportionally when space is tight", () => {
    // The reported bug: ~146px canvas column on a Nest Hub, mobile 320px design
    expect(computeFitZoom(146, 320)).toBeCloseTo(((146 - 40) / 320) * 100, 5);
  });

  it("respects a custom gutter", () => {
    expect(computeFitZoom(1000, 960, 40)).toBe(100);
    expect(computeFitZoom(1000, 960, 60)).toBeLessThan(100);
  });

  it("clamps to the 5% floor for zero or tiny containers", () => {
    expect(computeFitZoom(0, 1200)).toBe(5);
    expect(computeFitZoom(30, 1200)).toBe(5);
  });

  it("returns 100 (no-op zoom) for invalid device widths", () => {
    expect(computeFitZoom(800, 0)).toBe(100);
    expect(computeFitZoom(800, -10)).toBe(100);
    expect(computeFitZoom(800, NaN)).toBe(100);
  });

  it("returns 100 for invalid container widths", () => {
    expect(computeFitZoom(NaN, 1200)).toBe(100);
  });
});

/**
 * Left edge of the frame on screen: GrapesJS pins a too-wide frame to x = 0,
 * scales around the canvas centre, then shifts by the canvas coords.
 */
function frameLeft(canvas: number, device: number, zoom: number, x: number) {
  const unscaled = Math.max(0, (canvas - device) / 2);
  return canvas / 2 + (unscaled - canvas / 2) * (zoom / 100) + x;
}

describe("computeCenterOffset", () => {
  it.each([
    [360, 1200],
    [753, 1200],
    [360, 768],
    [300, 320],
  ])("fits a %ipx canvas edge to edge with a %ipx device", (canvas, device) => {
    const zoom = computeFitZoom(canvas, device, 0);
    const left = frameLeft(canvas, device, zoom, computeCenterOffset(canvas, device, zoom));
    expect(left).toBeCloseTo(0, 5);
    expect(left + device * (zoom / 100)).toBeCloseTo(canvas, 5);
  });

  it("does not move a frame that already fits", () => {
    expect(computeCenterOffset(1600, 1200, 100)).toBe(0);
    expect(computeCenterOffset(1200, 1200, 100)).toBe(0);
  });
});

describe("attachFitZoom", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("re-centres on device change and clears the offset when the frame fits", () => {
    vi.stubGlobal(
      "ResizeObserver",
      class {
        observe() {}
        disconnect() {}
      },
    );
    let width = "1200px";
    let onSelect = () => {};
    const setZoom = vi.fn();
    const setCoords = vi.fn();
    const grapes = {
      Devices: { getSelected: () => ({ get: () => width }) },
      Canvas: { setZoom, setCoords },
      on: (_event: string, handler: () => void) => {
        onSelect = handler;
      },
      off: vi.fn(),
    } as unknown as Editor;

    const detach = attachFitZoom(grapes, { clientWidth: 360 } as HTMLElement);
    expect(setZoom).toHaveBeenLastCalledWith(30);
    expect(setCoords).toHaveBeenLastCalledWith(-126);

    width = "320px";
    onSelect();
    expect(setZoom).toHaveBeenLastCalledWith(100);
    expect(setCoords).toHaveBeenLastCalledWith(0);
    detach();
  });
});

describe("canvas box", () => {
  it("fills the container that the zoom is computed from", () => {
    const css = readFileSync(join(__dirname, "../styles/editor-ui.css"), "utf8");
    const body = css.match(/\n\.gjs-cv-canvas \{([^}]*)\}/)?.[1] ?? "";
    expect(body).toMatch(/top: 0;/);
    expect(body).toMatch(/width: 100%;/);
    expect(body).toMatch(/height: 100%;/);
  });
});

describe("parseDeviceWidth", () => {
  it("parses px widths", () => {
    expect(parseDeviceWidth("1200px")).toBe(1200);
    expect(parseDeviceWidth("320px")).toBe(320);
  });

  it("returns null for empty or non-numeric widths", () => {
    expect(parseDeviceWidth("")).toBeNull();
    expect(parseDeviceWidth(undefined)).toBeNull();
    expect(parseDeviceWidth(null)).toBeNull();
    expect(parseDeviceWidth("auto")).toBeNull();
    expect(parseDeviceWidth(320)).toBeNull(); // GrapesJS device widths are strings
  });
});
