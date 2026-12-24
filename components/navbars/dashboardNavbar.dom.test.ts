// @vitest-environment jsdom
// Account dropdown: click / Escape / outside click, Contact developer and Sign Out.
import React from "react";
import { createRoot, type Root } from "react-dom/client";
import { parseCookies, setCookie } from "nookies";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { act } = React as unknown as { act: (cb: () => unknown) => any };

const mocks = vi.hoisted(() => ({
  role: "user",
  push: vi.fn(),
  open: vi.fn(),
  end: vi.fn(() => false),
  useQuery: vi.fn((_options: { queryFn: () => unknown }) => ({ data: undefined })),
}));

vi.mock("../../services/tawk", () => ({ openDeveloperChat: mocks.open, endDeveloperChat: mocks.end }));
vi.mock("@tanstack/react-query", () => ({
  useQuery: mocks.useQuery,
  useQueryClient: () => ({ removeQueries: () => {} }),
}));
vi.mock("../../react-query", () => ({
  useGetUser: () => ({ data: { id: "u1", name: "Ann", image: "/a.png", role: mocks.role, partner: {} } }),
  useGetTimezone: () => ({ data: "UTC" }),
  useSetTimezone: () => () => {},
}));
vi.mock("../../services/admin/user", () => ({ GetImpersonateUser: vi.fn() }));
vi.mock("./impersonateNavBar", () => ({ default: () => null }));
vi.mock("../common/ThemeToggle", () => ({ default: () => null }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: mocks.push }) }));
vi.mock("next/image", () => ({ default: () => null }));
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) =>
    React.createElement("a", { href, ...rest }, children),
}));

import DashboardNavbar from "./dashboardNavbar";

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  mocks.role = "user";
  mocks.push.mockClear();
  mocks.open.mockReset().mockResolvedValue(undefined);
  mocks.end.mockClear();
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

const render = () =>
  act(() => root.render(React.createElement(DashboardNavbar, { setTriggerSidebar: () => {} })));
const trigger = () => container.querySelector<HTMLButtonElement>('button[aria-label="Account menu"]')!;
const menu = () => container.querySelector("#account-menu");
const button = (text: string) =>
  Array.from(container.querySelectorAll("button")).find((b) => b.textContent === text)!;
const click = (el: HTMLElement) => act(async () => el.click());

it("gives the impersonation query null, not undefined, when nobody is impersonated", () => {
  render();
  expect(mocks.useQuery.mock.lastCall![0].queryFn()).toBeNull();
});

describe("DashboardNavbar account menu", () => {
  it("toggles on click", async () => {
    render();
    expect(menu()).toBeNull();
    await click(trigger());
    expect(trigger().getAttribute("aria-expanded")).toBe("true");
    expect(menu()).not.toBeNull();
    await click(trigger());
    expect(menu()).toBeNull();
  });

  it("closes on Escape, returning focus, and on outside click", async () => {
    render();
    await click(trigger());
    act(() => document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })));
    expect(menu()).toBeNull();
    expect(document.activeElement).toBe(trigger());
    await click(trigger());
    act(() => menu()!.dispatchEvent(new MouseEvent("mousedown", { bubbles: true })));
    expect(menu()).not.toBeNull();
    act(() => document.body.dispatchEvent(new MouseEvent("mousedown", { bubbles: true })));
    expect(menu()).toBeNull();
  });

  it.each(["user", "staff", "admin", "partner", "manager"])("offers Contact developer to %s", async (role) => {
    mocks.role = role;
    render();
    await click(trigger());
    await click(button("Contact developer"));
    expect(mocks.open).toHaveBeenCalledWith(expect.objectContaining({ id: "u1" }));
    expect(menu()).toBeNull();
  });

  it("shows an inline error when the chat cannot load, and retries", async () => {
    mocks.open.mockRejectedValueOnce(new Error("blocked"));
    render();
    await click(trigger());
    await click(button("Contact developer"));
    expect(container.querySelector('[role="alert"]')?.textContent).toContain("Could not open the chat");
    await click(button("Contact developer"));
    expect(mocks.open).toHaveBeenCalledTimes(2);
    expect(menu()).toBeNull();
  });

  it("ends the chat on Sign Out", async () => {
    render();
    await click(trigger());
    await click(button("Sign Out"));
    expect(mocks.end).toHaveBeenCalled();
    expect(mocks.push).toHaveBeenCalledWith("/auth/sign-in");
  });

  it("leaves no token behind on Sign Out while impersonating", async () => {
    setCookie(null, "access_token", "other-user", { path: "/" });
    setCookie(null, "impersonate_access_token", "admin", { path: "/" });
    render();
    await click(trigger());
    await click(button("Sign Out"));
    expect(parseCookies().access_token).toBeUndefined();
    expect(parseCookies().impersonate_access_token).toBeUndefined();
  });
});
