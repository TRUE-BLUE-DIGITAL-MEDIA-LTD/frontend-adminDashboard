import { Skeleton } from "../ui/skeleton";
import { useEffect } from "react";
import { useInboxEmail, useMarkEmailRead } from "../../react-query";
import { sanitizeEmailHtml } from "../../utils/sanitizeEmailHtml";
import { formatBytes, formatSender } from "./format";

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
    return <Skeleton variant="rectangular" height={300} className="mt-6" />;
  }
  if (!detail.data) return null;
  const d = detail.data;

  return (
    <div className="mt-2">
      <h2 className="mb-1 pr-10 text-xl font-bold [overflow-wrap:anywhere]">{d.subject || "(no subject)"}</h2>
      <div className="mb-4 text-sm text-fg-muted [overflow-wrap:anywhere]">
        From{" "}
        <span className="font-medium text-fg-muted">
          {formatSender(d.fromName, d.fromAddress)}
        </span>{" "}
        &lt;{d.fromAddress}&gt; · to {d.toAddress} ·{" "}
        {new Date(d.createAt).toLocaleString()}
      </div>

      {d.htmlBody ? (
        <div
          className="max-h-[50dvh] overflow-auto rounded-lg border bg-panel p-3 text-sm sm:p-4"
          dangerouslySetInnerHTML={{ __html: sanitizeEmailHtml(d.htmlBody) }}
        />
      ) : (
        <pre className="max-h-[50dvh] overflow-y-auto whitespace-pre-wrap rounded-lg border bg-panel p-3 text-sm [overflow-wrap:anywhere] sm:p-4">
          {d.textBody || "(empty message)"}
        </pre>
      )}

      {d.attachments.length > 0 && (
        <div className="mt-4">
          <h3 className="mb-2 text-sm font-semibold text-fg-muted">
            Attachments
          </h3>
          <ul className="flex flex-wrap gap-2">
            {d.attachments.map((attachment) => (
              <li key={attachment.id} className="max-w-full">
                <a
                  href={attachment.downloadUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-10 max-w-full items-center gap-2 rounded-lg border bg-panel-raised [overflow-wrap:anywhere] px-3 py-2 text-sm text-blue-700 dark:text-blue-400 hover:bg-hover"
                >
                  {attachment.filename}
                  <span className="text-xs text-fg-subtle">
                    {formatBytes(attachment.sizeBytes)}
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
