// @vitest-environment jsdom
// The clock card must not live on the app-wide one-hour cache (app/providers.tsx).
import React from "react";
import { createRoot, type Root } from "react-dom/client";
import { QueryClient, QueryClientProvider, focusManager } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { act } = React as unknown as { act: (cb: () => unknown) => void };
const asyncAct = act as unknown as (cb: () => Promise<void>) => Promise<void>;

const mocks = vi.hoisted(() => ({
  getMe: vi.fn(async (): Promise<any> => ({})),
  getMine: vi.fn(async (_: unknown): Promise<any> => []),
}));

vi.mock("../services/rota/attendance", async (importOriginal) => {
  const real = await importOriginal<typeof import("../services/rota/attendance")>();
  return { ...real, GetAttendanceMeService: mocks.getMe, GetMyAttendanceService: mocks.getMine };
});

import { ATTENDANCE_ME_QUERY, useAttendanceMe, useMyAttendance } from "./rota";

const ME = { open: null, shift: null, needsLocation: false, locationIds: ["l1"] };
const KEY = ["rota", "attendance", "me"];

// Same defaults as app/providers.tsx: the ones this hook has to override.
const appClient = () =>
  new QueryClient({
    defaultOptions: {
      queries: { staleTime: 1000 * 60 * 60, refetchOnWindowFocus: false, refetchOnMount: false, retry: false },
    },
  });

let probeMine = false;
function Probe() {
  useAttendanceMe();
  useMyAttendance(probeMine ? { from: "2099-06-01", to: "2099-06-14" } : { from: "", to: "" });
  return null;
}

let container: HTMLDivElement;
let root: Root;
let client: QueryClient;

const mount = () =>
  asyncAct(async () => {
    root = createRoot(container);
    root.render(React.createElement(QueryClientProvider, { client }, React.createElement(Probe)));
  });
const unmount = () => act(() => root.unmount());
const settle = () => asyncAct(async () => { await Promise.resolve(); });

beforeEach(() => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  container = document.createElement("div");
  document.body.appendChild(container);
  client = appClient();
  mocks.getMe.mockReset();
  mocks.getMe.mockResolvedValue(ME);
  mocks.getMine.mockReset();
  mocks.getMine.mockResolvedValue([]);
  probeMine = false;
});
afterEach(() => {
  unmount();
  client.clear();
  focusManager.setFocused(undefined);
  container.remove();
  vi.useRealTimers();
});

describe("useAttendanceMe freshness", () => {
  it("passes the fresh-data options to the query, over the app defaults", async () => {
    expect(ATTENDANCE_ME_QUERY).toEqual({
      staleTime: 0,
      refetchOnMount: "always",
      refetchOnWindowFocus: true,
      refetchOnReconnect: true,
      refetchInterval: 60_000,
    });
    await mount();
    await settle();
    const query = client.getQueryCache().find({ queryKey: KEY })!;
    expect(query.getObserversCount()).toBe(1);
    // Just fetched and already stale: under the app default it would stay fresh for an hour.
    expect(query.state.status).toBe("success");
    expect(query.isStale()).toBe(true);
  });

  it("re-reads on every mount, so coming back to /rota/me is never yesterday's answer", async () => {
    await mount();
    await settle();
    expect(mocks.getMe).toHaveBeenCalledTimes(1);
    unmount();
    await mount();
    await settle();
    expect(mocks.getMe).toHaveBeenCalledTimes(2);
  });

  it("re-reads when the tab gets focus again", async () => {
    await mount();
    await settle();
    expect(mocks.getMe).toHaveBeenCalledTimes(1);
    await asyncAct(async () => {
      focusManager.setFocused(false);
      focusManager.setFocused(true);
    });
    await settle();
    expect(mocks.getMe).toHaveBeenCalledTimes(2);
  });

  it("re-reads every minute while mounted, so the shift line appears when its window opens", async () => {
    vi.useFakeTimers();
    await mount();
    await asyncAct(async () => { await vi.advanceTimersByTimeAsync(0); });
    expect(mocks.getMe).toHaveBeenCalledTimes(1);
    await asyncAct(async () => { await vi.advanceTimersByTimeAsync(59_000); });
    expect(mocks.getMe).toHaveBeenCalledTimes(1);
    await asyncAct(async () => { await vi.advanceTimersByTimeAsync(1_000); });
    expect(mocks.getMe).toHaveBeenCalledTimes(2);
  });
});

describe("useMyAttendance freshness", () => {
  it("re-reads on mount and on tab focus, so a manager's correction shows without a reload", async () => {
    probeMine = true;
    await mount();
    await settle();
    expect(mocks.getMine).toHaveBeenCalledTimes(1);
    unmount();
    await mount();
    await settle();
    expect(mocks.getMine).toHaveBeenCalledTimes(2);
    await asyncAct(async () => {
      focusManager.setFocused(false);
      focusManager.setFocused(true);
    });
    await settle();
    expect(mocks.getMine).toHaveBeenCalledTimes(3);
  });

  it("asks for nothing without a date range", async () => {
    await mount();
    await settle();
    expect(mocks.getMine).not.toHaveBeenCalled();
  });
});
