import { useEffect, useRef, useState, type FormEvent } from "react";
import PopupLayout from "../../../layouts/PopupLayout";
import type { LeavePreview, PendingLeave, RotaLocation, ShiftAction } from "../../../models";
import { useDecideLeave, usePreviewLeave } from "../../../react-query/rota";
import { formatDays, leaveTypeLabel } from "../../../utils/rota/format";
import ClashingShifts from "./ClashingShifts";
import {
  LONG_MESSAGE_MAX,
  buildDecideBody,
  decideEnabled,
  formatLeaveRange,
  isAlreadyDecided,
  type PreviewState,
} from "./leave.logic";
import { fieldClass, ghostBtn, labelClass, primaryBtn, showRotaError, showRotaSuccess } from "../staff/notify";

type Props = {
  leave: PendingLeave;
  approve: boolean;
  locations: RotaLocation[];
  onClose: () => void;
  /** Called after a failed decision (e.g. 409 Already decided) so the lists can refresh. */
  onFailed?: () => void;
};

export default function DecideLeaveDialog({ leave, approve, locations, onClose, onFailed }: Props) {
  const decide = useDecideLeave();
  const preview = usePreviewLeave();
  const previewRef = useRef(preview.mutateAsync);
  previewRef.current = preview.mutateAsync;

  const [state, setState] = useState<PreviewState>(approve ? "loading" : "idle");
  const [result, setResult] = useState<LeavePreview | null>(null);
  const [shiftAction, setShiftAction] = useState<ShiftAction | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!approve) return;
    let live = true;
    previewRef
      .current({
        staffId: leave.staffId,
        startDate: leave.startDate,
        startHalf: leave.startHalf,
        endDate: leave.endDate,
        endHalf: leave.endHalf,
      })
      .then((r) => {
        if (!live) return;
        setResult(r);
        setState("ready");
      })
      .catch(() => live && setState("error"));
    return () => {
      live = false;
    };
  }, [approve, leave.staffId, leave.startDate, leave.startHalf, leave.endDate, leave.endHalf]);

  const clashes = result?.clashingShifts ?? [];
  const enabled = decideEnabled(approve, state, clashes.length, shiftAction);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!enabled || busy) return;
    try {
      setBusy(true);
      await decide.mutateAsync({
        id: leave.id,
        body: buildDecideBody(approve, message, clashes.length, shiftAction),
      });
      showRotaSuccess(approve ? "Leave approved" : "Leave denied", leave.name);
      onClose();
    } catch (err) {
      showRotaError(err);
      if (isAlreadyDecided(err)) {
        // Lost the race: nothing left to decide here, so refresh behind the dialog and close.
        onFailed?.();
        onClose();
      } // any other error: stay open so the typed message is not lost
    } finally {
      setBusy(false);
    }
  };

  return (
    <PopupLayout
      title={`${approve ? "Approve" : "Deny"} leave`}
      subtitle={`${leave.name} · ${leaveTypeLabel(leave.type)} · ${formatLeaveRange(leave)} · ${formatDays(leave.totalDays)} ${leave.totalDays === 1 ? "day" : "days"}`}
      maxWidthClassName="max-w-lg"
      onClose={onClose}
    >
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
        {leave.message && (
          <p className="rounded-lg bg-panel-raised px-3 py-2 text-sm text-fg-muted">“{leave.message}”</p>
        )}
        {approve && state === "loading" && <p className="text-sm text-fg-subtle">Checking for clashing shifts…</p>}
        {approve && state === "error" && (
          <p role="alert" className="text-sm text-amber-800 dark:text-amber-500">
            Could not check for clashing shifts. Existing shifts will be kept.
          </p>
        )}
        {approve && clashes.length > 0 && (
          <ClashingShifts
            shifts={clashes}
            locations={locations}
            value={shiftAction}
            onChange={setShiftAction}
            name="decide-shift-action"
          />
        )}
        <div className="flex flex-col gap-1.5">
          <label htmlFor="decide-message" className={labelClass}>
            Message to {leave.name} (optional)
          </label>
          <textarea
            id="decide-message"
            rows={3}
            maxLength={LONG_MESSAGE_MAX}
            className={fieldClass}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
          />
        </div>
        <div className="flex justify-end gap-3">
          <button type="button" className={ghostBtn} onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className={primaryBtn} disabled={!enabled || busy}>
            {approve ? "Approve" : "Deny"}
          </button>
        </div>
      </form>
    </PopupLayout>
  );
}
