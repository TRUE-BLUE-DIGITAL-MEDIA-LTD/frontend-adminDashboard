// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import React from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const services = vi.hoisted(() => ({
  GetAllLandingPageService: vi.fn(),
  RemoveDomainNameFromLandingPageService: vi.fn(),
  UpdateLandingPageService: vi.fn(),
}));
const swal = vi.hoisted(() => ({ fire: vi.fn() }));
vi.mock("../../../services/admin/landingPage", () => services);
vi.mock("../../ui/swal", () => ({ default: swal }));

import { placeLandingPage, setLandingPagePercent } from "./routeModel";
import {
  fetchUnassignedLandingPages,
  RoutesSavePayload,
  useRoutesEditor,
} from "./useRoutesEditor";

// react 18.3 exports `act`, but @types/react 18.2 does not declare it yet.
const { act } = React as unknown as {
  act: (cb: () => unknown) => Promise<void>;
};

type Editor = ReturnType<typeof useRoutesEditor>;

const domainData = (landingPages: unknown[], unmatchedPathMode?: string) => ({
  domain: { id: "d1", name: "bestdeals.com" },
  landingPages,
  unmatchedPathMode,
});
const SEED = [
  { id: "home", name: "Home", percent: 100, route: null },
  { id: "a", name: "A", percent: 50, route: "promo", routeWildcard: true },
  { id: "b", name: "B", percent: 50, route: "/promo", routeWildcard: true },
];

let container: HTMLDivElement;
let root: Root;
let editor: Editor;
let data: unknown;
const refetch = vi.fn(async () => undefined);
const onPublishRequested = vi.fn();
const calls: string[] = [];

function Harness() {
  editor = useRoutesEditor({
    domainId: "d1",
    domainName: "bestdeals.com",
    getDomain: { data, refetch } as never,
    onPublishRequested,
  });
  return null;
}

/** (Re)renders the hook with the current `data`, like a (re)fetch would. */
async function render() {
  await act(() => root.render(React.createElement(Wrapper)));
}
let client: QueryClient;
function Wrapper() {
  return React.createElement(
    QueryClientProvider,
    { client },
    React.createElement(Harness),
  );
}
const ids = () => editor.landingPages.map((landingPage) => landingPage.id);
const page = (id: string) =>
  editor.landingPages.find((landingPage) => landingPage.id === id)!;

beforeEach(async () => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  vi.clearAllMocks();
  calls.length = 0;
  services.UpdateLandingPageService.mockImplementation(async ({ query }) => {
    calls.push(`assign:${query.id}`);
  });
  services.RemoveDomainNameFromLandingPageService.mockImplementation(
    async ({ landingPageId }) => {
      calls.push(`remove:${landingPageId}`);
    },
  );
  services.GetAllLandingPageService.mockResolvedValue({
    landingPages: [],
    totalPages: 1,
    currentPage: 1,
  });
  swal.fire.mockResolvedValue({ isConfirmed: true });
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  data = domainData(SEED, "redirect_home");
  await render();
});
afterEach(async () => {
  await act(() => root.unmount());
  container.remove();
  client.clear();
});

describe("fetchUnassignedLandingPages", () => {
  it("asks the API for no-domain pages and always sends a search field", async () => {
    await fetchUnassignedLandingPages("");
    expect(services.GetAllLandingPageService).toHaveBeenCalledWith({
      page: 1,
      query: { searchField: "", withoutDomain: true },
    });
    await fetchUnassignedLandingPages("promo");
    expect(services.GetAllLandingPageService).toHaveBeenLastCalledWith({
      page: 1,
      query: { searchField: "promo", withoutDomain: true },
    });
  });

  it("drops rows that still carry a domain (API without the filter)", async () => {
    services.GetAllLandingPageService.mockResolvedValue({
      landingPages: [
        { id: "free", name: "Free" },
        { id: "taken", name: "Taken", domain: { id: "d9" } },
        { id: "nulled", name: "Nulled", domain: null },
      ],
      totalPages: 1,
    });
    expect(await fetchUnassignedLandingPages("")).toEqual([
      { id: "free", name: "Free" },
      { id: "nulled", name: "Nulled" },
    ]);
  });

  it("reads every page of the list, up to 5", async () => {
    services.GetAllLandingPageService.mockImplementation(async ({ page }) => ({
      landingPages: [{ id: `p${page}`, name: `P${page}` }],
      totalPages: 9,
    }));
    const found = await fetchUnassignedLandingPages("");
    expect(found.map((row) => row.id)).toEqual(["p1", "p2", "p3", "p4", "p5"]);
    expect(services.GetAllLandingPageService).toHaveBeenCalledTimes(5);
  });
});

