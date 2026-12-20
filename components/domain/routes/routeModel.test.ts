import { describe, expect, it } from "vitest";
import {
  describeRouteTargets,
  displayRoutePath,
  getRoutesBlockingMessage,
  groupLandingPagesIntoRoutes,
  isCanonicalRoute,
  isRouteTotalValid,
  normalizeRoute,
  placeLandingPage,
  removeLandingPages,
  RouteLandingPage,
  routeStatus,
  routeTotalPercent,
  setLandingPagePercent,
  setRouteWildcard,
  toRouteLandingPages,
  toUnmatchedPathMode,
  toUpdateLandingPages,
  validateRoutePath,
} from "./routeModel";

const lp = (over: Partial<RouteLandingPage> & { id: string }): RouteLandingPage => ({
  name: over.id,
  percent: 100,
  route: null,
  routeWildcard: false,
  ...over,
});

describe("normalizeRoute", () => {
  it("stores the home route as null", () => {
    for (const raw of [null, undefined, "", "   ", "/", "//"])
      expect(normalizeRoute(raw)).toBeNull();
  });

  it("keeps a canonical route unchanged", () => {
    expect(normalizeRoute("/home")).toBe("/home");
    expect(normalizeRoute("/promo/summer")).toBe("/promo/summer");
  });

  it("reads a legacy value without a leading slash as a path", () => {
    expect(normalizeRoute("promo")).toBe("/promo");
    expect(normalizeRoute("profile/oxy")).toBe("/profile/oxy");
  });

  it("drops trailing slashes, empty segments and outer whitespace", () => {
    expect(normalizeRoute("/home/")).toBe("/home");
    expect(normalizeRoute(" /promo//summer/ ")).toBe("/promo/summer");
  });
});

describe("isCanonicalRoute", () => {
  it("accepts letters, numbers, - and _ in segments", () => {
    expect(isCanonicalRoute("/home")).toBe(true);
    expect(isCanonicalRoute("/Promo_1/summer-sale")).toBe(true);
  });

  it("rejects the home path, missing or trailing slashes and other characters", () => {
    for (const route of ["/", "home", "/home/", "/a//b", "/a b", "/a.html", "/ä", ""])
      expect(isCanonicalRoute(route)).toBe(false);
  });
});

