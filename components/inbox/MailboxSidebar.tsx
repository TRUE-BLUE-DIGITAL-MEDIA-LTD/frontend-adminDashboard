import { Skeleton } from "../ui/skeleton";
import { useState } from "react";
import { MdExpandLess, MdExpandMore } from "react-icons/md";
import { InboxDomainGroup } from "../../models";

interface MailboxSidebarProps {
  domains: InboxDomainGroup[] | undefined;
  isLoading: boolean;
  selectedMailboxId: string | null;
  onSelectMailbox: (mailboxId: string) => void;
}

export default function MailboxSidebar({
  domains,
  isLoading,
  selectedMailboxId,
  onSelectMailbox,
}: MailboxSidebarProps) {
  const [expandedDomainIds, setExpandedDomainIds] = useState<Set<string>>(
    () => {
      const selected = domains?.find((group) =>
        group.mailboxes.some((mailbox) => mailbox.id === selectedMailboxId),
      );
      return new Set(selected ? [selected.domainId] : []);
    },
  );

  const toggleDomain = (domainId: string) => {
    setExpandedDomainIds((prev) => {
      const next = new Set(prev);
      if (next.has(domainId)) {
        next.delete(domainId);
      } else {
        next.add(domainId);
      }
      return next;
    });
  };

  return (
    <aside className="max-h-72 min-w-0 self-start overflow-y-auto rounded-xl border bg-panel p-4 shadow-sm lg:sticky lg:top-24 lg:max-h-[calc(100vh-7rem)]">
      {isLoading ? (
        <Skeleton variant="rectangular" height={200} />
      ) : (domains?.length ?? 0) === 0 ? (
        <p className="text-sm text-fg-muted">
          No mail yet. Enable mail on a domain and share an address like
          hello@your-domain.com.
        </p>
      ) : (
        domains?.map((group) => {
          const isExpanded = expandedDomainIds.has(group.domainId);
          const domainUnread = group.mailboxes.reduce(
            (sum, mailbox) => sum + mailbox.unreadCount,
            0,
          );
          return (
            <div key={group.domainId} className="mb-2">
              <button
                type="button"
                onClick={() => toggleDomain(group.domainId)}
                className="flex min-h-10 w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left hover:bg-hover"
              >
                <span className="min-w-0 text-xs font-semibold uppercase text-fg-muted [overflow-wrap:anywhere]">
                  {group.domainName}
                </span>
                <span className="flex shrink-0 items-center gap-1">
                  {!isExpanded && domainUnread > 0 && (
                    <span className="rounded-full bg-blue-600 px-2 py-0.5 text-xs text-white">
                      {domainUnread}
                    </span>
                  )}
                  {isExpanded ? (
                    <MdExpandLess className="text-fg-subtle" />
                  ) : (
                    <MdExpandMore className="text-fg-subtle" />
                  )}
                </span>
              </button>
              {isExpanded &&
                group.mailboxes.map((mailbox) => (
                  <button
                    key={mailbox.id}
                    onClick={() => onSelectMailbox(mailbox.id)}
                    className={`flex min-h-10 w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm hover:bg-hover ${
                      selectedMailboxId === mailbox.id
                        ? "bg-blue-500/10 font-medium text-blue-700 dark:text-blue-400"
                        : "text-fg-muted"
                    }`}
                  >
                    <span className="truncate">
                      {mailbox.localPart}@{group.domainName}
                    </span>
                    {mailbox.unreadCount > 0 && (
                      <span className="ml-2 shrink-0 rounded-full bg-blue-600 px-2 py-0.5 text-xs text-white">
                        {mailbox.unreadCount}
                      </span>
                    )}
                  </button>
                ))}
            </div>
          );
        })
      )}
    </aside>
  );
}
