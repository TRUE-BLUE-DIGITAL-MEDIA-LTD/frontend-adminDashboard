import { useQuery } from "@tanstack/react-query";
import { GetServerSideProps, GetServerSidePropsContext } from "next";
import Link from "next/link";
import { parseCookies } from "nookies";
import { FiEdit3, FiExternalLink } from "react-icons/fi";
import DashboardLayout from "../../layouts/dashboardLayout";
import { User } from "../../models";
import { ListSiteContentService } from "../../services/admin/site-content";
import { GetUser } from "../../services/admin/user";

function Index({ user }: { user: User }) {
  const sites = useQuery({
    queryKey: ["site-content-sites"],
    queryFn: ListSiteContentService,
  });

  return (
    <DashboardLayout user={user}>
      <main className="flex min-h-screen w-full flex-col items-center bg-surface p-3 font-Poppins text-fg sm:p-5">
        <section className="w-full max-w-5xl overflow-hidden rounded-2xl border border-line bg-panel text-fg">
          <header className="flex flex-col gap-1 border-b border-line px-4 py-4 sm:px-5 sm:py-5">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-main-color">
              Control Center
            </p>
            <h1 className="text-2xl font-semibold tracking-tight text-fg">
              Site Content
            </h1>
            <p className="text-sm text-fg-subtle">
              Edit the text, images and lists on the marketing sites.
            </p>
          </header>

          {sites.isLoading && (
            <p className="px-5 py-8 text-sm text-fg-subtle">Loading sites…</p>
          )}
          {sites.isError && (
            <p role="alert" className="px-5 py-8 text-sm text-rose-400">
              Could not load the list of sites.
            </p>
          )}

          <ul className="divide-y divide-line">
            {sites.data?.map((site) => (
              <li
                key={site.key}
                className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-fg">{site.label}</p>
                  <a
                    href={site.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-10 max-w-full items-center gap-1 break-all text-sm text-fg-subtle transition hover:text-main-color"
                  >
                    {site.url.replace(/^https?:\/\//, "")}
                    <FiExternalLink size={13} />
                  </a>
                </div>
                <Link
                  href={`/site-content/${site.key}`}
                  className="inline-flex min-h-10 items-center justify-center gap-2 self-start rounded-full border border-fg bg-fg px-4 py-2 text-sm font-semibold text-surface transition hover:border-main-color hover:bg-main-color hover:text-white active:scale-95 sm:self-auto"
                >
                  <FiEdit3 className="text-base" />
                  Edit content
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </main>
    </DashboardLayout>
  );
}

export default Index;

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
    return { props: { user } };
  } catch (err) {
    return {
      redirect: { permanent: false, destination: "https://home.oxyclick.com" },
    };
  }
};
