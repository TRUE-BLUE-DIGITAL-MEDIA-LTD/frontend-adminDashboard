import type { UnmatchedPathMode } from "../../../models";
import {
  isLandingPageDistributionValid,
  sumLandingPagePercent,
} from "../../forms/domains/landingPageDistribution";

/**
 * Pure model behind the domain page's "Routes" section.
 *
 * Storage stays on the landing page (`route`, `routeWildcard`, `percent`); a
 * "route" in the UI is just the landing pages of one domain that share a
 * path. The home route is stored as `null` and is shown as "/".
 */

export const HOME_PATH = "/";
export const DEFAULT_UNMATCHED_PATH_MODE: UnmatchedPathMode = "not_found";

export const UNMATCHED_PATH_OPTIONS: {
  value: UnmatchedPathMode;
  label: string;
}[] = [
  { value: "home", label: "Show the home route ( / )" },
  { value: "not_found", label: 'Show "page not found"' },
  { value: "redirect_home", label: "Redirect to the home route ( / )" },
];

/** Anything the API does not recognise falls back to today's behaviour. */
export function toUnmatchedPathMode(value: unknown): UnmatchedPathMode {
  return value === "home" || value === "redirect_home" || value === "not_found"
    ? value
    : DEFAULT_UNMATCHED_PATH_MODE;
}

export interface RouteLandingPage {
  id: string;
  name?: string;
  percent: number;
  /** Canonical path, or null for the home route. */
  route: string | null;
  routeWildcard: boolean;
  /** Picked in this session and not linked to the domain until saved. */
  pending?: boolean;
}

export interface RouteGroup {
  /** Stored value: null for home, otherwise the canonical path. */
  route: string | null;
  /** Display path: "/" for home, otherwise the canonical path. */
  path: string;
  isHome: boolean;
  wildcard: boolean;
  landingPages: RouteLandingPage[];
}

const CANONICAL_ROUTE = /^(\/[A-Za-z0-9_-]+)+$/;

// The three rules below mirror the admin API (parseRoute in
// servers/server-dashboard/src/lander-publish/lander-route.ts): what passes
// here must pass there, so "Save Changes" never half-saves.
export const ROUTE_MAX_LENGTH = 255;
/** First segments the lander app can never serve a landing page on. */
const RESERVED_FIRST_SEGMENTS = ["_next"];
/** Paths Next answers itself, before the lander app's catch-all page. */
const RESERVED_ROUTES = ["/404", "/500", "/_app", "/_document", "/_error"];

/** True for a canonical route the lander app can never show a page on. */
export function isReservedRoute(route: string): boolean {
  return (
    RESERVED_FIRST_SEGMENTS.includes(route.split("/")[1] ?? "") ||
    RESERVED_ROUTES.includes(route)
  );
}

/**
 * Why a canonical, non-home route cannot be saved, or null when it can.
 * Same order of checks as the API.
 */
export function routeProblem(route: string): string | null {
  if (route.length > ROUTE_MAX_LENGTH)
    return `A path can be at most ${ROUTE_MAX_LENGTH} characters`;
  if (!isCanonicalRoute(route))
    return 'Use letters, numbers, "-" and "_" only';
  if (isReservedRoute(route))
    return `${route} is reserved and cannot show a landing page`;
  return null;
}

/**
 * Canonical form of a stored route: leading slash, no trailing slash, no
 * empty segments. Empty values and "/" are the home route (null). Legacy
 * values without a leading slash ("promo") read as "/promo".
 */
export function normalizeRoute(raw: string | null | undefined): string | null {
  if (typeof raw !== "string") return null;
  const segments = raw
    .trim()
    .split("/")
    .filter((segment) => segment !== "");
  return segments.length === 0 ? null : `/${segments.join("/")}`;
}

/** True for a non-home route made only of [A-Za-z0-9_-] segments. */
export function isCanonicalRoute(route: string): boolean {
  return CANONICAL_ROUTE.test(route);
}

export type PathValidation =
  | { route: string; error: null }
  | { route: null; error: string };

/**
 * Validates what an operator typed into "Add route" and returns the canonical
 * route to store. `existingPaths` are the display paths already on the domain.
 */
