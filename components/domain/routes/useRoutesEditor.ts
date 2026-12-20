import { useQuery, useQueryClient, UseQueryResult } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import Swal from "sweetalert2";
import type { UnmatchedPathMode } from "../../../models";
import type { ResponseGetDomainService } from "../../../services/admin/domain";
import {
  GetAllLandingPageService,
  RemoveDomainNameFromLandingPageService,
  UpdateLandingPageService,
} from "../../../services/admin/landingPage";
import type { UnassignedLandingPage } from "./routeDialog";
import {
  DEFAULT_UNMATCHED_PATH_MODE,
  getRoutesBlockingMessage,
  groupLandingPagesIntoRoutes,
  normalizeRoute,
  removeLandingPages,
  RouteLandingPage,
  toRouteLandingPages,
  toUnmatchedPathMode,
  toUpdateLandingPages,
  UpdateLandingPageRoute,
} from "./routeModel";
import type { UnlinkRequest } from "./routesSection";

const UNASSIGNED_KEY = "unassigned-landing-pages";
/** The list endpoint pages by 200; 5 pages is 1000 no-domain landing pages. */
const MAX_LIST_PAGES = 5;

/**
 * Landing pages with no domain, newest first, optionally narrowed by a name
 * search. The API filters ("withoutDomain"); rows that still carry a domain
 * (an API that does not know the flag yet) are dropped here.
 */
export async function fetchUnassignedLandingPages(
  search: string,
): Promise<UnassignedLandingPage[]> {
  const query = { searchField: search, withoutDomain: true };
  const found: UnassignedLandingPage[] = [];
  let totalPages = 1;
  for (let page = 1; page <= Math.min(totalPages, MAX_LIST_PAGES); page++) {
    const list = await GetAllLandingPageService({ page, query });
    totalPages = list.totalPages;
    for (const row of list.landingPages)
      if (!row.domain) found.push({ id: row.id, name: row.name });
  }
  return found;
}

/** What "Save Changes" sends for the routes, once the picked pages are linked. */
export type RoutesSavePayload = {
  landingPages: UpdateLandingPageRoute[];
  unmatchedPathMode: UnmatchedPathMode;
};

type UseRoutesEditorInput = {
  domainId: string;
  domainName: string;
  getDomain: UseQueryResult<ResponseGetDomainService, Error>;
  /** Called whenever something that republishes the site was sent. */
  onPublishRequested: () => void;
};

/**
 * Local state of the domain page's Routes section. Edits stay local until
 * "Save Changes"; only removing a landing page from the domain is immediate,
 * exactly as before.
 */
