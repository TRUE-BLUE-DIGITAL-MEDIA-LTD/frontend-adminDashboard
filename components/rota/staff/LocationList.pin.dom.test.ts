// @vitest-environment jsdom
import React from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { RotaLocation } from "../../../models";

const { act } = React as unknown as { act: (cb: () => unknown) => void };
const asyncAct = act as unknown as (cb: () => Promise<void>) => Promise<void>;

const mocks = vi.hoisted(() => ({
  create: vi.fn(async (_: unknown): Promise<any> => ({})),
  update: vi.fn(async (_: unknown): Promise<any> => ({})),
  getPosition: vi.fn(async (): Promise<any> => ({ latitude: 13.7563, longitude: 100.5018, accuracyMeters: 9 })),
}));

vi.mock("../../../react-query/rota", () => ({
  useCreateRotaLocation: () => ({ mutateAsync: mocks.create, isPending: false }),
  useUpdateRotaLocation: () => ({ mutateAsync: mocks.update, isPending: false }),
}));
vi.mock("../../../utils/rota/geolocation", async (importOriginal) => {
  const real = await importOriginal<typeof import("../../../utils/rota/geolocation")>();
  return { ...real, getPosition: mocks.getPosition };
});
vi.mock("../../../layouts/PopupLayout", () => ({
  default: ({ children }: { children: React.ReactNode }) => React.createElement("div", null, children),
}));
vi.mock("../../ui/swal", () => ({ default: { fire: vi.fn() } }));

import LocationList from "./LocationList";

const loc = (over: Partial<RotaLocation> = {}): RotaLocation => ({
  id: "l1", createAt: "", updateAt: "", name: "Bangkok", timezone: "Asia/Bangkok", isArchived: false, ...over,
});

let container: HTMLDivElement;
let root: Root;
const render = (locations: RotaLocation[]) =>
  act(() => root.render(React.createElement(LocationList, { locations, isLoading: false, canEdit: true })));
const button = (text: string) =>
  Array.from(container.querySelectorAll("button")).find((b) => b.textContent === text) as HTMLButtonElement;
const input = (id: string) => container.querySelector(`#${id}`) as HTMLInputElement;
const type = (el: HTMLInputElement, value: string) =>
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(el, value);
    el.dispatchEvent(new Event("input", { bubbles: true }));
  });
const save = () =>
  asyncAct(async () => {
    container.querySelector("form")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
  });

beforeEach(() => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  mocks.create.mockClear();
  mocks.update.mockClear();
  mocks.getPosition.mockClear();
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

describe("LocationList attendance area", () => {
  it("lists the area, or Not set", () => {
    render([loc(), loc({ id: "l2", name: "London", latitude: 51.5, longitude: -0.12, radiusMeters: 300 })]);
    const cells = Array.from(container.querySelectorAll("tbody tr")).map((r) => r.children[2].textContent);
    expect(cells).toEqual(["Not set", "Within 300 m"]);
    expect(container.querySelector("tbody a")!.getAttribute("href")).toBe("https://www.google.com/maps?q=51.5,-0.12");
  });

  it("saves a typed position with the default 200 m radius", async () => {
    render([loc()]);
    act(() => button("Edit").click());
    expect(input("location-radius").disabled).toBe(true);
    type(input("location-position"), "13.7563, 100.5018");
    expect(input("location-radius").disabled).toBe(false);
    await save();
    expect(mocks.update).toHaveBeenCalledWith({
      id: "l1",
      body: { name: "Bangkok", timezone: "Asia/Bangkok", latitude: 13.7563, longitude: 100.5018, radiusMeters: 200 },
    });
  });

  it("fills the position from the browser", async () => {
    render([loc()]);
    act(() => button("Edit").click());
    await asyncAct(async () => button("Use my current position").click());
    expect(input("location-position").value).toBe("13.756300, 100.501800");
  });

  it("refuses an unreadable position or a radius out of range, and sends nothing", async () => {
    render([loc()]);
    act(() => button("Edit").click());
    type(input("location-position"), "the office");
    await save();
    expect(container.textContent).toContain("Enter the position as latitude, longitude");
    type(input("location-position"), "13.7563, 100.5018");
    type(input("location-radius"), "20");
    await save();
    expect(container.textContent).toContain("Radius must be a whole number from 50 to 5000 metres");
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("clearing the position removes the check; an untouched location sends no pin fields", async () => {
    render([loc({ latitude: 13.7, longitude: 100.5, radiusMeters: 300 })]);
    act(() => button("Edit").click());
    expect(input("location-position").value).toBe("13.7, 100.5");
    expect(input("location-radius").value).toBe("300");
    type(input("location-position"), "");
    await save();
    expect(mocks.update).toHaveBeenCalledWith({
      id: "l1",
      body: { name: "Bangkok", timezone: "Asia/Bangkok", latitude: null, longitude: null, radiusMeters: null },
    });

    mocks.update.mockClear();
    render([loc()]);
    act(() => button("Edit").click());
    await save();
    expect(mocks.update).toHaveBeenCalledWith({ id: "l1", body: { name: "Bangkok", timezone: "Asia/Bangkok" } });
  });
});