export function validateRoutePath(
  input: string,
  existingPaths: string[] = [],
): PathValidation {
  const value = input.trim();
  const fail = (error: string): PathValidation => ({ route: null, error });

  if (value === "") return fail("Enter a path, for example /home");
  if (!value.startsWith("/"))
    return fail('A path starts with "/", for example /home');
  if (/[^A-Za-z0-9_\-/]/.test(value))
    return fail('Use letters, numbers, "-" and "_" only');
  if (value.includes("//"))
    return fail('A path cannot contain "//"');

  const route = normalizeRoute(value);
  if (route === null)
    return fail(
      "The home route ( / ) already exists — open it to change its landing pages",
    );
  const problem = routeProblem(route);
  if (problem) return fail(problem);
  if (existingPaths.some((path) => normalizeRoute(path) === route))
    return fail(
      "This path already has a route — open it to change its landing pages",
    );
  return { route, error: null };
}

/**
 * Groups a domain's landing pages by path. The home route always exists and
 * comes first; the others keep the order they first appear in.
 */
export function groupLandingPagesIntoRoutes(
  landingPages: RouteLandingPage[],
): RouteGroup[] {
  const home: RouteGroup = {
    route: null,
    path: HOME_PATH,
    isHome: true,
    wildcard: false,
    landingPages: [],
  };
  const byRoute = new Map<string, RouteGroup>();

  for (const landingPage of landingPages) {
    const route = normalizeRoute(landingPage.route);
    if (route === null) {
      home.landingPages.push(landingPage);
      continue;
    }
    let group = byRoute.get(route);
    if (!group) {
      group = {
        route,
        path: route,
        isHome: false,
        wildcard: false,
        landingPages: [],
      };
      byRoute.set(route, group);
    }
    // One route has one match type; a single wildcard page (legacy mixed
    // data) makes the whole route a wildcard.
    if (landingPage.routeWildcard === true) group.wildcard = true;
    group.landingPages.push(landingPage);
  }
  return [home, ...Array.from(byRoute.values())];
}

/** "/promo/*" for a wildcard route, otherwise the path itself. */
export function displayRoutePath(
  group: Pick<RouteGroup, "path" | "isHome" | "wildcard">,
): string {
  return group.wildcard && !group.isHome ? `${group.path}/*` : group.path;
}

/** Sum of a route's percents, rounded to 2 decimals for display. */
export function routeTotalPercent(group: RouteGroup): number {
  return Math.round(sumLandingPagePercent(group.landingPages) * 100) / 100;
}

/** A route is valid when it is empty or its landing pages total 100%. */
export function isRouteTotalValid(group: RouteGroup): boolean {
  return isLandingPageDistributionValid(group.landingPages);
}

export type RouteStatusKind = "empty" | "live" | "ab" | "invalid";

export function routeStatus(group: RouteGroup): {
  kind: RouteStatusKind;
  label: string;
} {
  if (group.landingPages.length === 0)
    return { kind: "empty", label: "No landing page" };
  if (!isRouteTotalValid(group))
    return {
      kind: "invalid",
      label: `Total ${routeTotalPercent(group)}% — must be 100%`,
    };
  return group.landingPages.length > 1
    ? { kind: "ab", label: "A/B test" }
    : { kind: "live", label: "Live" };
}

const shownPercent = (percent: number) =>
  Number.isFinite(percent) ? percent : 0;

/** One-line summary of what a route shows, for the collapsed row. */
export function describeRouteTargets(group: RouteGroup): string {
  const { landingPages } = group;
  if (landingPages.length === 0) return "No landing page yet";
  if (landingPages.length === 1) return landingPages[0].name || "Untitled";
  const split = landingPages
    .map((landingPage) => `${shownPercent(landingPage.percent)}%`)
    .join(" / ");
  return `${landingPages.length} landing pages · split ${split}`;
}

/**
 * Why "Save Changes" must be refused, or null when every route can be saved.
 */
