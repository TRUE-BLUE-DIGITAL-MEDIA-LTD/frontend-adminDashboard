import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import moment from "moment";
import { GetServerSideProps, GetServerSidePropsContext } from "next";
import Link from "next/link";
import { parseCookies } from "nookies";
import { useEffect, useState } from "react";
import { FiClock, FiExternalLink, FiSave } from "react-icons/fi";
import Swal from "../../components/ui/swal";
import ContentField from "../../components/site-content/ContentFields";
import {
  Path,
  PublishState,
  humanize,
  publishState,
  setIn,
} from "../../components/site-content/fields";
import DashboardLayout from "../../layouts/dashboardLayout";
import { User } from "../../models";
import {
  GetSiteContentService,
  GetSiteDeployService,
  ListSiteContentVersionsService,
  RestoreSiteContentService,
  SaveSiteContentResponse,
  SaveSiteContentService,
} from "../../services/admin/site-content";
import { GetUser } from "../../services/admin/user";

type Content = Record<string, unknown>;

const POLL_MS = 5000;

const publishChip: Record<Exclude<PublishState, "idle">, { label: string; className: string }> = {
  publishing: {
    label: "Publishing… usually a minute or two",
    className: "border-amber-500/30 bg-amber-500/10 text-amber-300",
  },
  live: {
    label: "Live on the site",
    className: "border-emerald-500/30 bg-emerald-500/10 text-emerald-300",
  },
  failed: {
    label: "Site build failed, the previous version is still live",
    className: "border-rose-500/30 bg-rose-500/10 text-rose-300",
  },
};

const errorText = (err: any): string =>
  Array.isArray(err?.message)
    ? err.message.join("\n")
    : (err?.message?.toString() ?? "Something went wrong");

