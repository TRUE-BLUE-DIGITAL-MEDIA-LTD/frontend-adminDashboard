import type { RotaLeave } from "../../../models";
import { leaveTypeLabel } from "../../../utils/rota/format";
import { formatLeaveRange } from "../leave/leave.logic";
import { ghostBtn } from "../staff/notify";
import { STATUS_CLASS, STATUS_LABEL, canCancel, groupLeaveByMonth } from "./me.logic";
import { formatDays } from "../../../utils/rota/format";

type Props = {
  records: RotaLeave[];
  /** The viewer's today, so Cancel matches what the server would allow. */
  todayIso: string;
  /** The year shown, for the empty message. */
  year: number;
  onCancel: (leave: RotaLeave) => void;
  cancellingId: string | null;
};

export default function MyLeaveList({ records, todayIso, year, onCancel, cancellingId }: Props) {
  const months = groupLeaveByMonth(records);
  if (months.length === 0) {
    return <p className="rounded-2xl border border-line bg-panel p-4 text-sm text-fg-muted">No leave in {year}.</p>;
  }
  return (
    <div className="flex flex-col gap-4">
      {months.map((m) => (
        <section key={m.key} aria-label={m.label} className="flex flex-col gap-2">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-fg-subtle">{m.label}</h3>
          <ul className="flex flex-col gap-2">
            {m.items.map((l) => (
              <li key={l.id} className="flex min-w-0 flex-col gap-2 rounded-2xl border border-line bg-panel p-3">
                <div className="flex min-w-0 items-center justify-between gap-2">
                  <span className="min-w-0 truncate text-sm font-semibold text-fg">{leaveTypeLabel(l.type)}</span>
                  <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_CLASS[l.status]}`}>
                    {STATUS_LABEL[l.status]}
                  </span>
                </div>
                <p className="text-sm text-fg-muted">{formatLeaveRange(l)}</p>
                <p className="text-xs text-fg-subtle">
                  {formatDays(l.totalDays)} {l.totalDays <= 1 ? "day" : "days"}
                </p>
                {l.managerMessage && <p className="break-words text-xs text-fg-muted">{l.managerMessage}</p>}
                {canCancel(l, todayIso) && (
                  <button
                    type="button"
                    data-cancel={l.id}
                    className={`${ghostBtn} min-h-[44px] w-full`}
                    disabled={cancellingId === l.id}
                    onClick={() => onCancel(l)}
                  >
                    {cancellingId === l.id ? "Cancelling…" : "Cancel"}
                  </button>
                )}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
