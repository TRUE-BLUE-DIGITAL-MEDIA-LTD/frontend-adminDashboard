"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { MdChevronLeft, MdClose, MdOutlineInbox } from "react-icons/md";
import withAuth from "../../components/auth/withAuth";
import EmailDetailPanel from "../../components/inbox/EmailDetailPanel";
import InboxState from "../../components/inbox/InboxState";
import MailboxSidebar, {
  UnreadBadge,
} from "../../components/inbox/MailboxSidebar";
import MessageList from "../../components/inbox/MessageList";
import { ModalOverlay } from "../../components/ui/modalOverlay";
import DashboardLayout from "../../layouts/dashboardLayout";
import { InboxFolder, User } from "../../models";
import { useGetLatestAnnouncement, useInboxMailboxes } from "../../react-query";

type InboxLocation = {
  mailbox: string;
  folder?: InboxFolder;
  page?: number;
  email?: string | null;
};

const FOLDERS: { value: InboxFolder; label: string }[] = [
  { value: "inbox", label: "Inbox" },
  { value: "spam", label: "Spam" },
];

/** The open mailbox, folder and email live in the URL, so the browser's Back button closes an email. */
function navigate(to: InboxLocation, method: "pushState" | "replaceState") {
  const params = new URLSearchParams({ mailbox: to.mailbox });
  if (to.folder === "spam") params.set("folder", to.folder);
  if (to.page && to.page > 1) params.set("page", String(to.page));
  if (to.email) params.set("email", to.email);
  window.history[method](null, "", `/inbox?${params}`);
}