function SiteContentEditor({ user, siteKey }: { user: User; siteKey: string }) {
  const queryClient = useQueryClient();
  // Never refetched in the background: a refetch would replace unsaved edits.
  const loaded = useQuery({
    queryKey: ["site-content", siteKey],
    queryFn: () => GetSiteContentService(siteKey),
    staleTime: Infinity,
    gcTime: 0,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    retry: false,
  });

  // `saved` is what the server has; `content` is what is on screen.
  const [saved, setSaved] = useState<{ content: Content; updatedAt: string | null; updatedBy: string | null } | null>(null);
  const [content, setContent] = useState<Content | null>(null);
  const [tab, setTab] = useState("");
  const [publishedAt, setPublishedAt] = useState<string | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);

  useEffect(() => {
    if (!loaded.data) return;
    const { content, updatedAt, updatedBy, defaults } = loaded.data;
    setSaved({ content, updatedAt, updatedBy });
    setContent(content);
    setTab((current) => current || Object.keys(defaults)[0] || "");
  }, [loaded.data]);

  const dirty = !!saved && !!content && JSON.stringify(content) !== JSON.stringify(saved.content);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const deploy = useQuery({
    queryKey: ["site-content-deploy", siteKey, publishedAt],
    queryFn: () => GetSiteDeployService(siteKey),
    enabled: !!publishedAt,
    refetchInterval: (query) =>
      publishState(publishedAt, query.state.data?.deploy ?? null) === "publishing" ? POLL_MS : false,
  });
  const publishing = publishState(publishedAt, deploy.data?.deploy ?? null);

  const onSaved = (result: SaveSiteContentResponse) => {
    setSaved({ content: result.content, updatedAt: result.updatedAt, updatedBy: result.updatedBy });
    setContent(result.content);
    queryClient.invalidateQueries({ queryKey: ["site-content-versions", siteKey] });
    if (result.buildTriggered) {
      setPublishedAt(result.updatedAt);
    } else {
      setPublishedAt(null);
      Swal.fire(
        "Saved, but not published",
        "The content is saved, but the site rebuild could not be started. It will go live with the site's next deploy, or save again to retry.",
        "warning",
      );
    }
  };

  const save = useMutation({
    mutationFn: () =>
      SaveSiteContentService({ key: siteKey, content: content as Content, baseUpdatedAt: saved?.updatedAt ?? null }),
    onSuccess: onSaved,
    onError: (err: any) => Swal.fire("Could not save", errorText(err), "error"),
  });

  const versions = useQuery({
    queryKey: ["site-content-versions", siteKey],
    queryFn: () => ListSiteContentVersionsService(siteKey),
    enabled: historyOpen,
  });

  const restore = useMutation({
    mutationFn: (version: string) => RestoreSiteContentService({ key: siteKey, version }),
    onSuccess: (result) => {
      onSaved(result);
      setHistoryOpen(false);
    },
    onError: (err: any) => Swal.fire("Could not restore", errorText(err), "error"),
  });

  const confirmRestore = async (version: string) => {
    const answer = await Swal.fire({
      title: "Restore this version?",
      text: `The site will go back to the content saved on ${moment(version).format("D MMM YYYY, HH:mm")}.${dirty ? " Your unsaved changes will be lost." : ""}`,
      icon: "question",
      showCancelButton: true,
      confirmButtonText: "Restore and publish",
    });
    if (answer.isConfirmed) restore.mutate(version);
  };

  const onChange = (path: Path, value: unknown) =>
    setContent((current) => (current ? setIn(current, path, value) : current));

  const site = loaded.data?.site;
  const defaults = loaded.data?.defaults;
  const busy = save.isPending || restore.isPending;

  return (
    <DashboardLayout user={user}>
      <main className="flex min-h-screen w-full flex-col items-center bg-surface p-3 font-Poppins text-fg sm:p-5">
        <section className="w-full max-w-5xl rounded-2xl border border-line bg-panel text-fg">
          <header className="z-20 flex md:sticky md:top-16 flex-col gap-4 rounded-t-2xl border-b border-line bg-panel px-4 py-4 sm:px-5 md:flex-row md:items-end md:justify-between">
            <div className="flex min-w-0 flex-col gap-1">
              <Link
                href="/site-content"
                className="text-[11px] font-semibold uppercase tracking-[0.16em] text-main-color hover:underline"
              >
                ← Site Content
              </Link>
              <h1 className="break-words text-2xl font-semibold tracking-tight text-fg">{site?.label ?? siteKey}</h1>
              {site && (
                <a
                  href={site.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-10 max-w-full items-center gap-1 break-all text-sm text-fg-subtle md:min-h-0 transition hover:text-main-color"
                >
                  {site.url.replace(/^https?:\/\//, "")}
                  <FiExternalLink size={13} />
                </a>
              )}
              {saved && (
                <p className="text-xs text-fg-subtle">
                  {saved.updatedAt
                    ? `Last saved ${moment(saved.updatedAt).format("D MMM YYYY, HH:mm")} by ${saved.updatedBy}`
                    : "Not edited yet: showing the site's original content"}
                </p>
              )}
            </div>

            <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
              {publishing !== "idle" && !dirty && (
                <span
                  role="status"
                  className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${publishChip[publishing].className}`}
                >
                  {publishChip[publishing].label}
                </span>
              )}
              {dirty && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => saved && setContent(saved.content)}
                  className="min-h-10 rounded-full border border-line px-4 py-2 text-sm font-semibold text-fg-muted transition hover:border-rose-400 hover:text-rose-400 disabled:opacity-50"
                >
                  Discard changes
                </button>
              )}
              <button
                type="button"
                disabled={!content}
                onClick={() => setHistoryOpen((open) => !open)}
                aria-expanded={historyOpen}
                className="inline-flex min-h-10 items-center justify-center gap-2 rounded-full border border-line px-4 py-2 text-sm font-semibold text-fg transition hover:border-main-color hover:text-main-color disabled:opacity-50"
              >
                <FiClock className="text-base" />
                History
              </button>
              <button
                type="button"
                disabled={!dirty || busy}
                onClick={() => save.mutate()}
                className="inline-flex min-h-10 items-center justify-center gap-2 rounded-full border border-fg bg-fg px-4 py-2 text-sm font-semibold text-surface transition hover:border-main-color hover:bg-main-color hover:text-white active:scale-95 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <FiSave className="text-base" />
                {save.isPending ? "Saving…" : "Save and publish"}
              </button>
            </div>
          </header>

          {historyOpen && (
            <div className="border-b border-line px-4 py-4 sm:px-5">
              <h2 className="text-sm font-semibold text-fg">Saved versions</h2>
              {versions.isLoading && <p className="mt-2 text-sm text-fg-subtle">Loading…</p>}
              {versions.isError && (
                <p role="alert" className="mt-2 text-sm text-rose-400">
                  Could not load the saved versions.
                </p>
              )}
              {versions.data?.versions.length === 0 && (
                <p className="mt-2 text-sm text-fg-subtle">Nothing has been saved yet.</p>
              )}
              <ul className="mt-2 flex flex-col gap-1">
                {versions.data?.versions.map((version) => (
                  <li key={version} className="flex items-center justify-between gap-3 text-sm">
                    <span className="text-fg">
                      {moment(version).format("D MMM YYYY, HH:mm:ss")}
                      {version === saved?.updatedAt && <span className="ml-2 text-xs text-fg-subtle">current</span>}
                    </span>
                    {version !== saved?.updatedAt && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => confirmRestore(version)}
                        className="min-h-10 shrink-0 rounded-full border border-line px-3 py-1 text-xs font-semibold text-fg transition hover:border-main-color hover:text-main-color disabled:opacity-50"
                      >
                        Restore
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {loaded.isLoading && <p className="px-5 py-8 text-sm text-fg-subtle">Loading content…</p>}
          {loaded.isError && (
            <p role="alert" className="px-5 py-8 text-sm text-rose-400">
              {errorText(loaded.error)}
            </p>
          )}

          {content && defaults && (
            <>
              <nav aria-label="Sections" className="flex flex-wrap gap-2 border-b border-line px-4 py-3 sm:px-5">
                {Object.keys(defaults).map((key) => (
                  <button
                    key={key}
                    type="button"
                    aria-current={tab === key ? "page" : undefined}
                    onClick={() => setTab(key)}
                    className={`min-h-10 rounded-full border px-4 py-1.5 text-sm font-semibold transition ${
                      tab === key
                        ? "border-main-color bg-main-color text-white"
                        : "border-line text-fg-muted hover:border-main-color hover:text-main-color"
                    }`}
                  >
                    {humanize(key)}
                  </button>
                ))}
              </nav>

              <div className="px-4 py-5 sm:px-5">
                <p className="mb-5 text-xs text-fg-subtle">
                  Formatting: <code>*text*</code> highlights it, <code>**text**</code> makes it bold, and a new line
                  starts a new line on the site.
                </p>
                {tab in defaults && (
                  <ContentField
                    key={tab}
                    shape={defaults[tab]}
                    value={content[tab]}
                    path={[tab]}
                    siteUrl={site?.url ?? ""}
                    onChange={onChange}
                  />
                )}
              </div>
            </>
          )}
        </section>
      </main>
    </DashboardLayout>
  );
}

export default SiteContentEditor;

export const getServerSideProps: GetServerSideProps = async (
  context: GetServerSidePropsContext,
) => {
  try {
    const cookies = parseCookies(context);
    const accessToken = cookies.access_token;
    const user = await GetUser({ access_token: accessToken });
    if (user.TOTPenable === false) {
      return {
        redirect: { permanent: false, destination: "/auth/setup-totp" },
      };
    }
    if (user.role !== "admin") {
      return { redirect: { permanent: false, destination: "/" } };
    }
    return { props: { user, siteKey: String(context.params?.siteKey ?? "") } };
  } catch (err) {
    return {
      redirect: { permanent: false, destination: "https://home.oxyclick.com" },
    };
  }
};
