// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import React, { StrictMode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const act = (React as any).act as (cb: () => unknown) => Promise<void>;

const mocks = vi.hoisted(() => ({
  token: "t" as string | undefined,
  getUser: vi.fn(),
  getPayslips: vi.fn(),
  replace: vi.fn(),
  search: "",
}));

vi.mock("nookies", () => ({ parseCookies: () => (mocks.token ? { access_token: mocks.token } : {}) }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: mocks.replace }),
  usePathname: () => "/payslip/2026-12-14T17%3A00%3A00.000Z",
  useParams: () => ({ recordDate: "2026-12-14T17%3A00%3A00.000Z" }),
  useSearchParams: () => new URLSearchParams(mocks.search),
}));
vi.mock("next/image", () => ({
  default: ({ src, alt }: { src: string; alt: string }) => React.createElement("img", { src, alt }),
}));
vi.mock("../../services/admin/payslip", () => ({
  GetAllPayslipByMonthsService: mocks.getPayslips,
}));
vi.mock("../../services/admin/user", () => ({ GetUser: mocks.getUser }));
vi.mock("../../services/rota/staff", () => ({ GetRotaMeService: vi.fn() }));

import PayslipPage from "../../app/payslip/[recordDate]/page";

const payslip = {
  id: "p1",
  name: "Somchai",
  recordDate: "2026-12-14T17:00:00.000Z",
  startDate: "2024-01-01T00:00:00.000Z",
  salary: 1000,
  bonus: 0,
  tax: 0,
  socialSecurity: 0,
  deductions: [],
};

let host: HTMLDivElement;
let root: Root;
let print: ReturnType<typeof vi.fn>;
let logoLoaded: boolean;

beforeEach(() => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  vi.spyOn(console, "log").mockImplementation(() => {});
  logoLoaded = true;
  vi.spyOn(HTMLImageElement.prototype, "complete", "get").mockImplementation(() => logoLoaded);
  // Rows must already be in the document when printing starts.
  print = vi.fn(() => expect(host.textContent).toContain("Somchai"));
  window.print = print as unknown as () => void;
  mocks.token = "t";
  mocks.getUser.mockReset().mockResolvedValue({ id: "u1", role: "admin", TOTPenable: true, partner: {} });
  mocks.search = "consultingFee=500&companySocialSecurity=750";
  mocks.getPayslips.mockReset().mockResolvedValue([payslip]);
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(async () => {
  await act(() => root.unmount());
  host.remove();
  vi.restoreAllMocks();
});

const settle = () => act(() => new Promise((done) => setTimeout(done, 0)));

async function open() {
  await act(() =>
    root.render(
      React.createElement(
        StrictMode,
        null,
        React.createElement(
          QueryClientProvider,
          { client: new QueryClient() },
          React.createElement(PayslipPage),
        ),
      ),
    ),
  );
  await settle();
}

describe("payslip page", () => {
  it("sends a signed-out visitor away without asking for payslips", async () => {
    mocks.token = undefined;
    const leave = vi.fn();
    vi.stubGlobal("location", { replace: leave });
    await open();
    vi.unstubAllGlobals();
    expect(leave).toHaveBeenCalledWith("https://home.oxyclick.com");
    expect(mocks.getPayslips).not.toHaveBeenCalled();
    expect(print).not.toHaveBeenCalled();
    expect(host.textContent).not.toContain("Could not load");
  });

  it("loads the month from the decoded route and prints once", async () => {
    await open();
    expect(mocks.getPayslips).toHaveBeenLastCalledWith({ recordDate: "2026-12-14T17:00:00.000Z" });
    expect(host.textContent).toContain("Somchai");
    expect(print).toHaveBeenCalledTimes(1);
  });

  it("waits for the logo before printing", async () => {
    logoLoaded = false;
    await open();
    expect(print).not.toHaveBeenCalled();
    await act(() => {
      host.querySelectorAll("img").forEach((img) => img.dispatchEvent(new Event("load")));
    });
    await settle();
    expect(print).toHaveBeenCalledTimes(1);
  });

  it("says not found for an empty month and does not print", async () => {
    mocks.getPayslips.mockResolvedValue([]);
    await open();
    expect(host.textContent).toContain("Payslips not found for this month.");
    expect(print).not.toHaveBeenCalled();
  });

  it("offers a retry when loading fails and prints only after it works", async () => {
    mocks.getPayslips.mockRejectedValue({ statusCode: 500 });
    await open();
    expect(host.querySelector('[role="alert"]')).not.toBeNull();
    expect(print).not.toHaveBeenCalled();
    mocks.getPayslips.mockResolvedValue([payslip]);
    await act(() => host.querySelector("button")!.click());
    await settle();
    expect(print).toHaveBeenCalledTimes(1);
    expect(mocks.replace).not.toHaveBeenCalled();
  });
});
