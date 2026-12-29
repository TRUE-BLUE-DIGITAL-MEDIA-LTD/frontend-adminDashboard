import { useEffect } from "react";
import {
  useInboxEmail,
  useMarkEmailRead,
  useSetEmailSpam,
} from "../../react-query";
import { Skeleton } from "../ui/skeleton";
import EmailHtml from "./EmailHtml";
import { formatBytes, formatFullDate, formatSender } from "./format";
import InboxState from "./InboxState";
import SenderAvatar from "./SenderAvatar";
import { describeSpamReasons } from "./spamReasons";

interface EmailDetailPanelProps {
  emailId: string;
  onClose: () => void;
}

const attachmentBox =
  "inline-flex min-h-12 max-w-full items-center gap-2.5 rounded-lg border bg-panel-raised px-3.5 py-2 text-sm [overflow-wrap:anywhere]";

export default function EmailDetailPanel({
  emailId,
  onClose,
}: EmailDetailPanelProps) {
  const detail = useInboxEmail(emailId);
  const markRead = useMarkEmailRead();
  const setSpam = useSetEmailSpam();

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
  const isMoving = setSpam.isPending || setSpam.isSuccess;
  // Until it closes, a moved email stays as it was: showing released spam as
  // normal mail for a moment would already load its tracking image.
  const isSpam = isMoving ? !setSpam.variables.isSpam : !!d.isSpam;
  const reasons = describeSpamReasons(d.spamReasons, d.fromAddress);

  const moveButton = (
    <button
      type="button"
      disabled={isMoving}
      onClick={() =>
        setSpam.mutate({ emailId, isSpam: !isSpam }, { onSuccess: onClose })
      }
      className="min-h-11 shrink-0 rounded-lg border bg-panel px-4 text-sm font-medium text-fg hover:bg-hover disabled:opacity-60"
    >
      {isSpam ? "Not spam" : "Mark as spam"}
    </button>
  );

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
        {!isSpam && moveButton}
      </div>

      {setSpam.isError && (
        <p role="alert" className="mb-6 text-sm text-red-700 dark:text-red-400">
          Couldn&apos;t move this email. Try again.
        </p>
      )}

      {isSpam && (
        <section
          aria-label="Spam"
          className="mb-6 rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-800 dark:text-amber-300"
        >
          <p className="font-semibold">
            This email is in Spam. Its images, links and attachments are turned
            off.
          </p>
          {reasons.length > 0 && (
            <ul className="mt-2 list-disc space-y-1 pl-5">
              {reasons.map((reason) => (
                <li key={reason}>{reason}</li>
              ))}
            </ul>
          )}
          <div className="mt-3">{moveButton}</div>
        </section>
      )}

      {d.htmlBody ? (
        <EmailHtml html={d.htmlBody} isSpam={isSpam} />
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
            {d.attachments.map((attachment) => {
              const label = (
                <>
                  {attachment.filename}
                  <span className="shrink-0 text-xs text-fg-muted">
                    {formatBytes(attachment.sizeBytes)}
                  </span>
                </>
              );
              return (
                <li key={attachment.id} className="max-w-full">
                  {isSpam ? (
                    <span className={attachmentBox}>{label}</span>
                  ) : (
                    <a
                      href={attachment.downloadUrl}
                      target="_blank"
                      rel="noreferrer"
                      className={`${attachmentBox} text-blue-700 hover:bg-hover dark:text-blue-400`}
                    >
                      {label}
                    </a>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </article>
  );
}
