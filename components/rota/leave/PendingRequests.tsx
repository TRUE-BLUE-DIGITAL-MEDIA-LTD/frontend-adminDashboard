import type { PendingLeave } from "../../../models";
import { formatDays, leaveTypeLabel } from "../../../utils/rota/format";
import { ghostBtn, primaryBtn } from "../staff/notify";
import { exceedsRemaining, formatLeaveRange, remainingClass } from "./leave.logic";

type Props = {
  items: PendingLeave[];
  isLoading: boolean;
  error?: boolean;
  onRetry?: () => void;
  onDecide: (leave: PendingLeave, approve: boolean) => void;
};

export default function PendingRequests({ items, isLoading, error, onRetry, onDecide }: Props) {
  const year = new Date().getUTCFullYear();
  return (
    <section aria-label="Pending requests" className="overflow-hidden rounded-2xl border border-line bg-panel">
      <header className="flex items-center gap-2 border-b border-line px-5 py-3">
        <h2 className="text-sm font-semibold text-fg">Pending requests</h2>
        {items.length > 0 && (
          <span className="rounded-full bg-main-color px-2 py-0.5 text-xs font-semibold text-white">
            {items.length}
          </span>
        )}
      </header>
      {isLoading && (
        <div className="animate-pulse space-y-3 p-5" aria-busy="true">
          {[...Array(2)].map((_, i) => (
            <div key={i} className="h-12 rounded bg-panel-raised" />
          ))}
        </div>
      )}
      {!isLoading && error && (
        <div role="alert" className="flex items-center justify-between gap-3 px-5 py-3 text-sm text-rose-500">
          <span>Could not load pending requests.</span>
          {onRetry && (
            <button type="button" className={ghostBtn} onClick={onRetry}>
              Retry
            </button>
          )}
        </div>
      )}
      {!isLoading && !error && items.length === 0 && (
        <p className="px-5 py-6 text-center text-sm text-fg-subtle">No requests waiting for a decision.</p>
      )}
      {!isLoading && items.length > 0 && (
        <ul className="divide-y divide-line">
          {items.map((l) => (
            <li key={l.id} className="flex flex-col gap-3 px-5 py-3 md:flex-row md:items-center md:justify-between">
              <div className="min-w-0">
                <p className="font-medium text-fg">
                  {l.name}{" "}
                  <span className="text-xs font-normal text-fg-subtle">{leaveTypeLabel(l.type)}</span>
                </p>
                <p className="text-sm text-fg-muted">
                  {formatLeaveRange(l)} · {formatDays(l.totalDays)} {l.totalDays === 1 ? "day" : "days"}
                </p>
                {l.message && <p className="mt-0.5 break-words text-xs text-fg-subtle">“{l.message}”</p>}
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-sm text-fg-muted">
                  Remaining {year}:{" "}
                  <span className={`font-semibold ${remainingClass(l.balance.remaining)}`}>
                    {formatDays(l.balance.remaining)}
                  </span>
                </span>
                {exceedsRemaining(l, year) && (
                  <span className="inline-flex rounded-full border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-xs font-semibold text-amber-800 dark:text-amber-500">
                    Exceeds remaining
                  </span>
                )}
                <button type="button" className={ghostBtn} onClick={() => onDecide(l, false)}>
                  Deny
                </button>
                <button type="button" className={primaryBtn} onClick={() => onDecide(l, true)}>
                  Approve
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
