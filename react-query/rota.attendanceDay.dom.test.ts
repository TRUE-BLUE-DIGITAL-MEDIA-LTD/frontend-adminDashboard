// @vitest-environment jsdom
// The manager day view must not live on the app-wide one-hour cache (app/providers.tsx):
// staff clock in from other sessions and the flags are computed by the server at read time.
import React from "react";
import { createRoot, type Root } from "react-dom/client";
import { QueryClient, QueryClientProvider, focusManager, onlineManager } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { act } = React as unknown as { act: (cb: () => unknown) => void };
const asyncAct = act as unknown as (cb: () => Promise<void>) => Promise<void>;

const mocks = vi.hoisted(() => ({ getDay: vi.fn(async (_input: unknown): Promise<any> => ({})) }));

vi.mock("../services/rota/attendance", async (importOriginal) => {
  const real = await importOriginal<typeof import("../services/rota/attendance")>();
  return { ...real, GetAttendanceDayService: mocks.getDay };
});

import { ATTENDANCE_DAY_QUERY, useAttendanceDay } from "./rota";

const INPUT = { locationId: "l1", date: "2026-12-21" };
const DAY = { date: INPUT.date, locationId: INPUT.locationId, rows: [] };
const KEY = ["rota", "attendance", "day", INPUT];

// Same defaults as app/providers.tsx: the ones this hook has to override.
const appClient = () =>
  new QueryClient({
    defaultOptions: {
      queries: { staleTime: 1000 * 60 * 60, refetchOnWindowFocus: false, refetchOnMount: false, retry: false },
    },
  });

let input: { locationId: string; date: string } = INPUT;
function Probe() {
  useAttendanceDay(input);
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
  input = INPUT;
  mocks.getDay.mockReset();
  mocks.getDay.mockResolvedValue(DAY);
});
afterEach(() => {
  unmount();
  client.clear();
  focusManager.setFocused(undefined);
  onlineManager.setOnline(true);
  container.remove();
  vi.useRealTimers();
});

describe("useAttendanceDay freshness", () => {
  it("passes the fresh-data options to the query, over the app defaults", async () => {
    expect(ATTENDANCE_DAY_QUERY).toEqual({
      staleTime: 0,
      refetchOnMount: "always",
      refetchOnWindowFocus: true,
      refetchOnReconnect: true,
      refetchInterval: 60_000,
    });
    await mount();
    await settle();
    expect(mocks.getDay).toHaveBeenCalledWith(INPUT);
    const query = client.getQueryCache().find({ queryKey: KEY })!;
    expect(query.getObserversCount()).toBe(1);
    // Just fetched and already stale: under the app default it would stay fresh for an hour.
    expect(query.state.status).toBe("success");
    expect(query.isStale()).toBe(true);
  });

  it("re-reads on every mount, so coming back to the page is never the cached answer", async () => {
    await mount();
    await settle();
    expect(mocks.getDay).toHaveBeenCalledTimes(1);
    unmount();
    await mount();
    await settle();
    expect(mocks.getDay).toHaveBeenCalledTimes(2);
  });

  it("re-reads a day the manager steps back to", async () => {
    const other = { ...INPUT, date: "2026-12-22" };
    const rerender = () =>
      asyncAct(async () => {
        root.render(React.createElement(QueryClientProvider, { client }, React.createElement(Probe)));
      });
    await mount();
    await settle();
    input = other;
    await rerender();
    await settle();
    input = INPUT;
    await rerender();
    await settle();
    expect(mocks.getDay.mock.calls.map((c) => (c[0] as typeof INPUT).date)).toEqual([
      "2026-12-21",
      "2026-12-22",
      "2026-12-21",
    ]);
  });

  it("re-reads when the tab gets focus again", async () => {
    await mount();
    await settle();
    expect(mocks.getDay).toHaveBeenCalledTimes(1);
    await asyncAct(async () => {
      focusManager.setFocused(false);
      focusManager.setFocused(true);
    });
    await settle();
    expect(mocks.getDay).toHaveBeenCalledTimes(2);
  });

  it("re-reads when the connection comes back", async () => {
    await mount();
    await settle();
    expect(mocks.getDay).toHaveBeenCalledTimes(1);
    await asyncAct(async () => {
      onlineManager.setOnline(false);
      onlineManager.setOnline(true);
    });
    await settle();
    expect(mocks.getDay).toHaveBeenCalledTimes(2);
  });

  it("re-reads every minute while mounted, so clock-ins and the late flags appear on an open tab", async () => {
    vi.useFakeTimers();
    await mount();
    await asyncAct(async () => { await vi.advanceTimersByTimeAsync(0); });
    expect(mocks.getDay).toHaveBeenCalledTimes(1);
    await asyncAct(async () => { await vi.advanceTimersByTimeAsync(59_000); });
    expect(mocks.getDay).toHaveBeenCalledTimes(1);
    await asyncAct(async () => { await vi.advanceTimersByTimeAsync(1_000); });
    expect(mocks.getDay).toHaveBeenCalledTimes(2);
  });

  it("does not fetch, or poll, without a location", async () => {
    vi.useFakeTimers();
    input = { ...INPUT, locationId: "" };
    await mount();
    await asyncAct(async () => { await vi.advanceTimersByTimeAsync(120_000); });
    expect(mocks.getDay).not.toHaveBeenCalled();
  });
});
