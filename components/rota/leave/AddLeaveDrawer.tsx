import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import PopupLayout from "../../../layouts/PopupLayout";
import type {
  AddLeaveResult,
  LeavePreview,
  LeaveType,
  RotaLocation,
  ShiftAction,
} from "../../../models";
import { useAddLeave, usePreviewLeave } from "../../../react-query/rota";
import { leaveTypeLabel } from "../../../utils/rota/format";
import ClashingShifts from "./ClashingShifts";
import HalfToggle from "./HalfToggle";
import WhoElseIsOff from "./WhoElseIsOff";
import {
  MESSAGE_MAX,
  MORE_TYPES,
  PREVIEW_CAP,
  VISIBLE_TYPES,
  buildAddPayload,
  canSubmitAdd,
  initialAddValues,
  isValidSpan,
  mergePreviews,
  previewTargets,
  submitLabel,
  validateAddLeave,
  type AddLeaveErrors,
  type AddLeaveValues,
} from "./leave.logic";
import { fieldClass, ghostBtn, labelClass, primaryBtn, showRotaError, showRotaSuccess } from "../staff/notify";

type Props = {
  staff: { id: string; name: string }[];
  locations: RotaLocation[];
  onClose: () => void;
};

const pill = (active: boolean) =>
  `rounded-full border px-3 py-1.5 text-sm font-semibold transition ${
    active
      ? "border-main-color bg-main-color/15 text-main-color"
      : "border-line text-fg-muted hover:bg-hover hover:text-fg"
  }`;

function Err({ text }: { text?: string }) {
  return text ? (
    <span role="alert" className="text-xs text-rose-500">
      {text}
    </span>
  ) : null;
}