describe("useRoutesEditor", () => {
  it("loads the domain's landing pages in canonical form", () => {
    expect(ids()).toEqual(["home", "a", "b"]);
    expect(page("a").route).toBe("/promo");
    expect(page("a").routeWildcard).toBe(true);
    expect(editor.unmatchedPathMode).toBe("redirect_home");
    expect(editor.blockingMessage).toBeNull();
  });

  it("takes a refetch while there are no unsaved edits", async () => {
    data = domainData([{ id: "only", name: "Only", percent: 100, route: null }]);
    await render();
    expect(ids()).toEqual(["only"]);
    expect(editor.unmatchedPathMode).toBe("not_found");
  });

  it("does not let a background refetch wipe unsaved edits", async () => {
    await act(() =>
      editor.setLandingPages(setLandingPagePercent(editor.landingPages, "a", 70)),
    );
    await act(() => editor.setUnmatchedPathMode("home"));
    data = domainData(SEED, "redirect_home");
    await render();
    expect(page("a").percent).toBe(70);
    expect(editor.unmatchedPathMode).toBe("home");
  });

  describe("save", () => {
    const updateDomain = vi.fn(async (payload: RoutesSavePayload) => {
      calls.push("update-domain");
      return payload;
    });
    beforeEach(() => updateDomain.mockClear());

    const pickFree = () =>
      act(() =>
        editor.setLandingPages(
          placeLandingPage(editor.landingPages, { id: "free", name: "Free" }, "/new", false),
        ),
      );

    it("links picked no-domain pages first, then updates the domain with them", async () => {
      await pickFree();
      expect(page("free").pending).toBe(true);

      await act(() => editor.save(updateDomain));

      expect(calls).toEqual(["assign:free", "update-domain"]);
      expect(services.UpdateLandingPageService).toHaveBeenCalledWith({
        query: { id: "free" },
        body: { domainId: "d1", route: "/new" },
      });
      const payload = updateDomain.mock.calls[0][0];
      expect(payload.unmatchedPathMode).toBe("redirect_home");
      expect(payload.landingPages).toContainEqual({
        id: "free", percent: 100, route: "/new", routeWildcard: false,
      });
      expect(payload.landingPages).toContainEqual({
        id: "a", percent: 50, route: "/promo", routeWildcard: true,
      });
      expect(page("free").pending).toBe(false);
    });

    it("links a page picked for the home route without a route", async () => {
      await act(() =>
        editor.setLandingPages(
          placeLandingPage(editor.landingPages, { id: "free" }, null, false),
        ),
      );
      expect(editor.blockingMessage).toBeNull();
      await act(() => editor.save(updateDomain));
      expect(services.UpdateLandingPageService).toHaveBeenCalledWith({
        query: { id: "free" },
        body: { domainId: "d1" },
      });
    });

    it("links nothing when every page is already on the domain", async () => {
      await act(() => editor.save(updateDomain));
      expect(calls).toEqual(["update-domain"]);
    });

    it("takes the refetched domain again after a successful save", async () => {
      await act(() =>
        editor.setLandingPages(setLandingPagePercent(editor.landingPages, "a", 50)),
      );
      await act(() => editor.save(updateDomain));
      data = domainData([{ id: "only", name: "Only", percent: 100, route: null }]);
      await render();
      expect(ids()).toEqual(["only"]);
    });

    it("sends nothing while a route does not total 100%", async () => {
      await pickFree();
      await act(() =>
        editor.setLandingPages(setLandingPagePercent(editor.landingPages, "a", 20)),
      );
      expect(editor.blockingMessage).toContain("/promo/* (70%)");
      await expect(editor.save(updateDomain)).rejects.toThrow(/must total 100%/);
      expect(calls).toEqual([]);
    });

    it("sends nothing for a path or percent the API would refuse", async () => {
      await act(() =>
        editor.setLandingPages(
          placeLandingPage(editor.landingPages, { id: "free" }, "/_next/x", false),
        ),
      );
      await expect(editor.save(updateDomain)).rejects.toThrow(/reserved/);
      expect(calls).toEqual([]);
    });

    it("keeps the edits and does not relink a page when the domain update fails", async () => {
      await pickFree();
      updateDomain.mockRejectedValueOnce(new Error("Route /new totals 90%"));
      let error: unknown;
      await act(async () => {
        error = await editor.save(updateDomain).catch((err) => err);
      });
      expect((error as Error).message).toBe("Route /new totals 90%");
      expect(page("free").pending).toBe(false);

      // Still dirty: a refetch must not drop the page the operator placed.
      data = domainData(SEED, "redirect_home");
      await render();
      expect(ids()).toContain("free");

      calls.length = 0;
      await act(() => editor.save(updateDomain));
      expect(calls).toEqual(["update-domain"]);
    });

    it("stops before the domain update when linking a page fails", async () => {
      await pickFree();
      services.UpdateLandingPageService.mockRejectedValueOnce(new Error("nope"));
      let error: unknown;
      await act(async () => {
        error = await editor.save(updateDomain).catch((err) => err);
      });
      expect((error as Error).message).toBe("nope");
      expect(updateDomain).not.toHaveBeenCalled();
      expect(page("free").pending).toBe(true);
    });
  });

  describe("unlink", () => {
    const targets = (...list: string[]) => list.map(page);

    it("drops a page that was never linked without asking or calling the API", async () => {
      await act(() =>
        editor.setLandingPages(
          placeLandingPage(editor.landingPages, { id: "free" }, "/new", false),
        ),
      );
      await act(() => editor.unlink({ landingPages: targets("free") }));
      expect(ids()).not.toContain("free");
      expect(swal.fire).not.toHaveBeenCalled();
      expect(calls).toEqual([]);
    });

    it("does nothing when the operator cancels", async () => {
      swal.fire.mockResolvedValueOnce({ isConfirmed: false });
      await act(() => editor.unlink({ landingPages: targets("a") }));
      expect(calls).toEqual([]);
      expect(ids()).toContain("a");
    });

    it("removes the pages from the domain, republishes and refetches", async () => {
      await act(() =>
        editor.unlink({ landingPages: targets("a", "b"), routePath: "/promo" }),
      );
      expect(calls).toEqual(["remove:a", "remove:b"]);
      expect(ids()).toEqual(["home"]);
      expect(onPublishRequested).toHaveBeenCalledTimes(1);
      expect(refetch).toHaveBeenCalledTimes(1);
    });

    it("does not refetch over unsaved edits", async () => {
      await act(() =>
        editor.setLandingPages(setLandingPagePercent(editor.landingPages, "home", 90)),
      );
      await act(() => editor.unlink({ landingPages: targets("a") }));
      expect(calls).toEqual(["remove:a"]);
      expect(refetch).not.toHaveBeenCalled();
      expect(page("home").percent).toBe(90);
      expect(onPublishRequested).toHaveBeenCalledTimes(1);
    });

    it("keeps the pages that could not be removed when one fails", async () => {
      services.RemoveDomainNameFromLandingPageService.mockImplementationOnce(
        async () => { calls.push("remove:a"); },
      ).mockRejectedValueOnce(new Error("boom"));
      await act(() =>
        editor.unlink({ landingPages: targets("a", "b"), routePath: "/promo" }),
      );
      expect(ids()).toEqual(["home", "b"]);
      expect(swal.fire).toHaveBeenLastCalledWith({
        title: "Error!",
        text: "boom",
        icon: "error",
      });
      // One page did leave the domain, so the site is republished.
      expect(onPublishRequested).toHaveBeenCalledTimes(1);
    });

    it("republishes nothing when the first removal fails", async () => {
      services.RemoveDomainNameFromLandingPageService.mockRejectedValueOnce(new Error("boom"));
      await act(() => editor.unlink({ landingPages: targets("a") }));
      expect(ids()).toContain("a");
      expect(onPublishRequested).not.toHaveBeenCalled();
      expect(refetch).not.toHaveBeenCalled();
    });
  });
});
