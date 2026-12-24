import Link from "next/link";
import React from "react";
import {
  MdAdd,
  MdArrowForward,
  MdChevronRight,
  MdDeleteOutline,
  MdOpenInNew,
} from "react-icons/md";
import {
  describeRouteTargets,
  displayRoutePath,
  RouteGroup,
  RouteLandingPage,
  routeStatus,
  RouteStatusKind,
} from "./routeModel";

export const ROUTE_SPLIT_COLORS = [
  "#00ABE4",
  "#c084fc",
  "#4ade80",
  "#fbbf24",
  "#f87171",
];

const STATUS_CLASS: Record<RouteStatusKind, string> = {
  live: "bg-green-500/15 text-green-700 dark:text-green-400",
  ab: "bg-green-500/15 text-green-700 dark:text-green-400",
  invalid: "bg-red-500/15 text-red-700 dark:text-red-400",
  empty: "bg-panel text-fg-muted",
};

const GHOST =
  "flex min-h-10 items-center gap-1 rounded-full px-3 py-1.5 text-sm text-fg-muted transition hover:bg-hover hover:text-fg";
const GHOST_DANGER =
  "flex min-h-10 items-center gap-1 rounded-full px-3 py-1.5 text-sm text-fg-muted transition hover:bg-red-500/10 hover:text-red-600 dark:hover:text-red-400";

type RouteRowProps = {
  group: RouteGroup;
  domainName: string;
  open: boolean;
  onToggle: () => void;
  onPercentChange: (landingPageId: string, percent: number) => void;
  onRemoveLandingPage: (landingPage: RouteLandingPage) => void;
  onAddLandingPage: () => void;
  onWildcardChange: (wildcard: boolean) => void;
  onDeleteRoute: () => void;
};

