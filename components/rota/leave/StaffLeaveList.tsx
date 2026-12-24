import { Fragment, useState } from "react";
import Swal from "../../ui/swal";
import PopupLayout from "../../../layouts/PopupLayout";
import type { LeaveStatus, RotaLeave } from "../../../models";
import { useCancelLeave, useLeaveRecords } from "../../../react-query/rota";
import { formatDays, leaveTypeLabel } from "../../../utils/rota/format";
import LeaveRecordEditor from "./LeaveRecordEditor";
import { formatLeaveRange } from "./leave.logic";
import { ghostBtn, showRotaError, showRotaSuccess } from "../staff/notify";

type Props = {
  staff: { id: string; name: string };
  year: number;
  onClose: () => void;
};

const STATUS_TONE: Record<LeaveStatus, string> = {
  requested: "border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-500",
  approved: "border-emerald-500/30 bg-emerald-500/10 text-emerald-500",
  denied: "border-rose-500/30 bg-rose-500/10 text-rose-500",
  cancelled: "border-line text-fg-subtle",
};

/** Every leave record of one person for a year, with edit and cancel for requested/approved ones. */
export default function StaffLeaveList({ staff, year, onClose }: Props) {
  const records = useLeaveRecords({ staffId: staff.id, year });
  const cancel = useCancelLeave();
  const [editingId, setEditingId] = useState<string | null>(null);
  const items: RotaLeave[] = records.data ?? [];

  const onCancel = async (l: RotaLeave) => {
    const res = await Swal.fire({
      title: "Cancel this leave?",
      text: `${leaveTypeLabel(l.type)}, ${formatLeaveRange(l)}. Their balance is restored.`,
      icon: "question",
      showCancelButton: true,
      confirmButtonText: "Cancel leave",
      cancelButtonText: "Keep it",
    });
    if (!res?.isConfirmed) return;
    try {
      await cancel.mutateAsync({ id: l.id });
      showRotaSuccess("Leave cancelled");
    } catch (err) {
      showRotaError(err);
      records.refetch(); // e.g. 409 because someone else already changed it
    }
  };

  return (
    <PopupLayout title={staff.name} subtitle={`Leave in ${year}`} maxWidthClassName="max-w-3xl" onClose={onClose}>
      {records.isLoading && (
        <div className="animate-pulse space-y-3" aria-busy="true">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="h-10 rounded bg-panel-raised" />
          ))}
        </div>
      )}
      {records.error && (
        <div role="alert" className="flex items-center justify-between gap-3 text-sm text-rose-500">
          <span>Could not load this person&apos;s leave.</span>
          <button type="button" className={ghostBtn} onClick={() => records.refetch()}>
            Retry
          </button>
        </div>
      )}
      {!records.isLoading && !records.error && items.length === 0 && (
        <p className="py-6 text-center text-sm text-fg-subtle">No leave recorded for {year}.</p>
      )}
      {items.length > 0 && (
        <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line">
          {items.map((l) => {
            const open = l.status === "requested" || l.status === "approved";
            return (
              <Fragment key={l.id}>
                <li className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0 text-sm">
                    <p className="font-medium text-fg">
                      {leaveTypeLabel(l.type)}{" "}
                      <span
                        className={`ml-1 inline-flex rounded-full border px-2 py-0.5 text-xs font-semibold ${STATUS_TONE[l.status]}`}
                      >
                        {l.status}
                      </span>
                      {!l.paid && <span className="ml-2 text-xs font-normal text-fg-subtle">Unpaid</span>}
                    </p>
                    <p className="text-fg-muted">
                      {formatLeaveRange(l)} · {formatDays(l.totalDays)} {l.totalDays === 1 ? "day" : "days"}
                    </p>
                    {l.message && <p className="break-words text-xs text-fg-subtle">“{l.message}”</p>}
                    {l.managerMessage && <p className="break-words text-xs text-fg-subtle">Manager: “{l.managerMessage}”</p>}
                  </div>
                  {open && (
                    <div className="flex shrink-0 gap-2">
                      <button
                        type="button"
                        className={ghostBtn}
                        onClick={() => setEditingId(editingId === l.id ? null : l.id)}
                      >
                        {editingId === l.id ? "Close" : "Edit"}
                      </button>
                      <button type="button" className={ghostBtn} disabled={cancel.isPending} onClick={() => onCancel(l)}>
                        Cancel leave
                      </button>
                    </div>
                  )}
                </li>
                {open && editingId === l.id && (
                  <li>
                    <LeaveRecordEditor leave={l} onDone={() => setEditingId(null)} />
                  </li>
                )}
              </Fragment>
            );
          })}
        </ul>
      )}
    </PopupLayout>
  );
}
