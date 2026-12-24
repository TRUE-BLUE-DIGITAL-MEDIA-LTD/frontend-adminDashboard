import { Dialog } from "../../ui/dialog";
import React, { useState } from "react";
import { MdSearch } from "react-icons/md";
import {
  displayRoutePath,
  groupLandingPagesIntoRoutes,
  RouteGroup,
  RouteLandingPage,
  validateRoutePath,
} from "./routeModel";

/** A landing page with no domain, offered by the picker. */
export interface UnassignedLandingPage {
  id: string;
  name: string;
}

export interface RoutePick {
  route: string | null;
  wildcard: boolean;
  page: { id: string; name?: string };
}

export type RouteDialogTarget =
  | { kind: "add-route" }
  | { kind: "add-page"; group: RouteGroup };

type RouteDialogProps = {
  /** null keeps the dialog closed. */
  target: RouteDialogTarget | null;
  domainName: string;
  landingPages: RouteLandingPage[];
  unassigned: UnassignedLandingPage[];
  unassignedLoading: boolean;
  onSearchUnassigned: (search: string) => void;
  onClose: () => void;
  onSubmit: (pick: RoutePick) => void;
};

const FIELD_LABEL = "mb-1 mt-4 block font-medium text-fg";
const HINT = "mb-2 text-xs text-fg-muted";
const MATCH_OPTIONS = [
  { wildcard: false, title: "Exact path", example: "/promo" },
  { wildcard: true, title: "Path and everything under it", example: "/promo/*" },
];

function RouteDialog(props: RouteDialogProps) {
  const { target, onClose } = props;
  return (
    <Dialog open={target !== null} onClose={onClose} fullWidth maxWidth="sm">
      {target && <RouteDialogBody {...props} target={target} />}
    </Dialog>
  );
}

