// @vitest-environment jsdom
import React from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const { act } = React as unknown as { act: (cb: () => unknown) => void };

const mocks = vi.hoisted(() => ({
  push: vi.fn(),
  assign: vi.fn(),
  end: vi.fn(() => false),
  destroyCookie: vi.fn(),
  removeQueries: vi.fn(),
}));

vi.mock("../../services/tawk", () => ({ endDeveloperChat: mocks.end }));
vi.mock("nookies", () => ({ destroyCookie: mocks.destroyCookie }));
vi.mock("@tanstack/react-query", () => ({
  useQueryClient: () => ({ removeQueries: mocks.removeQueries }),
}));
vi.mock("next-nprogress-bar", () => ({ useRouter: () => ({ push: mocks.push }) }));
vi.mock("next/image", () => ({ default: () => null }));
vi.mock("../common/ThemeToggle", () => ({ default: () => null }));

import NoRotaAccess from "../../app/auth/no-rota-access/page";

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  vi.clearAllMocks();
  vi.stubGlobal("location", { assign: mocks.assign });
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => root.render(React.createElement(NoRotaAccess)));
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
});

const signOut = () => act(() => host.querySelector("button")!.click());

it("ends the developer chat and signs out", () => {
  signOut();
  expect(mocks.end).toHaveBeenCalledTimes(1);
  expect(mocks.destroyCookie).toHaveBeenCalledWith(null, "access_token", { path: "/" });
  expect(mocks.destroyCookie).toHaveBeenCalledWith(null, "impersonate_access_token", { path: "/" });
  expect(mocks.removeQueries).toHaveBeenCalled();
  expect(mocks.push).toHaveBeenCalledWith("/auth/sign-in");
  expect(mocks.assign).not.toHaveBeenCalled();
});

it("leaves with a full page load when the chat widget is in the page", () => {
  mocks.end.mockReturnValueOnce(true);
  signOut();
  expect(mocks.destroyCookie).toHaveBeenCalled();
  expect(mocks.assign).toHaveBeenCalledWith("/auth/sign-in");
  expect(mocks.push).not.toHaveBeenCalled();
});
