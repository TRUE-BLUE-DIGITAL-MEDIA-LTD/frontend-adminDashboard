import { Fragment } from "react";
import { MdChevronLeft, MdChevronRight } from "react-icons/md";
import { InboxFolder } from "../../models";
import { INBOX_PAGE_SIZE, useInboxEmails } from "../../react-query";
import { Skeleton } from "../ui/skeleton";
import { formatDayGroup, formatRowTime, formatSender } from "./format";
import InboxState from "./InboxState";
import SenderAvatar from "./SenderAvatar";

interface MessageListProps {
  mailboxId: string;
  folder: InboxFolder;
  page: number;
  selectedEmailId: string | null;
  onSelectEmail: (emailId: string) => void;
  onChangePage: (page: number) => void;
}

const pagerButton =
  "flex h-11 w-11 items-center justify-center rounded-lg text-2xl hover:bg-hover disabled:cursor-default disabled:opacity-35 disabled:hover:bg-transparent";

/** One page of a mailbox folder, newest first, grouped by day. */
export default function MessageList({
  mailboxId,
  folder,
  page,
  selectedEmailId,
  onSelectEmail,
  onChangePage,
}: MessageListProps) {
  const emails = useInboxEmails(mailboxId, folder, page);

  if (emails.isLoading) {
    return (
      <div aria-label="Loading messages" className="divide-y">
        {[0, 1, 2, 3, 4, 5].map((n) => (
          <div key={n} className="flex items-center gap-3 py-3.5 pl-6 pr-4">
            <Skeleton
              variant="rectangular"
              width={40}
              height={40}
              className="shrink-0 rounded-full"
            />
            <div className="min-w-0 flex-1">
              <Skeleton width="55%" />
              <Skeleton width="85%" />
            </div>
          </div>
        ))}
      </div>
    );
  }
  if (!emails.data) {
    return (
      <InboxState
        title="Couldn't load messages"
        onRetry={() => emails.refetch()}
      >
        Check your connection and try again.
      </InboxState>
    );
  }

  const { data: rows, meta } = emails.data;
  const first = (page - 1) * INBOX_PAGE_SIZE + 1;
  const now = new Date();
  const empty =
    folder === "spam"
      ? { title: "No spam", text: "Mail that looks like a scam goes here." }
      : {
          title: "No messages yet",
          text: "New mail sent to this address will appear here.",
        };

  return (
    <>
      {/* A new key per page starts every page at the top. */}
      <div
        key={`${mailboxId}-${folder}-${page}`}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain"
      >
        {rows.length === 0 ? (
          <InboxState title={page > 1 ? "Nothing on this page" : empty.title}>
            {page > 1 ? "Go back to see earlier results." : empty.text}
          </InboxState>
        ) : (
          rows.map((email, index) => {
            const day = formatDayGroup(email.createAt, now);
            const isNewDay =
              index === 0 ||
              day !== formatDayGroup(rows[index - 1].createAt, now);
            const isSelected = email.id === selectedEmailId;
            return (
              <Fragment key={email.id}>
                {isNewDay && (
                  <h3 className="px-4 pb-1 pt-3 text-[13px] font-medium text-fg-muted">
                    {day}
                  </h3>
                )}
                <button
                  type="button"
                  data-email-id={email.id}
                  aria-current={isSelected || undefined}
                  onClick={() => onSelectEmail(email.id)}
                  className={`relative flex w-full items-center gap-3 border-b py-3 pl-6 pr-4 text-left ${
                    isSelected ? "bg-blue-500/10" : "hover:bg-hover"
                  }`}
                >
                  {!email.isRead && (
                    <span className="absolute left-2 top-1/2 h-2 w-2 -translate-y-1/2 rounded-full bg-blue-600">
                      <span className="sr-only">Unread</span>
                    </span>
                  )}
                  <SenderAvatar
                    fromName={email.fromName}
                    fromAddress={email.fromAddress}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline gap-2">
                      <span
                        className={`min-w-0 flex-1 truncate text-[15px] ${
                          email.isRead ? "text-fg-muted" : "font-semibold"
                        }`}
                      >
                        {formatSender(email.fromName, email.fromAddress)}
                      </span>
                      <time
                        dateTime={email.createAt}
                        className="shrink-0 text-xs text-fg-muted"
                      >
                        {formatRowTime(email.createAt, now)}
                      </time>
                    </span>
                    <span
                      className={`block truncate text-sm ${
                        email.isRead ? "text-fg-muted" : "font-medium"
                      }`}
                    >
                      {email.subject || "(no subject)"}
                    </span>
                  </span>
                </button>
              </Fragment>
            );
          })
        )}
      </div>
      {(meta.lastPage > 1 || page > 1) && (
        <div className="flex shrink-0 items-center justify-between border-t py-1 pl-4 pr-2 text-[13px] text-fg-muted">
          <span>
            {rows.length > 0
              ? `${first}–${first + rows.length - 1} of ${meta.total}`
              : `Page ${page}`}
          </span>
          <span className="flex">
            <button
              type="button"
              aria-label="Previous page"
              disabled={page <= 1}
              onClick={() => onChangePage(page - 1)}
              className={pagerButton}
            >
              <MdChevronLeft aria-hidden />
            </button>
            <button
              type="button"
              aria-label="Next page"
              disabled={page >= meta.lastPage}
              onClick={() => onChangePage(page + 1)}
              className={pagerButton}
            >
              <MdChevronRight aria-hidden />
            </button>
          </span>
        </div>
      )}
    </>
  );
}