function Inbox({ user }: { user: User }) {
  const params = useSearchParams();
  const mailboxId = params?.get("mailbox") || null;
  const folder: InboxFolder = params?.get("folder") === "spam" ? "spam" : "inbox";
  const emailId = params?.get("email") || null;
  const page = Math.max(1, Math.floor(Number(params?.get("page"))) || 1);

  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const mailboxes = useInboxMailboxes();
  const announcement = useGetLatestAnnouncement();
  const domains = mailboxes.data?.domains;

  const backRef = useRef<HTMLButtonElement>(null);
  const previousEmailId = useRef(emailId);
  /** The list is the previous history entry, so closing the email can go back to it. */
  const openedFromList = useRef(false);

  // Start in the mailbox with the newest mail.
  useEffect(() => {
    if (mailboxId || !domains) return;
    const newest = domains
      .flatMap((group) => group.mailboxes)
      .sort((a, b) =>
        (b.lastReceivedAt ?? "").localeCompare(a.lastReceivedAt ?? ""),
      )[0];
    if (newest) navigate({ mailbox: newest.id }, "replaceState");
  }, [mailboxId, domains]);

  // On a phone the list and the email replace each other, so focus has to follow.
  useEffect(() => {
    const previous = previousEmailId.current;
    previousEmailId.current = emailId;
    if (previous === emailId) return;
    if (emailId) {
      if (backRef.current?.checkVisibility?.()) backRef.current.focus();
    } else if (previous) {
      document
        .querySelector<HTMLElement>(`[data-email-id="${CSS.escape(previous)}"]`)
        ?.focus();
    }
  }, [emailId]);

  // The drawer does not exist on wide screens; an open one would keep trapping focus.
  useEffect(() => {
    if (!isDrawerOpen) return;
    const wide = window.matchMedia("(min-width: 1024px)");
    const close = () => setIsDrawerOpen(false);
    wide.addEventListener("change", close);
    return () => wide.removeEventListener("change", close);
  }, [isDrawerOpen]);

  const selectMailbox = (id: string) => {
    setIsDrawerOpen(false);
    if (id === mailboxId) return;
    openedFromList.current = false;
    navigate({ mailbox: id }, "pushState");
  };

  const selectFolder = (next: InboxFolder) => {
    if (!mailboxId || next === folder) return;
    openedFromList.current = false;
    navigate({ mailbox: mailboxId, folder: next }, "pushState");
  };

  const selectEmail = (id: string) => {
    if (!mailboxId || id === emailId) return;
    // Moving between emails replaces the entry: one Back always returns to the list.
    if (!emailId) openedFromList.current = true;
    navigate(
      { mailbox: mailboxId, folder, page, email: id },
      emailId ? "replaceState" : "pushState",
    );
  };

  const closeEmail = () => {
    if (openedFromList.current) window.history.back();
    else if (mailboxId)
      navigate({ mailbox: mailboxId, folder, page }, "replaceState");
  };

  const group = domains?.find((d) => d.mailboxes.some((m) => m.id === mailboxId));
  const mailbox = group?.mailboxes.find((m) => m.id === mailboxId);
  const hasNoMail = domains?.every((d) => d.mailboxes.length === 0) ?? false;
  const unreadSpam = mailbox?.unreadSpamCount ?? 0;
  const unread = folder === "spam" ? unreadSpam : (mailbox?.unreadCount ?? 0);

  const sidebar = (
    <MailboxSidebar
      domains={domains}
      isLoading={mailboxes.isLoading}
      onRetry={() => mailboxes.refetch()}
      selectedMailboxId={mailboxId}
      onSelectMailbox={selectMailbox}
    />
  );

  return (
    <DashboardLayout user={user}>
      {/* Fills the screen below the navbar, and above the announcement bar when there is one. */}
      <main
        className={`grid w-full grid-cols-1 grid-rows-1 overflow-hidden bg-panel font-Poppins text-fg sm:grid-cols-[minmax(270px,38%)_minmax(0,1fr)] lg:grid-cols-[260px_350px_minmax(0,1fr)] ${
          announcement.data
            ? "h-[calc(100dvh-7rem)] md:h-[calc(100dvh-7.5rem)]"
            : "h-[calc(100dvh-3.5rem)] md:h-[calc(100dvh-4rem)]"
        }`}
      >
        <h1 className="sr-only">Inbox</h1>

        <nav
          aria-label="Mailboxes"
          className="hidden min-h-0 flex-col border-r bg-panel-raised lg:flex"
        >
          <h2 className="flex min-h-16 shrink-0 items-center border-b px-4 text-lg font-semibold">
            Inbox
          </h2>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-2">
            {sidebar}
          </div>
        </nav>

        <section
          aria-label="Messages"
          className={`min-h-0 min-w-0 flex-col sm:flex sm:border-r ${emailId ? "hidden" : "flex"}`}
        >
          <div className="flex min-h-16 shrink-0 items-center gap-1 border-b py-2 pl-1.5 pr-4 lg:pl-4">
            <button
              type="button"
              aria-label="Choose mailbox"
              onClick={() => setIsDrawerOpen(true)}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-2xl hover:bg-hover lg:hidden"
            >
              <MdOutlineInbox aria-hidden />
            </button>
            <div className="min-w-0 flex-1">
              <h2 className="truncate font-semibold sm:text-lg">
                {mailbox ? `${mailbox.localPart}@${group?.domainName}` : "Messages"}
              </h2>
              {mailbox && (
                <p className="text-[13px] text-fg-muted">
                  {unread > 0 ? `${unread} unread` : "All read"}
                </p>
              )}
            </div>
          </div>
          {mailboxId && (
            <div
              role="group"
              aria-label="Folder"
              className="flex shrink-0 gap-1 border-b p-1.5"
            >
              {FOLDERS.map(({ value, label }) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={folder === value}
                  onClick={() => selectFolder(value)}
                  className={`flex min-h-11 flex-1 items-center justify-center gap-2 rounded-lg px-3 text-sm ${
                    folder === value
                      ? "bg-blue-500/10 font-semibold text-blue-700 dark:text-blue-400"
                      : "text-fg-muted hover:bg-hover"
                  }`}
                >
                  {label}
                  {value === "spam" && <UnreadBadge count={unreadSpam} />}
                </button>
              ))}
            </div>
          )}
          {mailboxId ? (
            <MessageList
              mailboxId={mailboxId}
              folder={folder}
              page={page}
              selectedEmailId={emailId}
              onSelectEmail={selectEmail}
              onChangePage={(next) =>
                navigate(
                  { mailbox: mailboxId, folder, page: next, email: emailId },
                  "replaceState",
                )
              }
            />
          ) : hasNoMail ? (
            <InboxState title="No mail yet">
              Enable mail on a domain and share an address like
              hello@your-domain.com.
            </InboxState>
          ) : (
            mailboxes.isError && (
              <InboxState
                title="Couldn't load your inbox"
                onRetry={() => mailboxes.refetch()}
              >
                Check your connection and try again.
              </InboxState>
            )
          )}
        </section>

        <section
          aria-label="Email"
          className={`min-h-0 min-w-0 flex-col sm:flex ${emailId ? "flex" : "hidden"}`}
        >
          <div className="flex shrink-0 border-b p-1.5 sm:hidden">
            <button
              ref={backRef}
              type="button"
              onClick={closeEmail}
              className="flex min-h-11 items-center rounded-lg pl-1 pr-3 font-medium text-blue-700 hover:bg-hover dark:text-blue-400"
            >
              <MdChevronLeft aria-hidden className="text-2xl" />
              Messages
            </button>
          </div>
          <div
            key={emailId}
            className="min-h-0 flex-1 overflow-y-auto overscroll-contain"
          >
            {emailId ? (
              <EmailDetailPanel emailId={emailId} onClose={closeEmail} />
            ) : (
              <InboxState title="No email selected">
                Choose a message from the list to read it here.
              </InboxState>
            )}
          </div>
        </section>
      </main>

      {isDrawerOpen && (
        <ModalOverlay
          label="Mailboxes"
          onClose={() => setIsDrawerOpen(false)}
          onClick={() => setIsDrawerOpen(false)}
          className="z-[60] bg-scrim font-Poppins text-fg lg:hidden"
        >
          <div
            className="flex h-full w-[min(310px,86%)] flex-col bg-panel-raised shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex min-h-16 shrink-0 items-center justify-between border-b pl-4 pr-2">
              <h2 className="text-lg font-semibold">Inbox</h2>
              <button
                type="button"
                aria-label="Close mailboxes"
                onClick={() => setIsDrawerOpen(false)}
                className="flex h-11 w-11 items-center justify-center rounded-lg text-2xl hover:bg-hover"
              >
                <MdClose aria-hidden />
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-2">
              {sidebar}
            </div>
          </div>
        </ModalOverlay>
      )}
    </DashboardLayout>
  );
}

export default withAuth(Inbox);
