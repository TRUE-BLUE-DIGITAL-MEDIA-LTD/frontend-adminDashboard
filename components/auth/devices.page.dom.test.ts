// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import React from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const act = (React as any).act as (cb: () => unknown) => Promise<void>;

const mocks = vi.hoisted(() => ({
  token: undefined as string | undefined,
  getUser: vi.fn(),
  list: vi.fn(),
  fire: vi.fn(),
  leave: vi.fn(),
}));

vi.mock("nookies", () => ({ parseCookies: () => (mocks.token ? { access_token: mocks.token } : {}) }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn() }),
  usePathname: () => "/account/devices",
  useParams: () => ({}),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("../../services/admin/user", () => ({ GetUser: mocks.getUser }));
vi.mock("../../services/auth/trusted-devices", () => ({
  ListTrustedDevicesService: mocks.list,
  RevokeTrustedDeviceService: vi.fn(),
}));
vi.mock("../../layouts/dashboardLayout", () => ({ default: (p: any) => p.children }));
vi.mock("../ui/swal", () => ({ default: { fire: mocks.fire } }));

import DevicesPage from "../../app/account/devices/page";

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  vi.stubGlobal("location", { replace: mocks.leave });
  mocks.getUser.mockResolvedValue({ id: "u1", role: "partner", TOTPenable: true, partner: {} });
  mocks.list.mockResolvedValue([]);
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

const render = () =>
  act(async () =>
    root.render(
      React.createElement(QueryClientProvider, { client: new QueryClient() }, React.createElement(DevicesPage)),
    ),
  );

it("sends a signed-out visitor away without calling the API or showing an error", async () => {
  mocks.token = undefined;
  await render();
  expect(mocks.leave).toHaveBeenCalledWith("https://home.oxyclick.com");
  expect(mocks.list).not.toHaveBeenCalled();
  expect(mocks.getUser).not.toHaveBeenCalled();
  expect(mocks.fire).not.toHaveBeenCalled();
  expect(host.textContent).not.toContain("Trusted Devices");
});

it("lists the devices of a signed-in user", async () => {
  mocks.token = "t";
  await render();
  expect(mocks.leave).not.toHaveBeenCalled();
  expect(host.textContent).toContain("No trusted devices yet.");
});
