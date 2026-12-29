import { useState } from "react";
import { MdExpandMore } from "react-icons/md";
import { InboxDomainGroup } from "../../models";
import { Skeleton } from "../ui/skeleton";
import InboxState from "./InboxState";

interface MailboxSidebarProps {
  domains: InboxDomainGroup[] | undefined;
  isLoading: boolean;
  onRetry: () => void;
  selectedMailboxId: string | null;
  onSelectMailbox: (mailboxId: string) => void;
}

export function UnreadBadge({ count }: { count: number }) {
  if (count === 0) return null;
  return (
    <span className="shrink-0 rounded-full bg-blue-600 px-2 py-0.5 text-xs font-semibold text-white">
      {count}
      <span className="sr-only"> unread</span>
    </span>
  );
}

/** Mailboxes grouped by domain. */
export default function MailboxSidebar({
  domains,
  isLoading,
  onRetry,
  selectedMailboxId,
  onSelectMailbox,
}: MailboxSidebarProps) {
  // Only what the user toggled; otherwise the selected mailbox's domain is open.
  const [toggled, setToggled] = useState<Record<string, boolean>>({});

  if (isLoading) {
    return (
      <div aria-label="Loading mailboxes" className="space-y-2 p-2">
        {[0, 1, 2, 3].map((n) => (
          <Skeleton
            key={n}
            variant="rectangular"
            height={40}
            className="rounded-lg"
          />
        ))}
      </div>
    );
  }
  if (!domains) {
    return <InboxState title="Couldn't load mailboxes" onRetry={onRetry} />;
  }
  if (domains.length === 0) {
    return <p className="p-3 text-sm text-fg-muted">No mailboxes yet.</p>;
  }

  return domains.map((group) => {
    const isExpanded =
      toggled[group.domainId] ??
      group.mailboxes.some((mailbox) => mailbox.id === selectedMailboxId);
    const domainUnread = group.mailboxes.reduce(
      (sum, mailbox) => sum + mailbox.unreadCount,
      0,
    );
    return (
      <div key={group.domainId} className="mb-1">
        <button
          type="button"
          aria-expanded={isExpanded}
          onClick={() =>
            setToggled((prev) => ({ ...prev, [group.domainId]: !isExpanded }))
          }
          className="flex min-h-11 w-full items-center gap-2 rounded-lg px-2.5 text-left hover:bg-hover"
        >
          <span
            title={group.domainName}
            className="min-w-0 flex-1 truncate text-sm font-semibold"
          >
            {group.domainName}
          </span>
          {!isExpanded && <UnreadBadge count={domainUnread} />}
          <MdExpandMore
            aria-hidden
            className={`shrink-0 text-lg text-fg-subtle transition-transform motion-reduce:transition-none ${
              isExpanded ? "" : "-rotate-90"
            }`}
          />
        </button>
        {isExpanded &&
          group.mailboxes.map((mailbox) => {
            const isSelected = selectedMailboxId === mailbox.id;
            return (
              <button
                key={mailbox.id}
                type="button"
                title={`${mailbox.localPart}@${group.domainName}`}
                aria-current={isSelected || undefined}
                onClick={() => onSelectMailbox(mailbox.id)}
                className={`flex min-h-11 w-full items-center gap-2 rounded-lg pl-5 pr-2.5 text-left text-sm ${
                  isSelected
                    ? "bg-blue-500/10 font-semibold text-blue-700 dark:text-blue-400"
                    : "text-fg-muted hover:bg-hover"
                }`}
              >
                <span className="min-w-0 flex-1 truncate">
                  {mailbox.localPart}
                </span>
                <UnreadBadge count={mailbox.unreadCount} />
              </button>
            );
          })}
      </div>
    );
  });
}