function RouteDialogBody({
  target,
  domainName,
  landingPages,
  unassigned,
  unassignedLoading,
  onSearchUnassigned,
  onClose,
  onSubmit,
}: RouteDialogProps & { target: RouteDialogTarget }) {
  const [path, setPath] = useState("");
  const [wildcard, setWildcard] = useState(false);
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [error, setError] = useState("");

  const groups = groupLandingPagesIntoRoutes(landingPages);
  const isAddRoute = target.kind === "add-route";
  const targetRoute = isAddRoute ? undefined : target.group.route;
  const needle = search.trim().toLowerCase();

  // Pages already on this domain can be moved here; pages with no domain are
  // linked to the domain when the operator saves.
  const onDomain = groups.flatMap((group) =>
    group.route === targetRoute
      ? []
      : group.landingPages.map((landingPage) => ({
          id: landingPage.id,
          name: landingPage.name || "Untitled",
          badge: landingPage.pending
            ? `added on save · ${displayRoutePath(group)}`
            : `on ${displayRoutePath(group)}`,
        })),
  );
  const knownIds = new Set(landingPages.map((landingPage) => landingPage.id));
  const options = [
    ...onDomain,
    ...unassigned
      .filter((landingPage) => !knownIds.has(landingPage.id))
      .map((landingPage) => ({
        id: landingPage.id,
        name: landingPage.name || "Untitled",
        badge: "no domain",
      })),
  ].filter((option) => option.name.toLowerCase().includes(needle));

  const pathCheck = isAddRoute
    ? validateRoutePath(
        path,
        groups.map((group) => group.path),
      )
    : null;
  // Show format problems while typing, but not "Enter a path" on an empty box.
  const liveError =
    pathCheck && pathCheck.error && path.trim() !== "" ? pathCheck.error : "";

  const handleSubmit = () => {
    if (pathCheck && pathCheck.error) return setError(pathCheck.error);
    const page = options.find((option) => option.id === selectedId);
    if (!page) return setError("Choose a landing page");
    onSubmit({
      route: pathCheck ? pathCheck.route : target.kind === "add-page" ? target.group.route : null,
      wildcard: isAddRoute ? wildcard : false,
      page: { id: page.id, name: page.name },
    });
  };

  return (
    <div className="bg-panel p-4 font-Poppins sm:p-6 text-sm text-fg">
      <h3 className="text-xl font-semibold text-fg">
        {isAddRoute ? "Add route" : "Add landing page"}
      </h3>
      <p className="mt-1 text-fg-muted">
        {isAddRoute
          ? "Choose a path and the landing page to show there."
          : `Choose a landing page to share traffic on ${domainName}${displayRoutePath(target.group)}.`}
      </p>

      {isAddRoute && (
        <>
          <label htmlFor="route-path" className={FIELD_LABEL}>
            Path
          </label>
          <p className={HINT}>The URL visitors will open.</p>
          <div className="flex overflow-hidden rounded-lg border border-line-strong bg-surface font-mono focus-within:border-main-color">
            <span className="max-w-[55%] truncate border-r bg-panel-raised px-2.5 py-2 text-fg-subtle">
              https://{domainName}
            </span>
            <input
              id="route-path"
              autoFocus
              value={path}
              placeholder="/home"
              onChange={(e) => {
                setPath(e.target.value);
                setError("");
              }}
              className="min-h-10 min-w-0 flex-1 border-0 bg-transparent px-2.5 py-2 text-fg outline-none"
            />
          </div>

          <span className={FIELD_LABEL}>Match</span>
          <div className="flex gap-2" role="radiogroup" aria-label="Match">
            {MATCH_OPTIONS.map((option) => (
              <button
                key={option.title}
                type="button"
                role="radio"
                aria-checked={wildcard === option.wildcard}
                onClick={() => setWildcard(option.wildcard)}
                className={`min-w-0 flex-1 rounded-lg border px-3 py-2.5 text-left transition ${
                  wildcard === option.wildcard
                    ? "border-main-color bg-main-color/10"
                    : "border-line-strong bg-surface hover:bg-hover"
                }`}
              >
                {option.title}
                <small className="mt-0.5 block font-mono text-fg-muted">
                  {option.example}
                </small>
              </button>
            ))}
          </div>
        </>
      )}

      <label htmlFor="route-landing-page-search" className={FIELD_LABEL}>
        Landing page
      </label>
      <p className={HINT}>
        {isAddRoute
          ? "You can add more landing pages to this route afterwards to split traffic."
          : "It starts at 0% — set the split after adding it."}{" "}
        Pages already on this domain are moved; pages with no domain are linked
        to it when you save.
      </p>
      <div className="flex items-center gap-2 rounded-lg border border-line-strong bg-surface px-2.5 focus-within:border-main-color">
        <MdSearch className="text-fg-subtle" />
        <input
          id="route-landing-page-search"
          value={search}
          placeholder="Search landing pages"
          onChange={(e) => {
            setSearch(e.target.value);
            onSearchUnassigned(e.target.value);
          }}
          className="min-h-10 min-w-0 flex-1 border-0 bg-transparent py-2 text-fg outline-none"
        />
      </div>
      <ul
        role="listbox"
        aria-label="Landing page"
        className="mt-2 max-h-56 overflow-y-auto rounded-lg border"
      >
        {options.map((option) => (
          <li key={option.id} role="presentation">
            <button
              type="button"
              role="option"
              aria-selected={selectedId === option.id}
              data-option={option.id}
              onClick={() => {
                setSelectedId(option.id);
                setError("");
              }}
              className={`flex min-h-10 w-full items-center justify-between gap-3 px-3 py-2 text-left transition ${
                selectedId === option.id ? "bg-main-color/10" : "hover:bg-hover"
              }`}
            >
              <span className="min-w-0 truncate">{option.name}</span>
              <span className="shrink-0 rounded-md border px-1.5 text-[11px] text-fg-subtle">
                {option.badge}
              </span>
            </button>
          </li>
        ))}
        {options.length === 0 && (
          <li className="px-3 py-4 text-center text-fg-muted">
            {unassignedLoading
              ? "Loading landing pages…"
              : "No landing page available. Create one, or free one from another domain."}
          </li>
        )}
      </ul>

      <p
        role="alert"
        className="mt-2 min-h-[18px] text-xs text-red-600 dark:text-red-400"
      >
        {error || liveError}
      </p>
      <div className="mt-2 flex justify-end gap-2.5">
        <button
          type="button"
          onClick={onClose}
          className="min-h-10 rounded-full border border-line-strong px-4 py-1.5 font-medium text-fg transition hover:bg-hover"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={handleSubmit}
          className="min-h-10 rounded-full border border-fg bg-fg px-4 py-1.5 font-medium text-surface transition hover:border-main-color hover:bg-main-color hover:text-white"
        >
          {isAddRoute ? "Add route" : "Add landing page"}
        </button>
      </div>
    </div>
  );
}

export default RouteDialog;
