import React, { useState } from "react";
import { MdAdd, MdAltRoute } from "react-icons/md";
import type { UnmatchedPathMode } from "../../../models";
import RouteDialog, {
  RouteDialogTarget,
  RoutePick,
  UnassignedLandingPage,
} from "./routeDialog";
import {
  groupLandingPagesIntoRoutes,
  HOME_PATH,
  normalizeRoute,
  placeLandingPage,
  RouteGroup,
  RouteLandingPage,
  setLandingPagePercent,
  setRouteWildcard,
  toUnmatchedPathMode,
  UNMATCHED_PATH_OPTIONS,
} from "./routeModel";
import RouteRow from "./routeRow";

export type UnlinkRequest = {
  landingPages: RouteLandingPage[];
  /** Set when a whole route is being deleted. */
  routePath?: string;
};

type RoutesSectionProps = {
  domainName: string;
  landingPages: RouteLandingPage[];
  /** Local edits; nothing is sent until "Save Changes". */
  onLandingPagesChange: (landingPages: RouteLandingPage[]) => void;
  unmatchedPathMode: UnmatchedPathMode;
  onUnmatchedPathModeChange: (mode: UnmatchedPathMode) => void;
  /** Remove landing pages from the domain (confirm + API live in the page). */
  onUnlink: (request: UnlinkRequest) => void;
  unassigned: UnassignedLandingPage[];
  unassignedLoading: boolean;
  onSearchUnassigned: (search: string) => void;
};

function RoutesSection({
  domainName,
  landingPages,
  onLandingPagesChange,
  unmatchedPathMode,
  onUnmatchedPathModeChange,
  onUnlink,
  unassigned,
  unassignedLoading,
  onSearchUnassigned,
}: RoutesSectionProps) {
  const [openPaths, setOpenPaths] = useState<string[]>([HOME_PATH]);
  const [dialog, setDialog] = useState<RouteDialogTarget | null>(null);
  const groups = groupLandingPagesIntoRoutes(landingPages);

  const toggle = (path: string) =>
    setOpenPaths((prev) =>
      prev.includes(path) ? prev.filter((p) => p !== path) : [...prev, path],
    );

  const openDialog = (target: RouteDialogTarget) => {
    onSearchUnassigned("");
    setDialog(target);
  };

  const handlePick = (pick: RoutePick) => {
    onLandingPagesChange(
      placeLandingPage(landingPages, pick.page, pick.route, pick.wildcard),
    );
    const path = normalizeRoute(pick.route) ?? HOME_PATH;
    setOpenPaths((prev) => (prev.includes(path) ? prev : [...prev, path]));
    setDialog(null);
  };

  const renderRow = (group: RouteGroup) => (
    <RouteRow
      key={group.path}
      group={group}
      domainName={domainName}
      open={openPaths.includes(group.path)}
      onToggle={() => toggle(group.path)}
      onPercentChange={(id, percent) =>
        onLandingPagesChange(setLandingPagePercent(landingPages, id, percent))
      }
      onRemoveLandingPage={(landingPage) =>
        onUnlink({ landingPages: [landingPage] })
      }
      onAddLandingPage={() => openDialog({ kind: "add-page", group })}
      onWildcardChange={(wildcard) =>
        onLandingPagesChange(
          setRouteWildcard(landingPages, group.route, wildcard),
        )
      }
      onDeleteRoute={() =>
        onUnlink({ landingPages: group.landingPages, routePath: group.path })
      }
    />
  );

  return (
    <section
      data-testid="routes-section"
      className="rounded-xl border bg-panel p-4 shadow-sm sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-3">
        <h2 className="flex items-center gap-2 text-xl font-semibold text-fg">
          <MdAltRoute className="text-purple-600" /> Routes
          <span
            data-testid="routes-count"
            className="ml-1 flex h-6 min-w-6 items-center justify-center rounded-full bg-purple-500/15 px-1.5 text-xs font-bold text-purple-700 dark:text-purple-400"
          >
            {groups.length}
          </span>
        </h2>
        <button
          type="button"
          onClick={() => openDialog({ kind: "add-route" })}
          className="flex min-h-10 items-center gap-1 rounded-full border border-fg bg-fg px-3.5 py-1.5 text-sm font-medium text-surface transition hover:border-main-color hover:bg-main-color hover:text-white active:scale-95"
        >
          <MdAdd /> Add route
        </button>
      </div>
      <p className="mb-4 mt-3 text-sm text-fg-muted">
        Each route is a URL path on this domain and the landing page(s) it
        shows. Put more than one landing page on a route to split traffic
        between them. Changes go live when you click Save Changes.
      </p>

      <ul className="flex flex-col gap-3.5">{groups.map(renderRow)}</ul>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed border-line-strong px-4 py-3.5">
        <div>
          <p className="font-semibold text-fg">Any other path</p>
          <p className="mt-0.5 text-sm text-fg-muted">
            What a visitor sees when the path matches no route above.
          </p>
        </div>
        <select
          aria-label="Any other path"
          value={unmatchedPathMode}
          onChange={(e) =>
            onUnmatchedPathModeChange(toUnmatchedPathMode(e.target.value))
          }
          className="min-h-10 max-w-full rounded-lg border border-line-strong bg-surface px-3 py-2 text-sm text-fg outline-none focus:border-main-color"
        >
          {UNMATCHED_PATH_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </div>

      <RouteDialog
        target={dialog}
        domainName={domainName}
        landingPages={landingPages}
        unassigned={unassigned}
        unassignedLoading={unassignedLoading}
        onSearchUnassigned={onSearchUnassigned}
        onClose={() => setDialog(null)}
        onSubmit={handlePick}
      />
    </section>
  );
}

export default RoutesSection;