export function useRoutesEditor({
  domainId,
  domainName,
  getDomain,
  onPublishRequested,
}: UseRoutesEditorInput) {
  const queryClient = useQueryClient();
  const [landingPages, setLandingPagesState] = useState<RouteLandingPage[]>([]);
  const [unmatchedPathMode, setUnmatchedPathModeState] =
    useState<UnmatchedPathMode>(DEFAULT_UNMATCHED_PATH_MODE);
  // While there are unsaved edits a background refetch must not wipe them.
  const dirtyRef = useRef(false);

  useEffect(() => {
    dirtyRef.current = false;
  }, [domainId]);

  useEffect(() => {
    const data = getDomain.data;
    if (!data || dirtyRef.current) return;
    setLandingPagesState(toRouteLandingPages(data.landingPages ?? []));
    setUnmatchedPathModeState(
      toUnmatchedPathMode(
        data.unmatchedPathMode ?? data.domain?.unmatchedPathMode,
      ),
    );
  }, [getDomain.data]);

  // Picker: fetched only once a dialog has opened; search is debounced.
  const [pickerUsed, setPickerUsed] = useState(false);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => setSearch(searchInput.trim()), 400);
    return () => clearTimeout(timer);
  }, [searchInput]);
  const unassigned = useQuery({
    queryKey: [UNASSIGNED_KEY, search],
    queryFn: () => fetchUnassignedLandingPages(search),
    enabled: pickerUsed,
  });

  const setLandingPages = (next: RouteLandingPage[]) => {
    dirtyRef.current = true;
    setLandingPagesState(next);
  };
  const setUnmatchedPathMode = (mode: UnmatchedPathMode) => {
    dirtyRef.current = true;
    setUnmatchedPathModeState(mode);
  };

  const unlink = async ({ landingPages: targets, routePath }: UnlinkRequest) => {
    const persisted = targets.filter((landingPage) => !landingPage.pending);
    const dropLocally = (ids: string[]) =>
      setLandingPagesState((prev) => removeLandingPages(prev, ids));

    // Not linked to the domain yet: nothing to undo on the server.
    if (persisted.length === 0) {
      dropLocally(targets.map((landingPage) => landingPage.id));
      return;
    }

    const confirm = await Swal.fire({
      title: "Are you sure?",
      text: routePath
        ? `Delete the route ${domainName}${routePath}? Its ${persisted.length} landing page(s) will be removed from this domain right away.`
        : "To Remove This Landing Page From The Domain",
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#3085d6",
      cancelButtonColor: "#d33",
      confirmButtonText: "Yes, delete it!",
    });
    if (!confirm.isConfirmed) return;

    const removed: string[] = [];
    try {
      for (const landingPage of persisted) {
        await RemoveDomainNameFromLandingPageService({
          landingPageId: landingPage.id,
        });
        removed.push(landingPage.id);
      }
      dropLocally(targets.map((landingPage) => landingPage.id));
      Swal.fire(
        "Deleted!",
        routePath
          ? "The route was deleted and its landing pages unlinked from this domain"
          : "The landing page has been unlinked from this domain",
        "success",
      );
    } catch (err: any) {
      console.log(err);
      dropLocally(removed);
      Swal.fire({
        title: "Error!",
        text: err?.message?.toString(),
        icon: "error",
      });
    }
    if (removed.length > 0) {
      onPublishRequested();
      queryClient.invalidateQueries({ queryKey: [UNASSIGNED_KEY] });
      if (!dirtyRef.current) await getDomain.refetch();
    }
  };

  /**
   * Links the landing pages picked from "no domain" to this domain with the
   * existing landing-page update. Run before the domain update, which then
   * sets their match type and percent. The route goes with the link itself,
   * so a page never sits on the home route if the domain update then fails.
   */
  const assignPending = async () => {
    for (const landingPage of landingPages) {
      if (!landingPage.pending) continue;
      const route = normalizeRoute(landingPage.route);
      await UpdateLandingPageService({
        query: { id: landingPage.id },
        // Home needs no route: the API puts a newly linked page there.
        body: route === null ? { domainId } : { domainId, route },
      });
      setLandingPagesState((prev) =>
        prev.map((item) =>
          item.id === landingPage.id ? { ...item, pending: false } : item,
        ),
      );
    }
  };

  /** Call after a successful domain update, before refetching the domain. */
  const markSaved = () => {
    dirtyRef.current = false;
    queryClient.invalidateQueries({ queryKey: [UNASSIGNED_KEY] });
  };

  const blockingMessage = getRoutesBlockingMessage(
    groupLandingPagesIntoRoutes(landingPages),
  );

  /**
   * The whole "Save Changes" sequence for routes: refuse while a route is not
   * valid (nothing is sent), link the picked no-domain pages, then hand the
   * routes of every page, the just-linked ones included, to the domain update.
   */
  const save = async (
    updateDomain: (payload: RoutesSavePayload) => Promise<unknown>,
  ) => {
    if (blockingMessage) throw new Error(blockingMessage);
    await assignPending();
    await updateDomain({
      landingPages: toUpdateLandingPages(landingPages),
      unmatchedPathMode,
    });
    markSaved();
  };

  return {
    landingPages,
    setLandingPages,
    unmatchedPathMode,
    setUnmatchedPathMode,
    unlink,
    save,
    blockingMessage,
    unassigned: unassigned.data ?? [],
    unassignedLoading: unassigned.isFetching,
    searchUnassigned: (value: string) => {
      setPickerUsed(true);
      setSearchInput(value);
    },
  };
}
