import { useMemo, useState, type FormEvent } from "react";
import type { RotaLeave } from "../../../models";
import { useUpdateLeave } from "../../../react-query/rota";
import { leaveTypeLabel } from "../../../utils/rota/format";
import HalfToggle from "./HalfToggle";
import {
  ALL_TYPES,
  LONG_MESSAGE_MAX,
  buildUpdateBody,
  initialEditValues,
  validateEdit,
  type EditLeaveErrors,
  type EditLeaveValues,
} from "./leave.logic";
import { fieldClass, ghostBtn, labelClass, primaryBtn, showRotaError, showRotaSuccess } from "../staff/notify";

type Props = { leave: RotaLeave; onDone: () => void };

function Err({ text }: { text?: string }) {
  return text ? (
    <span role="alert" className="text-xs text-rose-500">
      {text}
    </span>
  ) : null;
}

/** Inline editor for one requested or approved record (manager only). */
export default function LeaveRecordEditor({ leave, onDone }: Props) {
  const update = useUpdateLeave();
  const initial = useMemo(() => initialEditValues(leave), [leave]);
  const [values, setValues] = useState<EditLeaveValues>(initial);
  const [errors, setErrors] = useState<EditLeaveErrors>({});
  const [busy, setBusy] = useState(false);
  const patch = (p: Partial<EditLeaveValues>) => setValues((v) => ({ ...v, ...p }));

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const found = validateEdit(values);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    const body = buildUpdateBody(initial, values);
    if (Object.keys(body).length === 0) return onDone();
    try {
      setBusy(true);
      await update.mutateAsync({ id: leave.id, body });
      showRotaSuccess("Leave updated");
      onDone();
    } catch (err) {
      showRotaError(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4 bg-panel-raised px-4 py-4">
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="flex flex-col gap-1.5">
          <label htmlFor={`edit-type-${leave.id}`} className={labelClass}>
            Type
          </label>
          <select
            id={`edit-type-${leave.id}`}
            className={fieldClass}
            value={values.type}
            onChange={(e) => patch({ type: e.target.value as EditLeaveValues["type"] })}
          >
            {ALL_TYPES.map((t) => (
              <option key={t} value={t}>
                {leaveTypeLabel(t)}
              </option>
            ))}
          </select>
        </div>
        {(["start", "end"] as const).map((k) => (
          <div key={k} className="flex flex-col gap-1.5">
            <label htmlFor={`edit-${k}-${leave.id}`} className={labelClass}>
              {k === "start" ? "Start date" : "End date"}
            </label>
            <div className="flex items-center gap-2">
              <input
                id={`edit-${k}-${leave.id}`}
                type="date"
                className={fieldClass}
                value={k === "start" ? values.startDate : values.endDate}
                onChange={(e) => patch(k === "start" ? { startDate: e.target.value } : { endDate: e.target.value })}
              />
              <HalfToggle
                id={`edit-${k}-half-${leave.id}`}
                kind={k}
                value={k === "start" ? values.startHalf : values.endHalf}
                onChange={(h) => patch(k === "start" ? { startHalf: h } : { endHalf: h })}
              />
            </div>
            <Err text={k === "start" ? errors.startDate : errors.endDate} />
          </div>
        ))}
      </div>
      <div className="flex gap-2" role="group" aria-label="Paid or unpaid">
        {[true, false].map((p) => (
          <button
            key={String(p)}
            type="button"
            aria-pressed={values.paid === p}
            onClick={() => patch({ paid: p })}
            className={`min-h-10 rounded-full border px-3 py-1.5 text-sm font-semibold transition ${
              values.paid === p
                ? "border-main-color bg-main-color/15 text-main-color"
                : "border-line text-fg-muted hover:bg-hover hover:text-fg"
            }`}
          >
            {p ? "Paid" : "Unpaid"}
          </button>
        ))}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <label htmlFor={`edit-msg-${leave.id}`} className={labelClass}>
            Message — Visible to the employee
          </label>
          <textarea
            id={`edit-msg-${leave.id}`}
            rows={2}
            className={fieldClass}
            value={values.message}
            onChange={(e) => patch({ message: e.target.value })}
          />
          <Err text={errors.message} />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor={`edit-reply-${leave.id}`} className={labelClass}>
            Manager message — Visible to the employee
          </label>
          <textarea
            id={`edit-reply-${leave.id}`}
            rows={2}
            maxLength={LONG_MESSAGE_MAX + 50}
            className={fieldClass}
            value={values.managerMessage}
            onChange={(e) => patch({ managerMessage: e.target.value })}
          />
          <Err text={errors.managerMessage} />
        </div>
      </div>
      <div className="flex justify-end gap-3">
        <button type="button" className={ghostBtn} onClick={onDone}>
          Close
        </button>
        <button type="submit" className={primaryBtn} disabled={busy}>
          Save changes
        </button>
      </div>
    </form>
  );
}