export default function AddLeaveDrawer({ staff, locations, onClose }: Props) {
  const add = useAddLeave();
  const previewMutation = usePreviewLeave();
  const previewRef = useRef(previewMutation.mutateAsync);
  previewRef.current = previewMutation.mutateAsync;

  const [values, setValues] = useState<AddLeaveValues>(initialAddValues);
  const [errors, setErrors] = useState<AddLeaveErrors>({});
  const [showMore, setShowMore] = useState(false);
  const [shiftAction, setShiftAction] = useState<ShiftAction | null>(null);
  const [preview, setPreview] = useState<LeavePreview | null>(null);
  const [previewing, setPreviewing] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [result, setResult] = useState<AddLeaveResult | null>(null);
  const [busy, setBusy] = useState(false);
  const patch = (p: Partial<AddLeaveValues>) => setValues((v) => ({ ...v, ...p }));

  const nameOf = useMemo(() => new Map(staff.map((s) => [s.id, s.name])), [staff]);
  const targets = previewTargets(values.staffIds);
  const previewKey = isValidSpan(values)
    ? [targets.join(","), values.startDate, values.startHalf, values.endDate, values.endHalf].join("|")
    : "";

  useEffect(() => {
    if (!previewKey) {
      setPreview(null);
      setPreviewError(null);
      setPreviewing(false);
      return;
    }
    const [ids, startDate, startHalf, endDate, endHalf] = previewKey.split("|");
    if (!ids) {
      setPreview(null);
      return;
    }
    let live = true;
    setPreviewing(true);
    setPreviewError(null);
    Promise.allSettled(
      ids.split(",").map((staffId) =>
        previewRef.current({
          staffId,
          startDate,
          startHalf: startHalf as "am" | "pm",
          endDate,
          endHalf: endHalf as "am" | "pm",
        }),
      ),
    ).then((settled) => {
      if (!live) return;
      setPreviewing(false);
      const ok = settled.flatMap((s) => (s.status === "fulfilled" ? [s.value] : []));
      const first = settled[0];
      if (first.status === "rejected") {
        const reason = first.reason as { message?: string | string[] } | undefined;
        const m = Array.isArray(reason?.message) ? reason?.message[0] : reason?.message;
        setPreviewError(m || "Could not count the days");
      }
      // Days come from the first person only; if theirs failed the label stays "Add leave".
      if (ok.length === 0) return setPreview(null);
      const merged = mergePreviews(ok);
      setPreview(first.status === "fulfilled" ? merged : { ...merged, totalDays: 0, days: [] });
    });
    return () => {
      live = false;
    };
  }, [previewKey]);

  const clashes = preview?.clashingShifts ?? [];
  useEffect(() => {
    if (clashes.length === 0) setShiftAction(null);
  }, [clashes.length]);

  const totalDays = preview && preview.totalDays > 0 ? preview.totalDays : null;
  const canSubmit = canSubmitAdd(values, clashes.length, shiftAction) && !busy;

  const toggleStaff = (id: string) =>
    patch({
      staffIds: values.staffIds.includes(id) ? values.staffIds.filter((x) => x !== id) : [...values.staffIds, id],
    });

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const found = validateAddLeave(values);
    setErrors(found);
    if (Object.keys(found).length > 0 || !canSubmit) return;
    try {
      setBusy(true);
      const res = await add.mutateAsync(buildAddPayload(values, clashes.length, shiftAction));
      if (res.skipped.length === 0) {
        showRotaSuccess(`${res.created} leave ${res.created === 1 ? "record" : "records"} added`);
        onClose();
      } else {
        setResult(res);
      }
    } catch (err) {
      showRotaError(err);
    } finally {
      setBusy(false);
    }
  };

  const typeButton = (t: LeaveType) => (
    <button
      key={t}
      type="button"
      aria-pressed={values.type === t}
      className={pill(values.type === t)}
      onClick={() => patch({ type: t })}
    >
      {leaveTypeLabel(t)}
    </button>
  );
  const moreActive = MORE_TYPES.includes(values.type);

  if (result) {
    return (
      <PopupLayout title="Leave added" maxWidthClassName="max-w-lg" onClose={onClose}>
        <div className="flex flex-col gap-4 text-sm text-fg">
          <p>
            {result.created} leave {result.created === 1 ? "record" : "records"} added.
          </p>
          <div role="alert" className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3">
            <p className="font-semibold text-amber-500">
              {result.skipped.length} {result.skipped.length === 1 ? "person was" : "people were"} skipped
            </p>
            <ul className="mt-1 space-y-1 text-fg-muted">
              {result.skipped.map((s) => (
                <li key={s.staffId}>
                  <span className="font-medium text-fg">{nameOf.get(s.staffId) ?? s.staffId}</span> — {s.reason}
                </li>
              ))}
            </ul>
          </div>
          <div className="flex justify-end">
            <button type="button" className={primaryBtn} onClick={onClose}>
              Done
            </button>
          </div>
        </div>
      </PopupLayout>
    );
  }

  const note =
    values.staffIds.length > 1
      ? `Days shown for ${nameOf.get(values.staffIds[0]) ?? "the first person"}.${
          values.staffIds.length > PREVIEW_CAP
            ? ` Clashes and who else is off are checked for the first ${PREVIEW_CAP} of ${values.staffIds.length} selected.`
            : ""
        }`
      : undefined;

  return (
    <PopupLayout title="Add leave" maxWidthClassName="max-w-4xl" onClose={onClose}>
      <form onSubmit={onSubmit} noValidate className="grid gap-5 md:grid-cols-[1fr_16rem]">
        <div className="flex min-w-0 flex-col gap-5">
          <div className="flex flex-col gap-1.5">
            <span className={labelClass}>Employees</span>
            <div className="flex max-h-40 flex-wrap gap-2 overflow-y-auto">
              {staff.map((s) => {
                const on = values.staffIds.includes(s.id);
                return (
                  <label
                    key={s.id}
                    className={`inline-flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-1.5 text-sm ${
                      on ? "border-main-color bg-main-color/10 text-fg" : "border-line text-fg-muted hover:bg-hover"
                    }`}
                  >
                    <input
                      type="checkbox"
                      data-staff={s.id}
                      className="accent-main-color"
                      checked={on}
                      onChange={() => toggleStaff(s.id)}
                    />
                    {s.name}
                  </label>
                );
              })}
              {staff.length === 0 && <span className="text-xs text-fg-subtle">No staff to choose from.</span>}
            </div>
            <Err text={errors.staffIds} />
          </div>

          <div className="flex flex-col gap-1.5">
            <span className={labelClass}>Type</span>
            <div className="flex flex-wrap items-center gap-2">
              {VISIBLE_TYPES.map(typeButton)}
              <button
                type="button"
                aria-expanded={showMore}
                className={pill(moreActive)}
                onClick={() => setShowMore((s) => !s)}
              >
                More ▾
              </button>
            </div>
            {(showMore || moreActive) && <div className="flex flex-wrap gap-2">{MORE_TYPES.map(typeButton)}</div>}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            {(["start", "end"] as const).map((k) => {
              const date = k === "start" ? values.startDate : values.endDate;
              const half = k === "start" ? values.startHalf : values.endHalf;
              return (
                <div key={k} className="flex flex-col gap-1.5">
                  <label htmlFor={`leave-${k}`} className={labelClass}>
                    {k === "start" ? "Start date" : "End date"}
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      id={`leave-${k}`}
                      type="date"
                      className={fieldClass}
                      value={date}
                      onChange={(e) => patch(k === "start" ? { startDate: e.target.value } : { endDate: e.target.value })}
                    />
                    <HalfToggle
                      id={`leave-${k}-half`}
                      kind={k}
                      value={half}
                      onChange={(h) => patch(k === "start" ? { startHalf: h } : { endHalf: h })}
                    />
                  </div>
                  <Err text={k === "start" ? errors.startDate : errors.endDate} />
                </div>
              );
            })}
          </div>

          <div className="flex flex-col gap-1.5">
            <span className={labelClass}>Pay</span>
            <div role="group" aria-label="Paid or unpaid" className="flex gap-2">
              {[true, false].map((p) => (
                <button
                  key={String(p)}
                  type="button"
                  aria-pressed={values.paid === p}
                  className={pill(values.paid === p)}
                  onClick={() => patch({ paid: p })}
                >
                  {p ? "Paid" : "Unpaid"}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="leave-message" className={labelClass}>
              Message (optional) — Visible to the employee
            </label>
            <textarea
              id="leave-message"
              rows={3}
              className={fieldClass}
              value={values.message}
              onChange={(e) => patch({ message: e.target.value })}
            />
            <div className="flex justify-between">
              <Err text={errors.message} />
              <span
                className={`ml-auto text-xs ${values.message.length > MESSAGE_MAX ? "text-rose-500" : "text-fg-subtle"}`}
              >
                {values.message.length}/{MESSAGE_MAX}
              </span>
            </div>
          </div>

          {clashes.length > 0 && (
            <ClashingShifts
              shifts={clashes}
              locations={locations}
              value={shiftAction}
              onChange={setShiftAction}
              name="add-shift-action"
            />
          )}
          {previewError && (
            <p role="alert" className="text-sm text-amber-500">
              {previewError}
            </p>
          )}

          <div className="flex justify-end gap-3">
            <button type="button" className={ghostBtn} onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className={primaryBtn} disabled={!canSubmit}>
              {submitLabel(totalDays)}
            </button>
          </div>
        </div>

        <WhoElseIsOff
          othersOff={preview?.othersOff ?? []}
          loading={previewing}
          ready={preview !== null}
          note={note}
        />
      </form>
    </PopupLayout>
  );
}
