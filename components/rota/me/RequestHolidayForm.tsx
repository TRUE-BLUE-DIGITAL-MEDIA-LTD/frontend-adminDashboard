import { useEffect, useRef, useState, type FormEvent } from "react";
import PopupLayout from "../../../layouts/PopupLayout";
import type { HalfDay, LeavePreview, LeaveType } from "../../../models";
import { usePreviewLeave, useRequestLeave } from "../../../react-query/rota";
import { rotaErrorMessage } from "../../../utils/rota/format";
import HalfPick from "./HalfPick";
import LeaveTypePicker from "../leave/LeaveTypePicker";
import { isValidSpan } from "../leave/leave.logic";
import { fieldClass, ghostBtn, labelClass, primaryBtn, showRotaError, showRotaSuccess } from "../staff/notify";
import { dayCountLabel, exceedsBalanceByYear } from "./me.logic";

const MESSAGE_MAX = 500;
const DEBOUNCE_MS = 300;

type Props = {
  /** The viewer's own staff profile id. */
  staffId: string;
  /** Remaining allowance per UTC year; a missing or null year is never flagged. */
  remainingByYear: Record<number, number | null | undefined>;
  onClose: () => void;
};

type PreviewState =
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "ready"; total: number; days: LeavePreview["days"] }
  | { kind: "error"; message: string };

export default function RequestHolidayForm({ staffId, remainingByYear, onClose }: Props) {
  const request = useRequestLeave();
  const previewMutation = usePreviewLeave();
  const previewRef = useRef(previewMutation.mutateAsync);
  previewRef.current = previewMutation.mutateAsync;

  const [type, setType] = useState<LeaveType>("holiday");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [startHalf, setStartHalf] = useState<HalfDay>("am");
  const [endHalf, setEndHalf] = useState<HalfDay>("pm");
  const [message, setMessage] = useState("");
  const [state, setState] = useState<PreviewState>({ kind: "idle" });
  const [busy, setBusy] = useState(false);

  const valid = isValidSpan({ startDate, startHalf, endDate, endHalf });
  const dateError =
    startDate && endDate && !valid
      ? endDate < startDate
        ? "End date must not be before the start date"
        : "Leave must end after it starts"
      : null;

  useEffect(() => {
    if (!valid) {
      setState({ kind: "idle" });
      return;
    }
    let live = true; // false once a newer request supersedes this one: its answer is ignored
    setState({ kind: "loading" });
    const timer = setTimeout(() => {
      (previewRef.current({ staffId, startDate, startHalf, endDate, endHalf }) as Promise<LeavePreview>).then(
        (p) => live && setState({ kind: "ready", total: p.totalDays, days: p.days ?? [] }),
        (err) => live && setState({ kind: "error", message: rotaErrorMessage(err) }),
      );
    }, DEBOUNCE_MS);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [valid, staffId, startDate, startHalf, endDate, endHalf]);

  const tooLong = message.length > MESSAGE_MAX;
  const canSend = valid && state.kind === "ready" && !tooLong && !busy;
  // Only holiday uses up the allowance.
  const over = type === "holiday" && state.kind === "ready" && exceedsBalanceByYear(state.days, remainingByYear);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!canSend) return;
    const note = message.trim();
    try {
      setBusy(true);
      await request.mutateAsync({ type, startDate, startHalf, endDate, endHalf, ...(note ? { message: note } : {}) });
      showRotaSuccess("Leave requested");
      onClose();
    } catch (err) {
      showRotaError(err);
    } finally {
      setBusy(false);
    }
  };

  const dateField = (kind: "start" | "end") => {
    const value = kind === "start" ? startDate : endDate;
    const half = kind === "start" ? startHalf : endHalf;
    return (
      <div className="flex flex-col gap-1.5">
        <label htmlFor={`holiday-${kind}`} className={labelClass}>
          {kind === "start" ? "First day" : "Last day"}
        </label>
        <input
          id={`holiday-${kind}`}
          type="date"
          className={`${fieldClass} min-h-[44px]`}
          value={value}
          onChange={(e) => (kind === "start" ? setStartDate(e.target.value) : setEndDate(e.target.value))}
        />
        <HalfPick
          id={`holiday-${kind}-half`}
          kind={kind}
          value={half}
          onChange={kind === "start" ? setStartHalf : setEndHalf}
        />
      </div>
    );
  };

  return (
    <PopupLayout title="Request leave" maxWidthClassName="max-w-md" onClose={onClose}>
      <form onSubmit={onSubmit} noValidate className="flex min-w-0 flex-col gap-4">
        <LeaveTypePicker value={type} onChange={setType} />
        {dateField("start")}
        {dateField("end")}
        {dateError && (
          <p role="alert" className="text-xs text-rose-500">
            {dateError}
          </p>
        )}
        <div className="flex flex-col gap-1.5">
          <label htmlFor="holiday-message" className={labelClass}>
            Message (optional)
          </label>
          <textarea
            id="holiday-message"
            rows={3}
            className={fieldClass}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
          />
          {tooLong && (
            <span role="alert" className="text-xs text-rose-500">
              Keep the message to {MESSAGE_MAX} characters or fewer
            </span>
          )}
        </div>

        <div aria-live="polite" className="min-h-[2.5rem] rounded-xl border border-line bg-surface/40 px-3 py-2 text-sm">
          {state.kind === "idle" && <span className="text-fg-subtle">Choose your dates to see the days counted.</span>}
          {state.kind === "loading" && <span className="text-fg-subtle">Counting days…</span>}
          {state.kind === "ready" && <span className="font-semibold text-fg">{dayCountLabel(state.total)}</span>}
          {state.kind === "error" && <span className="text-rose-500">{state.message}</span>}
          {over && (
            <p className="mt-1 text-xs text-amber-800 dark:text-amber-500">This is more than your remaining balance</p>
          )}
        </div>

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" className={`${ghostBtn} min-h-[44px]`} onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className={`${primaryBtn} min-h-[44px]`} disabled={!canSend}>
            {busy ? "Sending…" : "Send request"}
          </button>
        </div>
      </form>
    </PopupLayout>
  );
}
