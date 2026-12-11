import type { LeaveBalance } from "../../../models";
import { formatDays, remainingTone } from "../../../utils/rota/format";
import { toneClass } from "../leave/leave.logic";

export default function BalanceCard({ balance, year }: { balance: LeaveBalance | undefined; year: number }) {
  const set = balance && balance.allowance !== null && balance.remaining !== null;
  return (
    <section aria-label="Holiday balance" className="rounded-2xl border border-line bg-panel p-4">
      <h2 className="text-xs font-semibold uppercase tracking-wide text-fg-subtle">Holiday {year}</h2>
      {!balance ? (
        <p className="mt-2 text-sm text-fg-muted">Loading…</p>
      ) : (
        <>
          <p className="mt-2 flex flex-wrap items-baseline gap-x-2 text-fg">
            {set ? (
              <>
                <span className={`text-3xl font-semibold tabular-nums ${toneClass(remainingTone(balance.remaining))}`}>
                  {formatDays(balance.remaining)}
                </span>
                <span className="text-sm text-fg-muted">of {formatDays(balance.allowance)} days left</span>
              </>
            ) : (
              <span className="text-sm text-fg-muted">Allowance: Not set</span>
            )}
          </p>
          <p className="mt-1 text-xs text-fg-subtle">
            {formatDays(balance.used)} taken
            {balance.pending > 0 ? ` · ${formatDays(balance.pending)} awaiting approval` : ""}
          </p>
        </>
      )}
    </section>
  );
}
