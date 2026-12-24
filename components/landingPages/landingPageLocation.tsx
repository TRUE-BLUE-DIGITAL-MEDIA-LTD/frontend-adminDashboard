import Link from "next/link";
import React from "react";
import { MdAltRoute, MdOpenInNew } from "react-icons/md";
import { HOME_PATH, normalizeRoute } from "../domain/routes/routeModel";

type LandingPageLocationProps = {
  /** The domain the landing page is saved on, if any. */
  domain?: { id: string; name: string } | null;
  route?: string | null;
  routeWildcard?: boolean | null;
};

/** "/promo/*", "/promo" or "/" for a stored route. */
export function landingPagePathLabel(
  route: string | null | undefined,
  routeWildcard: boolean | null | undefined,
): string {
  const path = normalizeRoute(route);
  if (path === null) return HOME_PATH;
  return routeWildcard === true ? `${path}/*` : path;
}

/**
 * Read-only "where this page lives". The path is set on the domain page, so
 * the editor only shows it and links there.
 */
function LandingPageLocation({
  domain,
  route,
  routeWildcard,
}: LandingPageLocationProps) {
  return (
    <div
      data-testid="landing-page-location"
      className="flex min-h-14 flex-wrap items-center justify-between gap-2 rounded-md border border-line-strong bg-panel-raised px-3 py-2 text-sm"
    >
      <div className="min-w-0">
        <div className="flex items-center gap-1 text-xs text-fg-muted">
          <MdAltRoute /> Where this page lives
        </div>
        {domain ? (
          <div className="truncate font-mono">
            <span className="text-fg-subtle">{domain.name}</span>
            <span className="font-medium text-cyan-800 dark:text-icon-color">
              {landingPagePathLabel(route, routeWildcard)}
            </span>
          </div>
        ) : (
          <div className="text-fg-muted">
            Not on a domain yet. Add it to a route from a domain page.
          </div>
        )}
      </div>
      {domain && (
        <Link
          href={`/domain/${domain.id}`}
          className="flex shrink-0 items-center gap-1 font-medium max-sm:min-h-10 text-main-color hover:underline"
        >
          Change on domain page <MdOpenInNew />
        </Link>
      )}
    </div>
  );
}

export default LandingPageLocation;
