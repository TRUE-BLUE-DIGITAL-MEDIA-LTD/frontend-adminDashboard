// @vitest-environment jsdom
import React from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { RotaShift } from "../../../models/rota.model";

const { act } = React as unknown as { act: (cb: () => unknown) => void };
const asyncAct = act as unknown as (cb: () => Promise<void>) => Promise<void>;

const mocks = vi.hoisted(() => ({
  publish: vi.fn(),
  fire: vi.fn(),
  cache: { current: [] as unknown[] },
}));
vi.mock("../../../react-query/rota", () => ({
  usePublishRotaShifts: () => ({ mutateAsync: mocks.publish, isPending: false }),
}));
vi.mock("@tanstack/react-query", () => ({
  useQueryClient: () => ({ getQueryData: () => mocks.cache.current }),
}));
vi.mock("../../ui/swal", () => ({ default: { fire: mocks.fire } }));

import PublishButton from "./PublishButton";

const sh = (id: string, staffId: string, published = false) =>
  ({ id, staffId, published, startAt: "2026-12-07T02:00:00.000Z", endAt: "2026-12-07T10:00:00.000Z" }) as RotaShift;

let container: HTMLDivElement;
let root: Root;
beforeEach(() => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  mocks.publish.mockReset();
  mocks.fire.mockReset();
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

const shown = [sh("1", "a"), sh("2", "b")];
const render = (shifts: RotaShift[]) =>
  act(() =>
    root.render(
      React.createElement(PublishButton, { locationId: "l1", from: "2026-12-07", to: "2026-12-13", timezone: "Asia/Bangkok", shifts } as never),
    ),
  );
const click = () => asyncAct(async () => (container.querySelector("button") as HTMLButtonElement).click());

describe("PublishButton", () => {
  it("is disabled with no drafts", () => {
    render([sh("1", "a", true)]);
    expect((container.querySelector("button") as HTMLButtonElement).disabled).toBe(true);
  });

  it("asks 'Publish 2 shifts and email 2 people?' and publishes when nothing changed", async () => {
    mocks.cache.current = shown;
    mocks.fire.mockResolvedValue({ isConfirmed: true });
    mocks.publish.mockResolvedValue({ published: 2 });
    render(shown);
    await click();
    expect(mocks.fire.mock.calls[0][0].text).toBe("Publish 2 shifts and email 2 people?");
    expect(mocks.publish).toHaveBeenCalledWith({ locationId: "l1", from: "2026-12-07", to: "2026-12-13" });
  });

  it("does not publish when the rota changed while the confirm was open", async () => {
    mocks.cache.current = shown;
    mocks.fire.mockImplementation(async () => {
      mocks.cache.current = [...shown, sh("3", "c")];
      return { isConfirmed: true };
    });
    render(shown);
    await click();
    expect(mocks.publish).not.toHaveBeenCalled();
    expect(JSON.stringify(mocks.fire.mock.calls)).toContain("The rota changed while you were confirming. Check and publish again.");
  });
});
