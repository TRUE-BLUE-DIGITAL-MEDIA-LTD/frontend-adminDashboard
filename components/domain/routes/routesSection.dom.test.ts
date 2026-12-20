// @vitest-environment jsdom
import React from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { UnmatchedPathMode } from "../../../models";
import type { RouteLandingPage } from "./routeModel";
import RoutesSection, { UnlinkRequest } from "./routesSection";

// react 18.3 exports `act`, but @types/react 18.2 does not declare it yet.
const { act } = React as unknown as { act: (cb: () => unknown) => void };

const lp = (over: Partial<RouteLandingPage> & { id: string }): RouteLandingPage => ({
  name: over.id, percent: 100, route: null, routeWildcard: false, ...over,
});

const SEED: RouteLandingPage[] = [
  lp({ id: "long", name: "Summer long", percent: 60 }),
  lp({ id: "short", name: "Summer short", percent: 40 }),
  lp({ id: "quiz", name: "Quiz funnel", route: "/home" }),
  lp({ id: "wheel", name: "Prize wheel", route: "/promo", percent: 50, routeWildcard: true }),
  lp({ id: "teaser", name: "BF teaser", route: "/promo", percent: 30, routeWildcard: true }),
];

let container: HTMLDivElement;
let root: Root;
let pages: RouteLandingPage[];
let mode: UnmatchedPathMode;
const onUnlink = vi.fn<(request: UnlinkRequest) => void>();
const onSearchUnassigned = vi.fn<(search: string) => void>();

/** Renders the section as a controlled component, like the domain page does. */
function render() {
  act(() => {
    root.render(
      React.createElement(RoutesSection, {
        domainName: "bestdeals.com",
        landingPages: pages,
        onLandingPagesChange: (next) => { pages = next; render(); },
        unmatchedPathMode: mode,
        onUnmatchedPathModeChange: (next) => { mode = next; render(); },
        onUnlink,
        unassigned: [{ id: "free", name: "Newsletter signup" }],
        unassignedLoading: false,
        onSearchUnassigned,
      }),
    );
  });
}

const row = (path: string) =>
  container.querySelector(`[data-route="${path}"]`) as HTMLElement;
const status = (path: string) =>
  row(path).querySelector('[data-testid="route-status"]')?.textContent;
const byText = (scope: ParentNode, text: string) =>
  Array.from(scope.querySelectorAll("button, a")).find((el) =>
    (el.textContent ?? "").includes(text),
  ) as HTMLElement;
const click = (el: Element) => act(() => (el as HTMLElement).click());
const expand = (path: string) => click(row(path).querySelector("button[aria-expanded]")!);

function type(el: HTMLInputElement | HTMLSelectElement, value: string) {
  const proto = el instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
  act(() => {
    Object.getOwnPropertyDescriptor(proto, "value")!.set!.call(el, value);
    el.dispatchEvent(new Event(el instanceof HTMLSelectElement ? "change" : "input", { bubbles: true }));
  });
}

const dialog = () => document.body.querySelector('[role="dialog"]') as HTMLElement | null;