function RouteRow({
  group,
  domainName,
  open,
  onToggle,
  onPercentChange,
  onRemoveLandingPage,
  onAddLandingPage,
  onWildcardChange,
  onDeleteRoute,
}: RouteRowProps) {
  const status = routeStatus(group);
  const shownPath = displayRoutePath(group);
  const bodyId = `route-body-${group.path}`;

  return (
    <li
      data-route={group.path}
      className="overflow-hidden rounded-xl border bg-panel-raised"
    >
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        aria-controls={bodyId}
        className="flex w-full flex-wrap items-center gap-3 px-3 py-3.5 text-left sm:px-4 transition hover:bg-hover"
      >
        <MdChevronRight
          className={`shrink-0 text-lg text-fg-subtle transition-transform ${
            open ? "rotate-90" : ""
          }`}
        />
        <span className="max-w-full truncate rounded-lg border border-line-strong bg-surface px-2.5 py-1 font-mono text-sm">
          <span className="text-fg-subtle">{domainName}</span>
          <span data-testid="route-path" className="font-medium text-cyan-800 dark:text-icon-color">
            {shownPath}
          </span>
        </span>
        {group.isHome && (
          <span className="rounded-full bg-panel px-3 py-1 text-xs font-semibold text-fg-muted">
            Home
          </span>
        )}
        <MdArrowForward className="shrink-0 text-fg-subtle" />
        <span
          data-testid="route-targets"
          className={`min-w-[8rem] flex-1 truncate text-sm sm:min-w-0 ${
            group.landingPages.length === 0 ? "text-fg-muted" : "text-fg"
          }`}
        >
          {describeRouteTargets(group)}
        </span>
        <span
          data-testid="route-status"
          className={`rounded-full px-3 py-1 text-xs font-semibold ${STATUS_CLASS[status.kind]}`}
        >
          {status.label}
        </span>
      </button>

      {open && (
        <div id={bodyId} className="border-t bg-panel p-3 sm:p-4">
          {group.landingPages.length > 0 && (
            <div className="mb-3 flex h-2 overflow-hidden rounded-full bg-surface">
              {group.landingPages.map((landingPage, index) => (
                <span
                  key={landingPage.id}
                  className="block h-full"
                  style={{
                    width: `${Math.max(0, Number.isFinite(landingPage.percent) ? landingPage.percent : 0)}%`,
                    background:
                      ROUTE_SPLIT_COLORS[index % ROUTE_SPLIT_COLORS.length],
                  }}
                />
              ))}
            </div>
          )}

          {group.landingPages.length === 0 && (
            <p className="py-2 text-sm text-fg-muted">
              No landing page on this route yet, so visitors see &quot;This
              domain has no landing page&quot; here.
            </p>
          )}

          <ul>
            {group.landingPages.map((landingPage, index) => (
              <li
                key={landingPage.id}
                data-landing-page={landingPage.id}
                className="flex flex-wrap items-center gap-3 border-b border-dashed py-2.5 last:border-b-0"
              >
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-sm"
                  style={{
                    background:
                      ROUTE_SPLIT_COLORS[index % ROUTE_SPLIT_COLORS.length],
                  }}
                />
                <span className="flex min-w-[70%] flex-1 items-center gap-2 sm:min-w-0">
                  <span className="truncate font-medium text-blue-600 dark:text-blue-400">
                    {landingPage.name || "Untitled"}
                  </span>
                  {landingPage.pending && (
                    <span className="shrink-0 rounded-md border px-1.5 text-[11px] text-fg-subtle">
                      added on save
                    </span>
                  )}
                </span>
                <label className="flex items-center overflow-hidden rounded-lg border border-line-strong bg-surface focus-within:border-main-color">
                  <span className="sr-only">
                    Traffic percent for {landingPage.name || "landing page"}
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step="any"
                    value={
                      Number.isFinite(landingPage.percent)
                        ? landingPage.percent
                        : ""
                    }
                    onChange={(e) =>
                      onPercentChange(
                        landingPage.id,
                        e.target.value === "" ? NaN : Number(e.target.value),
                      )
                    }
                    className="min-h-10 w-16 border-0 bg-transparent px-2 py-1.5 text-right text-fg outline-none"
                  />
                  <span className="pr-2.5 text-fg-subtle">%</span>
                </label>
                <Link
                  target="_blank"
                  href={`/landingpage/${landingPage.id}`}
                  className={GHOST}
                >
                  Edit page <MdOpenInNew />
                </Link>
                <button
                  type="button"
                  onClick={() => onRemoveLandingPage(landingPage)}
                  className={GHOST_DANGER}
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={onAddLandingPage}
              className="flex min-h-10 items-center gap-1 rounded-full border border-line-strong px-3.5 py-1.5 text-sm font-medium text-fg transition hover:bg-hover"
            >
              <MdAdd />
              {group.landingPages.length === 0
                ? "Add landing page"
                : "Add landing page to split traffic"}
            </button>
            <span className="flex flex-wrap items-center gap-1">
              {!group.isHome && (
                <label className="flex max-w-full items-center gap-2 pr-2 text-sm text-fg-muted">
                  Match
                  <select
                    aria-label={`Match type for ${group.path}`}
                    value={group.wildcard ? "wildcard" : "exact"}
                    onChange={(e) =>
                      onWildcardChange(e.target.value === "wildcard")
                    }
                    className="min-h-10 min-w-0 max-w-full rounded-lg border border-line-strong bg-surface px-2 py-1.5 text-fg outline-none focus:border-main-color"
                  >
                    <option value="exact">Exact path</option>
                    <option value="wildcard">Path and everything under it</option>
                  </select>
                </label>
              )}
              {domainName && (
                <a
                  target="_blank"
                  rel="noreferrer"
                  href={`https://${domainName}${group.isHome ? "" : group.path}`}
                  className={GHOST}
                >
                  Open URL <MdOpenInNew />
                </a>
              )}
              {!group.isHome && (
                <button
                  type="button"
                  onClick={onDeleteRoute}
                  className={GHOST_DANGER}
                >
                  <MdDeleteOutline /> Delete route
                </button>
              )}
            </span>
          </div>
        </div>
      )}
    </li>
  );
}

export default RouteRow;
