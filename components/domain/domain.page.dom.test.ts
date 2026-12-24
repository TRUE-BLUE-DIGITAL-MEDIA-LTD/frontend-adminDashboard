// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import React from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const act = (React as any).act as (cb: () => unknown) => Promise<void>;

const mocks = vi.hoisted(() => ({ role: "admin", domains: vi.fn(), partners: vi.fn() }));

vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams(window.location.search) }));
vi.mock("../auth/withAuth", () => ({
  default: (Page: any) => () => React.createElement(Page, { user: { role: mocks.role, partner: {} } }),
}));
vi.mock("../../layouts/dashboardLayout", () => ({ default: (p: any) => p.children }));
vi.mock("./listDomain", () => ({ default: () => null }));
vi.mock("./domainLinkAudit", () => ({ default: () => null }));
vi.mock("../forms/domains/domainCreate", () => ({ default: () => null }));
vi.mock("../../services/admin/partner", () => ({ GetPartnerByMangegerService: mocks.partners }));
vi.mock("../../react-query", () => ({
  useGetDomainsByPage: mocks.domains,
  useRepublishAllLanders: () => ({}),
  useRunSpeedSweep: () => ({}),
}));

import DomainPage from "../../app/domain/page";

const partner = (id: string, name: string) => ({ id, name, responsibilityOnPartner: [] });
let host: HTMLDivElement;
let root: Root;
let client: QueryClient;

beforeEach(() => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  mocks.role = "admin";
  mocks.domains.mockReturnValue({ isSuccess: true, data: { domains: [], totalPages: 1, totalDomain: 2 } });
  mocks.partners.mockResolvedValue([partner("p1", "First"), partner("p2", "Second")]);
  client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity, refetchOnMount: false } } });
  host = document.createElement("div");
  document.body.appendChild(host);
});
afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  vi.clearAllMocks();
});

const open = async (url: string) => {
  window.history.replaceState(null, "", url);
  root = createRoot(host);
  await act(async () =>
    root.render(React.createElement(QueryClientProvider, { client }, React.createElement(DomainPage))),
  );
  await act(() => new Promise((done) => setTimeout(done, 0)));
};
const picker = () => host.querySelector('[role="combobox"]')!.textContent;
const askedFor = () => mocks.domains.mock.lastCall![0].partnerId;

it("keeps the partner of the URL on the first load and again when the partner list is cached", async () => {
  await open("/domain?partnerId=p2");
  expect(picker()).toContain("Second");
  await act(async () => root.unmount());

  mocks.domains.mockClear();
  await open("/domain?partnerId=p2");
  expect(mocks.partners).toHaveBeenCalledTimes(1);
  expect(picker()).toContain("Second");
  expect(mocks.domains.mock.calls.every(([input]) => input.partnerId === "p2")).toBe(true);
  expect(window.location.search).toBe("?partnerId=p2");
});

it("falls back to See All without a partner or with an unknown one", async () => {
  await open("/domain?partnerId=gone");
  expect(askedFor()).toBe("all");
  expect(window.location.search).toBe("?partnerId=all");
});

it("holds a partner user to their own partner", async () => {
  mocks.role = "partner";
  await open("/domain?partnerId=p2");
  expect(askedFor()).toBe("p1");
});
