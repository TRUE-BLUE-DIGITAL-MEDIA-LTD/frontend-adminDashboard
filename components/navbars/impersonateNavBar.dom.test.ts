// @vitest-environment jsdom
// Stop Impersonate must clear the saved token from any page, nested ones included.
import React from "react";
import { createRoot, type Root } from "react-dom/client";
import { parseCookies, setCookie } from "nookies";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const { act } = React as unknown as { act: (cb: () => unknown) => any };

vi.mock("../ui/swal", () => ({ default: { fire: vi.fn(), showLoading: vi.fn() } }));
vi.mock("../../services/admin/user", () => ({}));

import ImpersonateNavBar from "./impersonateNavBar";

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  // jsdom cannot reload; it reports that through console.error.
  vi.spyOn(console, "error").mockImplementation(() => {});
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.restoreAllMocks();
});

it.each(["/", "/domain", "/account/devices", "/rota/staff/123"])(
  "restores the original user in one click on %s",
  async (path) => {
    window.history.pushState({}, "", path);
    setCookie(null, "access_token", "other-user", { path: "/" });
    setCookie(null, "impersonate_access_token", "original-user", { path: "/" });

    const impersonateUser = { data: { name: "Ann", email: "ann@example.com" } } as any;
    act(() => root.render(React.createElement(ImpersonateNavBar, { impersonateUser })));
    await act(async () => container.querySelector("button")!.click());

    const cookies = parseCookies();
    expect(cookies.access_token).toBe("original-user");
    expect(cookies.impersonate_access_token).toBeUndefined();
  },
);