export function getRoutesBlockingMessage(groups: RouteGroup[]): string | null {
  for (const group of groups) {
    if (group.isHome) continue;
    if (!isCanonicalRoute(group.path))
      return `The path ${group.path} is not valid: use letters, numbers, "-" and "_" only. Delete that route and add it again.`;
    const problem = routeProblem(group.path);
    if (problem)
      return `The path ${group.path} cannot be saved: ${problem}. Delete that route and add it again.`;
  }

  // A 150 / -50 split totals 100 but the API refuses each of its percents.
  const outOfRange = groups.find((group) =>
    group.landingPages.some(
      (landingPage) =>
        shownPercent(landingPage.percent) < 0 ||
        shownPercent(landingPage.percent) > 100,
    ),
  );
  if (outOfRange)
    return `Each landing page's share must be between 0% and 100%. Fix: ${displayRoutePath(outOfRange)}`;

  const invalid = groups.filter((group) => !isRouteTotalValid(group));
  if (invalid.length === 0) return null;
  const list = invalid
    .map((group) => `${displayRoutePath(group)} (${routeTotalPercent(group)}%)`)
    .join(", ");
  return `Each route's landing pages must total 100%. Fix: ${list}`;
}

export interface UpdateLandingPageRoute {
  id: string;
  percent: number;
  route: string | null;
  routeWildcard: boolean;
}

/**
 * The `landingPages` body of the domain update: canonical route, and the same
 * routeWildcard for every landing page of one route.
 */
export function toUpdateLandingPages(
  landingPages: RouteLandingPage[],
): UpdateLandingPageRoute[] {
  return groupLandingPagesIntoRoutes(landingPages).flatMap((group) =>
    group.landingPages.map((landingPage) => ({
      id: landingPage.id,
      percent: shownPercent(landingPage.percent),
      route: group.route,
      routeWildcard: group.wildcard,
    })),
  );
}

/** Reads the API's landing pages into the editable shape. */
export function toRouteLandingPages(
  landingPages: {
    id: string;
    name?: string;
    percent: number;
    route?: string | null;
    routeWildcard?: boolean | null;
  }[],
): RouteLandingPage[] {
  return landingPages.map((landingPage) => {
    const route = normalizeRoute(landingPage.route);
    return {
      id: landingPage.id,
      name: landingPage.name,
      percent: landingPage.percent,
      route,
      routeWildcard: route !== null && landingPage.routeWildcard === true,
    };
  });
}

export function setLandingPagePercent(
  landingPages: RouteLandingPage[],
  id: string,
  percent: number,
): RouteLandingPage[] {
  return landingPages.map((landingPage) =>
    landingPage.id === id ? { ...landingPage, percent } : landingPage,
  );
}

export function removeLandingPages(
  landingPages: RouteLandingPage[],
  ids: string[],
): RouteLandingPage[] {
  return landingPages.filter((landingPage) => !ids.includes(landingPage.id));
}

/** Switches a whole route between exact and wildcard matching. */
export function setRouteWildcard(
  landingPages: RouteLandingPage[],
  route: string | null,
  wildcard: boolean,
): RouteLandingPage[] {
  const target = normalizeRoute(route);
  if (target === null) return landingPages;
  return landingPages.map((landingPage) =>
    normalizeRoute(landingPage.route) === target
      ? { ...landingPage, routeWildcard: wildcard }
      : landingPage,
  );
}

/**
 * Puts a landing page on a route. A page already on the domain is moved (its
 * old route loses it); a page with no domain is added as `pending`. The first
 * page of a route takes 100%, later ones start at 0% so the operator sets the
 * split. An existing route keeps its own match type.
 */
export function placeLandingPage(
  landingPages: RouteLandingPage[],
  page: { id: string; name?: string },
  route: string | null,
  wildcard: boolean,
): RouteLandingPage[] {
  const target = normalizeRoute(route);
  const existing = landingPages.find((item) => item.id === page.id);
  const others = landingPages.filter((item) => item.id !== page.id);
  const siblings = others.filter(
    (item) => normalizeRoute(item.route) === target,
  );
  const routeWildcard =
    target === null
      ? false
      : siblings.length > 0
        ? siblings.some((item) => item.routeWildcard)
        : wildcard;
  return [
    ...others,
    {
      id: page.id,
      name: existing?.name ?? page.name,
      percent: siblings.length === 0 ? 100 : 0,
      route: target,
      routeWildcard,
      ...(existing ? existing.pending && { pending: true } : { pending: true }),
    },
  ];
}