beforeEach(() => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  pages = SEED;
  mode = "not_found";
  onUnlink.mockClear();
  onSearchUnassigned.mockClear();
  render();
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

describe("RoutesSection", () => {
  it("lists one row per path with domain, path, targets and per-route state", () => {
    const paths = Array.from(container.querySelectorAll("[data-route]")).map((el) =>
      el.querySelector('[data-testid="route-path"]')?.textContent,
    );
    expect(paths).toEqual(["/", "/home", "/promo/*"]);
    expect(container.querySelector('[data-testid="routes-count"]')?.textContent).toBe("3");
    expect(row("/").textContent).toContain("bestdeals.com");
    expect(row("/").textContent).toContain("Home");
    expect(row("/").textContent).toContain("2 landing pages · split 60% / 40%");
    expect(row("/home").textContent).toContain("Quiz funnel");
    expect(status("/")).toBe("A/B test");
    expect(status("/home")).toBe("Live");
    expect(status("/promo")).toBe("Total 80% — must be 100%");
  });

  it("always shows the home route, which cannot be deleted", () => {
    pages = [];
    render();
    expect(container.querySelectorAll("[data-route]")).toHaveLength(1);
    expect(status("/")).toBe("No landing page");
    // Home starts expanded.
    expect(byText(row("/"), "Add landing page")).toBeTruthy();
    expect(byText(row("/"), "Delete route")).toBeUndefined();
  });

  it("expands a route and updates its total when a percent changes", () => {
    expect(row("/promo").querySelector("input")).toBeNull();
    expand("/promo");
    const inputs = row("/promo").querySelectorAll<HTMLInputElement>('input[type="number"]');
    expect(Array.from(inputs).map((i) => i.value)).toEqual(["50", "30"]);

    type(inputs[1], "50");
    expect(status("/promo")).toBe("A/B test");
    expect(pages.find((p) => p.id === "teaser")?.percent).toBe(50);
    // Other routes are untouched.
    expect(status("/")).toBe("A/B test");

    type(row("/promo").querySelectorAll<HTMLInputElement>('input[type="number"]')[1], "");
    expect(status("/promo")).toBe("Total 50% — must be 100%");
  });

  it("asks the page to unlink on Remove and on Delete route", () => {
    click(byText(row("/"), "Remove"));
    expect(onUnlink).toHaveBeenLastCalledWith({ landingPages: [SEED[0]] });

    expand("/promo");
    click(byText(row("/promo"), "Delete route"));
    expect(onUnlink).toHaveBeenLastCalledWith({
      landingPages: [SEED[3], SEED[4]],
      routePath: "/promo",
    });
  });

  it("switches a route between exact and wildcard", () => {
    expand("/home");
    type(row("/home").querySelector("select") as HTMLSelectElement, "wildcard");
    expect(row("/home").querySelector('[data-testid="route-path"]')?.textContent).toBe("/home/*");
    expect(pages.find((p) => p.id === "quiz")?.routeWildcard).toBe(true);
  });

  it("changes what any other path does", () => {
    const select = container.querySelector('select[aria-label="Any other path"]') as HTMLSelectElement;
    expect(select.value).toBe("not_found");
    type(select, "redirect_home");
    expect(mode).toBe("redirect_home");
  });

  it("adds a route from the dialog: validates the path, then places the picked page", () => {
    click(byText(container, "Add route"));
    const dlg = dialog()!;
    expect(dlg.textContent).toContain("https://bestdeals.com");
    expect(onSearchUnassigned).toHaveBeenCalledWith("");
    const alert = () => dlg.querySelector('[role="alert"]')?.textContent;
    const pathInput = dlg.querySelector("#route-path") as HTMLInputElement;
    const submit = () => click(byText(dlg.querySelector(".mt-2.flex.justify-end")!, "Add route"));

    submit();
    expect(alert()).toMatch(/Enter a path/);
    type(pathInput, "sale");
    expect(alert()).toMatch(/starts with "\/"/);
    type(pathInput, "/promo");
    expect(alert()).toMatch(/already has a route/);
    // Paths the API refuses are refused here, before anything is saved.
    type(pathInput, "/_next/x");
    expect(alert()).toMatch(/reserved/);
    submit();
    expect(alert()).toMatch(/reserved/);
    expect(pages).toBe(SEED);
    type(pathInput, "/sale");
    expect(alert()).toBe("");
    submit();
    expect(alert()).toBe("Choose a landing page");

    // Offers pages on this domain and pages with no domain.
    const options = Array.from(dlg.querySelectorAll("[data-option]")).map((el) => el.textContent);
    expect(options).toContain("Quiz funnelon /home");
    expect(options).toContain("Newsletter signupno domain");

    click(byText(dlg, "Path and everything under it"));
    click(dlg.querySelector('[data-option="free"]')!);
    submit();

    expect(pages[pages.length - 1]).toEqual({
      id: "free", name: "Newsletter signup", percent: 100,
      route: "/sale", routeWildcard: true, pending: true,
    });
    expect(row("/sale").querySelector('[data-testid="route-path"]')?.textContent).toBe("/sale/*");
    expect(status("/sale")).toBe("Live");
    // The new route opens, showing the page is linked on save.
    expect(row("/sale").textContent).toContain("added on save");
  });

  it("adds a landing page to an existing route at 0% so the split is set by hand", () => {
    expand("/home");
    click(byText(row("/home"), "Add landing page to split traffic"));
    const dlg = dialog()!;
    expect(dlg.querySelector("#route-path")).toBeNull();
    // Pages already on this route are not offered.
    expect(dlg.querySelector('[data-option="quiz"]')).toBeNull();
    click(dlg.querySelector('[data-option="short"]')!);
    click(byText(dlg.querySelector(".mt-2.flex.justify-end")!, "Add landing page"));

    expect(pages.find((p) => p.id === "short")).toMatchObject({ route: "/home", percent: 0 });
    expect(pages.find((p) => p.id === "short")?.pending).toBeUndefined();
    expect(status("/home")).toBe("A/B test");
    // Home lost 40% and must be fixed before saving.
    expect(status("/")).toBe("Total 60% — must be 100%");
  });
});
