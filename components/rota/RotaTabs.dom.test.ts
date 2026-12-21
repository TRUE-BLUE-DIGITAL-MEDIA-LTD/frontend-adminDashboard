// @vitest-environment jsdom
// The Attendance tab: shown under the same condition as Leave and Staff, between the two.
import React from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { act } = React as unknown as { act: (cb: () => unknown) => void };

const state = vi.hoisted(() => ({ me: undefined as any, pathname: "/rota" }));

vi.mock("../../react-query/rota", () => ({
  useRotaMe: () => ({ data: state.me }),
  usePendingLeave: () => ({ data: [] }),
}));
vi.mock("next/router", () => ({ useRouter: () => ({ pathname: state.pathname }) }));
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) =>
    React.createElement("a", { href, ...rest }, children),
}));

import RotaTabs from "./RotaTabs";

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  state.pathname = "/rota";
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

const render = (me: unknown) => {
  state.me = me;
  act(() => root.render(React.createElement(RotaTabs)));
};
const tabs = () => Array.from(container.querySelectorAll("a")).map((a) => [a.textContent, a.getAttribute("href")]);
const PROFILE = { id: "p1" };

describe("RotaTabs — Attendance", () => {
  it("a manager sees Attendance between Leave and Staff", () => {
    render({ isRotaAdmin: false, level: "manager", profile: PROFILE });
    expect(tabs()).toEqual([
      ["Rota", "/rota"],
      ["Leave", "/rota/leave"],
      ["Attendance", "/rota/attendance"],
      ["Staff", "/rota/staff"],
      ["Me", "/rota/me"],
    ]);
  });

  it("a rota admin without a profile sees it too", () => {
    render({ isRotaAdmin: true, level: "admin", profile: null });
    expect(tabs().map((t) => t[0])).toEqual(["Rota", "Leave", "Attendance", "Staff"]);
  });

  it("an employee does not see it", () => {
    render({ isRotaAdmin: false, level: "employee", profile: PROFILE });
    expect(tabs().map((t) => t[0])).toEqual(["Rota", "Me"]);
  });

  it("is hidden until the person's access is known", () => {
    render(undefined);
    expect(tabs().map((t) => t[0])).toEqual(["Rota"]);
  });

  it("is the current tab on /rota/attendance, and only it", () => {
    state.pathname = "/rota/attendance";
    render({ isRotaAdmin: false, level: "manager", profile: PROFILE });
    const current = Array.from(container.querySelectorAll('a[aria-current="page"]')).map((a) => a.textContent);
    expect(current).toEqual(["Attendance"]);
  });
});