describe("validateRoutePath", () => {
  it("returns the canonical route for a valid path", () => {
    expect(validateRoutePath("/home")).toEqual({ route: "/home", error: null });
    expect(validateRoutePath(" /promo/summer/ ")).toEqual({
      route: "/promo/summer",
      error: null,
    });
  });

  it("asks for a path when empty", () => {
    expect(validateRoutePath("  ").error).toMatch(/Enter a path/);
  });

  it("requires a leading slash", () => {
    expect(validateRoutePath("home").error).toMatch(/starts with "\/"/);
  });

  it("rejects characters outside letters, numbers, - and _", () => {
    for (const path of ["/a b", "/a.html", "/a?b=1", "/promo/*", "/ä"])
      expect(validateRoutePath(path).error).toMatch(/letters, numbers/);
  });

  it("rejects empty segments", () => {
    expect(validateRoutePath("/a//b").error).toMatch(/\/\//);
  });

  it("refuses to add the home route again", () => {
    expect(validateRoutePath("/").error).toMatch(/home route/);
  });

  it("refuses paths the lander app can never serve, like the API does", () => {
    for (const path of ["/_next", "/_next/x", "/404", "/500", "/_app", "/_document", "/_error"])
      expect(validateRoutePath(path).error).toMatch(/reserved/);
    expect(validateRoutePath("/promo/_next").error).toBeNull();
    expect(validateRoutePath("/404/sale").error).toBeNull();
    expect(validateRoutePath("/next").error).toBeNull();
  });

  it("caps a path at 255 characters, like the API does", () => {
    expect(validateRoutePath(`/${"a".repeat(254)}`).error).toBeNull();
    expect(validateRoutePath(`/${"a".repeat(255)}`).error).toMatch(/at most 255/);
  });

  it("refuses a path that already has a route, ignoring a trailing slash", () => {
    expect(validateRoutePath("/promo/", ["/", "/promo"]).error).toMatch(
      /already has a route/,
    );
    expect(validateRoutePath("/promo2", ["/", "/promo"]).error).toBeNull();
  });
});

describe("groupLandingPagesIntoRoutes", () => {
  it("always has the home route, first, even with no landing pages", () => {
    const groups = groupLandingPagesIntoRoutes([]);
    expect(groups).toHaveLength(1);
    expect(groups[0]).toMatchObject({ route: null, path: "/", isHome: true, landingPages: [] });
  });

  it("groups by path, keeping first-seen order after home", () => {
    const groups = groupLandingPagesIntoRoutes([
      lp({ id: "a", route: "/promo" }),
      lp({ id: "b" }),
      lp({ id: "c", route: "/home" }),
      lp({ id: "d", route: "/promo" }),
    ]);
    expect(groups.map((g) => g.path)).toEqual(["/", "/promo", "/home"]);
    expect(groups[1].landingPages.map((p) => p.id)).toEqual(["a", "d"]);
    expect(groups[0].landingPages.map((p) => p.id)).toEqual(["b"]);
  });

  it("treats legacy and differently-written routes as the same path", () => {
    const groups = groupLandingPagesIntoRoutes([
      lp({ id: "a", route: "promo" }),
      lp({ id: "b", route: "/promo/" }),
      lp({ id: "c", route: "/" }),
      lp({ id: "d", route: "" }),
    ]);
    expect(groups.map((g) => g.path)).toEqual(["/", "/promo"]);
    expect(groups[0].landingPages).toHaveLength(2);
    expect(groups[1].landingPages).toHaveLength(2);
  });

  it("makes a route a wildcard when any of its pages is, never the home route", () => {
    const groups = groupLandingPagesIntoRoutes([
      lp({ id: "a", route: "/promo", routeWildcard: false }),
      lp({ id: "b", route: "/promo", routeWildcard: true }),
      lp({ id: "c", route: null, routeWildcard: true }),
      lp({ id: "d", route: "/home" }),
    ]);
    expect(groups.map((g) => [g.path, g.wildcard])).toEqual([
      ["/", false],
      ["/promo", true],
      ["/home", false],
    ]);
    expect(displayRoutePath(groups[1])).toBe("/promo/*");
    expect(displayRoutePath(groups[0])).toBe("/");
    expect(displayRoutePath(groups[2])).toBe("/home");
  });
});

describe("per-route totals", () => {
  const groups = groupLandingPagesIntoRoutes([
    lp({ id: "a", percent: 60 }),
    lp({ id: "b", percent: 40 }),
    lp({ id: "c", route: "/promo", percent: 50 }),
    lp({ id: "d", route: "/promo", percent: 30 }),
    lp({ id: "e", route: "/home", percent: 100 }),
  ]);
  const [home, promo, single] = groups;

  it("totals each route on its own, not the whole domain", () => {
    expect(groups.map(routeTotalPercent)).toEqual([100, 80, 100]);
    expect(groups.map(isRouteTotalValid)).toEqual([true, false, true]);
  });

  it("counts an emptied percent box (NaN) as 0 and rounds floats", () => {
    const [g] = groupLandingPagesIntoRoutes([
      lp({ id: "a", percent: NaN }),
      lp({ id: "b", percent: 33.333 }),
      lp({ id: "c", percent: 33.333 }),
    ]);
    expect(routeTotalPercent(g)).toBe(66.67);
  });

  it("labels each state", () => {
    expect(routeStatus(home)).toEqual({ kind: "ab", label: "A/B test" });
    expect(routeStatus(promo)).toEqual({
      kind: "invalid",
      label: "Total 80% — must be 100%",
    });
    expect(routeStatus(single)).toEqual({ kind: "live", label: "Live" });
    expect(routeStatus(groupLandingPagesIntoRoutes([])[0])).toEqual({
      kind: "empty",
      label: "No landing page",
    });
  });

  it("summarises the targets", () => {
    expect(describeRouteTargets(home)).toBe("2 landing pages · split 60% / 40%");
    expect(describeRouteTargets(single)).toBe("e");
    expect(describeRouteTargets(groupLandingPagesIntoRoutes([])[0])).toBe(
      "No landing page yet",
    );
  });

  it("blocks saving while any route is off 100%, naming the routes", () => {
    const message = getRoutesBlockingMessage(groups);
    expect(message).toContain("/promo (80%)");
    expect(message).not.toContain("/home");
  });

  it("allows saving when every route totals 100 and home may be empty", () => {
    expect(
      getRoutesBlockingMessage(
        groupLandingPagesIntoRoutes([lp({ id: "a", route: "/home" })]),
      ),
    ).toBeNull();
  });

  it("blocks saving a stored path the API would reject", () => {
    expect(
      getRoutesBlockingMessage(
        groupLandingPagesIntoRoutes([lp({ id: "a", route: "/a.html" })]),
      ),
    ).toContain("/a.html is not valid");
  });
});

describe("payload and edits", () => {
  it("reads API landing pages, normalising legacy routes and missing fields", () => {
    expect(
      toRouteLandingPages([
        { id: "a", name: "A", percent: 100 },
        { id: "b", name: "B", percent: 100, route: "promo", routeWildcard: true },
        { id: "c", name: "C", percent: 0, route: "/", routeWildcard: true },
      ]),
    ).toEqual([
      { id: "a", name: "A", percent: 100, route: null, routeWildcard: false },
      { id: "b", name: "B", percent: 100, route: "/promo", routeWildcard: true },
      { id: "c", name: "C", percent: 0, route: null, routeWildcard: false },
    ]);
  });

  it("sends canonical routes and one routeWildcard per route", () => {
    expect(
      toUpdateLandingPages([
        lp({ id: "a", route: "promo", percent: 70, routeWildcard: true }),
        lp({ id: "b", route: "/promo/", percent: 30, routeWildcard: false }),
        lp({ id: "c", route: "/", percent: NaN, pending: true }),
      ]),
    ).toEqual([
      { id: "c", percent: 0, route: null, routeWildcard: false },
      { id: "a", percent: 70, route: "/promo", routeWildcard: true },
      { id: "b", percent: 30, route: "/promo", routeWildcard: true },
    ]);
  });

  it("changes one percent", () => {
    const next = setLandingPagePercent([lp({ id: "a" }), lp({ id: "b" })], "b", 25);
    expect(next.map((p) => p.percent)).toEqual([100, 25]);
  });

  it("removes landing pages", () => {
    expect(
      removeLandingPages([lp({ id: "a" }), lp({ id: "b" }), lp({ id: "c" })], ["a", "c"]).map(
        (p) => p.id,
      ),
    ).toEqual(["b"]);
  });

  it("switches the whole route's match type but never the home route", () => {
    const pages = [lp({ id: "a", route: "/promo" }), lp({ id: "b", route: "promo" }), lp({ id: "c" })];
    expect(setRouteWildcard(pages, "/promo", true).map((p) => p.routeWildcard)).toEqual([
      true,
      true,
      false,
    ]);
    expect(setRouteWildcard(pages, null, true)).toBe(pages);
  });

  it("adds a no-domain page to a new route at 100%, pending", () => {
    const next = placeLandingPage([lp({ id: "a" })], { id: "n", name: "New" }, "/promo", true);
    expect(next[1]).toEqual({
      id: "n",
      name: "New",
      percent: 100,
      route: "/promo",
      routeWildcard: true,
      pending: true,
    });
  });

  it("adds to an existing route at 0% and inherits its match type", () => {
    const next = placeLandingPage(
      [lp({ id: "a", route: "/promo", routeWildcard: true })],
      { id: "n", name: "New" },
      "/promo",
      false,
    );
    expect(next[1]).toMatchObject({ percent: 0, routeWildcard: true, pending: true });
  });

  it("moves a page already on the domain without marking it pending", () => {
    const next = placeLandingPage(
      [lp({ id: "a", percent: 60 }), lp({ id: "b", percent: 40 })],
      { id: "b" },
      "/home",
      false,
    );
    expect(next).toEqual([
      lp({ id: "a", percent: 60 }),
      { id: "b", name: "b", percent: 100, route: "/home", routeWildcard: false },
    ]);
    expect(getRoutesBlockingMessage(groupLandingPagesIntoRoutes(next))).toContain("/ (60%)");
  });

  it("keeps a moved pending page pending and never makes home a wildcard", () => {
    const next = placeLandingPage(
      [lp({ id: "n", route: "/promo", pending: true })],
      { id: "n" },
      null,
      true,
    );
    expect(next).toEqual([
      { id: "n", name: "n", percent: 100, route: null, routeWildcard: false, pending: true },
    ]);
  });
});

describe("toUnmatchedPathMode", () => {
  it("keeps known modes and defaults everything else to not_found", () => {
    expect(toUnmatchedPathMode("home")).toBe("home");
    expect(toUnmatchedPathMode("redirect_home")).toBe("redirect_home");
    expect(toUnmatchedPathMode("not_found")).toBe("not_found");
    for (const value of [null, undefined, "", "other"])
      expect(toUnmatchedPathMode(value)).toBe("not_found");
  });
});

describe("getRoutesBlockingMessage: rules mirrored from the API", () => {
  const message = (pages: RouteLandingPage[]) =>
    getRoutesBlockingMessage(groupLandingPagesIntoRoutes(pages));

  it("blocks a reserved path that is already stored", () => {
    expect(message([lp({ id: "a", route: "/_next/x" })])).toContain("/_next/x cannot be saved");
    expect(message([lp({ id: "a", route: "/404" })])).toContain("reserved");
  });

  it("blocks a path longer than 255 characters", () => {
    expect(message([lp({ id: "a", route: `/${"a".repeat(255)}` })])).toContain("at most 255");
  });

  it("blocks a percent outside 0 to 100 even when the route totals 100", () => {
    const pages = [
      lp({ id: "a", route: "/promo", percent: 150 }),
      lp({ id: "b", route: "/promo", percent: -50 }),
    ];
    expect(isRouteTotalValid(groupLandingPagesIntoRoutes(pages)[1])).toBe(true);
    expect(message(pages)).toContain("between 0% and 100%");
    expect(message(pages)).toContain("/promo");
  });

  it("accepts the boundaries 0 and 100", () => {
    expect(
      message([lp({ id: "a", percent: 100 }), lp({ id: "b", percent: 0 })]),
    ).toBeNull();
  });
});
