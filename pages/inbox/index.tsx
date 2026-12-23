import { Pagination } from "../../components/ui/pagination";
import { Skeleton } from "../../components/ui/skeleton";
import { GetServerSideProps, GetServerSidePropsContext } from "next";
import { parseCookies } from "nookies";
import { useEffect, useState } from "react";
import { MdEmail, MdMarkEmailUnread } from "react-icons/md";
import EmailDetailPanel from "../../components/inbox/EmailDetailPanel";
import { formatSender } from "../../components/inbox/format";
import MailboxSidebar from "../../components/inbox/MailboxSidebar";
import DashboardLayout from "../../layouts/dashboardLayout";
import { User } from "../../models";
import { useInboxEmails, useInboxMailboxes } from "../../react-query";
import { GetUser } from "../../services/admin/user";

function Inbox({ user }: { user: User }) {
  const [selectedMailboxId, setSelectedMailboxId] = useState<string | null>(
    null,
  );
  const [selectedEmailId, setSelectedEmailId] = useState<string | null>(null);
  const [page, setPage] = useState(1);

  const mailboxes = useInboxMailboxes();
  const emails = useInboxEmails(selectedMailboxId, page);

  // Modal behavior for the detail popup: Esc closes, page behind must not scroll.
  useEffect(() => {
    if (!selectedEmailId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelectedEmailId(null);
    };
    window.addEventListener("keydown", onKeyDown);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = "";
    };
  }, [selectedEmailId]);

  return (
    <DashboardLayout user={user}>
      <div className="min-h-screen w-full p-3 pt-6 font-Poppins sm:p-5 lg:pt-24">
        <h1 className="mb-6 flex items-center gap-2 text-2xl font-bold">
          <MdEmail className="text-blue-600" /> Inbox
        </h1>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[280px_1fr]">
          {/* Mailbox folders, grouped by domain */}
          <MailboxSidebar
            domains={mailboxes.data?.domains}
            isLoading={mailboxes.isLoading}
            selectedMailboxId={selectedMailboxId}
            onSelectMailbox={(mailboxId) => {
              setSelectedMailboxId(mailboxId);
              setPage(1);
            }}
          />

          {/* Message list for the selected mailbox */}
          <section className="min-w-0 rounded-xl border bg-panel p-2 shadow-sm sm:p-4">
            {!selectedMailboxId ? (
              <p className="p-6 text-center text-sm text-fg-muted">
                Select a mailbox to read its messages.
              </p>
            ) : emails.isLoading ? (
              <Skeleton variant="rectangular" height={300} />
            ) : (
              <>
                <ul className="divide-y">
                  {emails.data?.data.map((email) => (
                    <li
                      key={email.id}
                      onClick={() => setSelectedEmailId(email.id)}
                      className="flex cursor-pointer flex-wrap items-center gap-x-3 gap-y-1 px-2 py-3 hover:bg-hover sm:flex-nowrap sm:px-3"
                    >
                      {!email.isRead && (
                        <MdMarkEmailUnread className="shrink-0 text-blue-600" />
                      )}
                      <span
                        className={`min-w-0 flex-1 truncate text-sm sm:w-48 sm:flex-none ${
                          email.isRead ? "text-fg-muted" : "font-semibold"
                        }`}
                      >
                        {formatSender(email.fromName, email.fromAddress)}
                      </span>
                      <span
                        className={`order-last w-full truncate text-sm sm:order-none sm:w-auto sm:flex-1 ${
                          email.isRead ? "text-fg-muted" : "font-medium"
                        }`}
                      >
                        {email.subject || "(no subject)"}
                      </span>
                      <span className="shrink-0 text-xs text-fg-subtle">
                        {new Date(email.createAt).toLocaleDateString()}
                      </span>
                    </li>
                  ))}
                  {emails.data?.data.length === 0 && (
                    <li className="p-6 text-center text-sm text-fg-muted">
                      This mailbox is empty.
                    </li>
                  )}
                </ul>
                {(emails.data?.meta.lastPage ?? 1) > 1 && (
                  <div className="mt-4 flex justify-center">
                    <Pagination
                      count={emails.data?.meta.lastPage ?? 1}
                      page={page}
                      onChange={(_, value) => setPage(value)}
                    />
                  </div>
                )}
              </>
            )}
          </section>
        </div>

        {/* Detail overlay — same hand-rolled modal as pages/analytics/index.tsx */}
        {selectedEmailId && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-scrim p-3 sm:p-4"
            onClick={() => setSelectedEmailId(null)}
          >
            <div
              className="relative max-h-[85dvh] w-full max-w-4xl overflow-y-auto rounded-xl bg-panel p-4 shadow-xl sm:p-6"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                aria-label="Close"
                className="absolute right-2 top-2 flex h-10 w-10 items-center justify-center text-xl leading-none text-fg-subtle hover:text-fg-muted"
                onClick={() => setSelectedEmailId(null)}
              >
                ✕
              </button>
              <EmailDetailPanel emailId={selectedEmailId} />
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}

export default Inbox;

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
    return { props: { user } };
  } catch (err) {
    return {
      redirect: { permanent: false, destination: "https://home.oxyclick.com" },
    };
  }
};
