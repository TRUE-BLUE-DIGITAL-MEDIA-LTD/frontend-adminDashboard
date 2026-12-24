import { useEffect } from "react";
import { useInboxEmail, useMarkEmailRead } from "../../react-query";
import { Skeleton } from "../ui/skeleton";
import EmailHtml from "./EmailHtml";
import { formatBytes, formatFullDate, formatSender } from "./format";
import InboxState from "./InboxState";
import SenderAvatar from "./SenderAvatar";

export default function EmailDetailPanel({ emailId }: { emailId: string }) {
  const detail = useInboxEmail(emailId);
  const markRead = useMarkEmailRead();

  useEffect(() => {
    if (detail.data && !detail.data.isRead) {
      markRead.mutate(emailId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [detail.data?.id]);

  if (detail.isLoading) {
    return (
      <div aria-label="Loading email" className="p-4 sm:p-6 lg:px-8">
        <Skeleton width="60%" height={32} />
        <Skeleton
          variant="rectangular"
          height={260}
          className="mt-6 rounded-xl"
        />
      </div>
    );
  }
  if (!detail.data) {
    return (
      <InboxState
        title="Couldn't load this email"
        onRetry={() => detail.refetch()}
      >
        Check your connection and try again.
      </InboxState>
    );
  }
  const d = detail.data;
  const sender = formatSender(d.fromName, d.fromAddress);

  return (
    <article className="max-w-4xl px-4 pb-10 pt-5 sm:p-6 lg:px-8">
      <h2 className="mb-5 text-xl font-semibold leading-snug [overflow-wrap:anywhere] sm:text-2xl">
        {d.subject || "(no subject)"}
      </h2>
      <div className="mb-6 flex items-start gap-3">
        <SenderAvatar fromName={d.fromName} fromAddress={d.fromAddress} />
        <div className="min-w-0 flex-1 text-sm text-fg-muted [overflow-wrap:anywhere]">
          <p className="text-base font-semibold text-fg">{sender}</p>
          {sender !== d.fromAddress && <p>{d.fromAddress}</p>}
          <p>To {d.toAddress}</p>
          <p>
            <time dateTime={d.createAt}>{formatFullDate(d.createAt)}</time>
          </p>
        </div>
      </div>

      {d.htmlBody ? (
        <EmailHtml html={d.htmlBody} />
      ) : (
        <div className="whitespace-pre-wrap text-[15px] leading-relaxed [overflow-wrap:anywhere]">
          {d.textBody || "(empty message)"}
        </div>
      )}

      {d.attachments.length > 0 && (
        <section className="mt-7 border-t pt-5">
          <h3 className="mb-3 text-sm font-semibold">
            {d.attachments.length}{" "}
            {d.attachments.length === 1 ? "attachment" : "attachments"}
          </h3>
          <ul className="flex flex-wrap gap-2">
            {d.attachments.map((attachment) => (
              <li key={attachment.id} className="max-w-full">
                <a
                  href={attachment.downloadUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-12 max-w-full items-center gap-2.5 rounded-lg border bg-panel-raised px-3.5 py-2 text-sm text-blue-700 [overflow-wrap:anywhere] hover:bg-hover dark:text-blue-400"
                >
                  {attachment.filename}
                  <span className="shrink-0 text-xs text-fg-muted">
                    {formatBytes(attachment.sizeBytes)}
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}
    </article>
  );
}
