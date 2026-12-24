"use client";

import { type QueryClient, useQueryClient } from "@tanstack/react-query";
import { useParams, usePathname, useRouter, useSearchParams } from "next/navigation";
import { parseCookies } from "nookies";
import { type ComponentType, Suspense, useEffect, useState } from "react";
import { userKeys } from "../../react-query/user";
import {
  type AuthOptions,
  type AuthPageProps,
  type GuestOptions,
  type LoadResult,
  type RotaOptions,
  type RotaPageProps,
  checkGuest,
  checkRota,
  checkUser,
} from "../../utils/auth/guard";
import SpinLoading from "../loadings/spinLoading";

/** What a loader can read about the current URL, as it was when the page opened. */
export type LoadContext = {
  token: string | undefined;
  pathname: string;
  params: Record<string, string | string[] | undefined>;
  searchParams: URLSearchParams;
  queryClient: QueryClient;
};
export type PageLoader<P> = (context: LoadContext) => Promise<LoadResult<P>>;

type GateState<P> = { status: "loading" } | { status: "error" } | { status: "ready"; props: P };

function PageLoading() {
  return (
    <div
      aria-label="Loading"
      className="flex min-h-[100dvh] w-full items-center justify-center bg-surface"
    >
      <SpinLoading />
    </div>
  );
}

function PageError({ onRetry }: { onRetry: () => void }) {
  return (
    <div
      role="alert"
      className="flex min-h-[100dvh] w-full flex-col items-center justify-center gap-4 bg-surface px-4 text-center font-Poppins text-sm text-fg"
    >
      <p>Could not load this page. Please try again.</p>
      <button
        type="button"
        onClick={onRetry}
        className="min-h-11 rounded-full border border-line-strong px-6 py-2 font-semibold transition hover:bg-hover"
      >
        Retry
      </button>
    </div>
  );
}

function Gate<P extends object>({ Page, load }: { Page: ComponentType<P>; load: PageLoader<P> }) {
  const router = useRouter();
  const pathname = usePathname() ?? "";
  const params = useParams() ?? {};
  const search = useSearchParams()?.toString() ?? "";
  const queryClient = useQueryClient();
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<GateState<P>>({ status: "loading" });

  // Once per visit, like getServerSideProps: a later query-string change does not check again.
  useEffect(() => {
    let active = true;
    const token = parseCookies().access_token || undefined;
    const searchParams = new URLSearchParams(search);
    load({ token, pathname, params, searchParams, queryClient }).then(
      (result) => {
        if (!active) return;
        if ("props" in result) {
          setState({ status: "ready", props: result.props });
          return;
        }
        // The loader stays up until the browser has left this page.
        if (/^https?:/.test(result.redirect)) window.location.replace(result.redirect);
        else router.replace(result.redirect);
      },
      (err) => {
        console.log(err);
        if (active) setState({ status: "error" });
      },
    );
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempt]);

  if (state.status === "ready") return <Page {...state.props} />;
  if (state.status === "error") {
    const retry = () => {
      setState({ status: "loading" });
      setAttempt((n) => n + 1);
    };
    return <PageError onRetry={retry} />;
  }
  return <PageLoading />;
}

/** Client version of getServerSideProps, for a page whose loading fits none of the withAuth rules. */
export function withLoader<P extends object>(Page: ComponentType<P>, load: PageLoader<P>) {
  return function LoadedPage() {
    return (
      <Suspense fallback={<PageLoading />}>
        <Gate Page={Page} load={load} />
      </Suspense>
    );
  };
}

/** For a public page that reads useSearchParams: Suspense only, no session check. */
export function withSuspense(Page: ComponentType) {
  return function SuspendedPage() {
    return (
      <Suspense fallback={<PageLoading />}>
        <Page />
      </Suspense>
    );
  };
}

/**
 * Shows a page only after its session rules pass. This is for UX; the API decides permissions.
 *
 *   export default withAuth(Page);                                  // { user }
 *   export default withAuth(Page, { canView: (u) => u.role === "admin" });
 *   export default withAuth(Page, { rota: "manager" });             // { user, me }
 *   export default withAuth(Page, { guestOnly: true });             // no props
 */
export default function withAuth(Page: ComponentType<RotaPageProps>, options: RotaOptions): ComponentType;
export default function withAuth(Page: ComponentType<{}>, options: GuestOptions): ComponentType;
export default function withAuth(Page: ComponentType<AuthPageProps>, options?: AuthOptions): ComponentType;
export default function withAuth(
  Page: ComponentType<any>,
  options: AuthOptions | RotaOptions | GuestOptions = {},
): ComponentType {
  return withLoader<object>(Page, async ({ token, pathname, queryClient }) => {
    if ("guestOnly" in options) return checkGuest(token);
    const result =
      "rota" in options ? await checkRota(token, options.rota) : await checkUser(token, pathname, options);
    // Layout and page hooks read these keys, so they start with the answer just fetched.
    if ("props" in result) {
      queryClient.setQueryData(userKeys.get, result.props.user);
      const me = "me" in result.props ? (result.props as RotaPageProps).me : null;
      if (me) queryClient.setQueryData(["rota", "me"], me);
    }
    return result;
  });
}
