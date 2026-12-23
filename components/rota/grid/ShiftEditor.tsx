import moment from "moment-timezone";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { FiArrowRight, FiClock, FiTrash2 } from "react-icons/fi";
import { IoClose } from "react-icons/io5";
import Swal from "../../ui/swal";
import PopupLayout from "../../../layouts/PopupLayout";
import type { RotaJobRole, RotaShift } from "../../../models/rota.model";
import {
  useCreateRotaShift,
  useDeleteRotaShift,
  useUpdateRotaShift,
} from "../../../react-query/rota";
import { rotaErrorMessage } from "../../../utils/rota/format";
import { localToIso, shiftLocalDate } from "../../../utils/rota/grid";
import { fieldClass, labelClass } from "../staff/notify";
import { initials } from "./gridModel";
import { toastWarnings } from "./gridToast";

export type EditorPerson = {
  id: string;
  name: string;
  jobRoleIds: string[];
};

export type ShiftEditorProps = {
  locationId: string;
  timezone: string;
  person: EditorPerson;
  /** Local date (location zone) of the clicked cell; ignored when editing. */
  date: string;
  /** null = create. */
  shift: RotaShift | null;
  jobRoles: RotaJobRole[];
  onClose: () => void;
};

const DATE_FMT = "YYYY-MM-DD";
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const BREAK_PRESETS = [0, 15, 30, 45, 60];

/** 480 -> "8h", 450 -> "7h 30m", 45 -> "45m". */
function duration(minutes: number) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h && m ? `${h}h ${m}m` : h ? `${h}h` : `${m}m`;
}

function nextDay(date: string) {
  return moment.utc(date, DATE_FMT, true).add(1, "days").format(DATE_FMT);
}

export default function ShiftEditor({ locationId, timezone, person, date, shift, jobRoles, onClose }: ShiftEditorProps) {
  const create = useCreateRotaShift();
  const update = useUpdateRotaShift();
  const remove = useDeleteRotaShift();
  const editing = !!shift;
  const day = shift ? shiftLocalDate(shift.startAt, timezone) : date;

  const roleOptions = jobRoles.filter(
    (r) => person.jobRoleIds.includes(r.id) || r.id === shift?.jobRoleId,
  );
  const roleById = new Map(jobRoles.map((r) => [r.id, r]));
  // A new shift takes the person's role when they have only one; otherwise the manager picks.
  const startRole = shift
    ? shift.jobRoleId ?? ""
    : roleOptions.length === 1
      ? roleOptions[0].id
      : "";

  const [start, setStart] = useState(shift ? moment.tz(shift.startAt, timezone).format("HH:mm") : "09:00");
  const [end, setEnd] = useState(shift ? moment.tz(shift.endAt, timezone).format("HH:mm") : "17:00");
  const [roleId, setRoleId] = useState(startRole);
  const [breakText, setBreakText] = useState(
    String(shift ? shift.breakMinutes : roleById.get(startRole)?.defaultBreakMinutes ?? 0),
  );
  // A saved break counts as already chosen; a new shift follows the role until the user types.
  const [breakEdited, setBreakEdited] = useState(editing);
  const [note, setNote] = useState(shift?.note ?? "");
  const [publish, setPublish] = useState(shift?.published ?? false);
  const [error, setError] = useState<string | null>(null);

  const busy = create.isPending || update.isPending || remove.isPending;
  const durationMinutes = shift ? moment(shift.endAt).diff(moment(shift.startAt), "minutes") : 0;
  // A shift of 24 h or more cannot be re-expressed with two clock times, so its times are not editable here.
  const timesLocked = !!shift && durationMinutes >= 1440;

  const startRef = useRef<HTMLInputElement>(null);
  const busyRef = useRef(busy);
  busyRef.current = busy;
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const shiftId = shift?.id;

  useEffect(() => {
    // Modal focus handling: focus Start on open, give focus back to the opener on close.
    const opener = document.activeElement as HTMLElement | null;
    startRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || busyRef.current) return;
      if (document.querySelector(".swal2-popup:not(.swal2-toast)")) return; // a modal alert owns Escape; toasts do not
      closeRef.current();
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      const selector = shiftId
        ? '[data-shift-id="' + shiftId + '"]'
        : 'td[data-staff="' + person.id + '"][data-date="' + date + '"]';
      const target =
        opener && opener.isConnected && opener !== document.body
          ? opener
          : (document.querySelector(selector) as HTMLElement | null);
      target?.focus();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pickRole = (id: string) => {
    setRoleId(id);
    const role = roleById.get(id);
    if (!breakEdited && role) setBreakText(String(role.defaultBreakMinutes));
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (!timesLocked) {
      if (!TIME_RE.test(start) || !TIME_RE.test(end)) return setError("Enter a start and end time");
      if (start === end) return setError("End time must differ from start time");
    }
    if (!/^\d+$/.test(breakText.trim())) return setError("Break must be a whole number of minutes");
    const breakMinutes = Number(breakText.trim());

    let startAt = shift?.startAt ?? "";
    let endAt = shift?.endAt ?? "";
    if (!timesLocked) {
      try {
        startAt = localToIso(day, start, timezone);
        // End at or before the start means the next calendar day (at most 24 h long).
        endAt = localToIso(end > start ? day : nextDay(day), end, timezone);
      } catch {
        return setError("Enter a valid start and end time");
      }
    }
    const minutes = moment(endAt).diff(moment(startAt), "minutes");
    if (breakMinutes >= minutes) return setError("Break must be shorter than the shift");
    if (note.length > 500) return setError("Note must be at most 500 characters");

    setError(null);
    try {
      const fields = {
        breakMinutes,
        jobRoleId: roleId || null,
        note: note.trim() === "" ? null : note.trim(),
      };
      const res = shift
        ? await update.mutateAsync({ id: shift.id, body: { ...(timesLocked ? {} : { startAt, endAt }), ...fields, ...(publish && !shift.published ? { published: true } : {}) } })
        : await create.mutateAsync({ locationId, staffId: person.id, startAt, endAt, ...fields, published: publish });
      toastWarnings(res.warnings ?? []);
      onClose();
    } catch (err) {
      setError(rotaErrorMessage(err));
    }
  };

  const del = async () => {
    if (!shift || busy) return;
    const answer = await Swal.fire({
      title: "Delete this shift?",
      text: `${person.name}'s shift will be removed.`,
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "Delete",
    });
    if (!answer?.isConfirmed) return;
    try {
      await remove.mutateAsync({ id: shift.id });
      onClose();
    } catch (err) {
      setError(rotaErrorMessage(err));
    }
  };

  const dayLabel = moment.utc(day, DATE_FMT, true).format("ddd D MMM");

  const mins = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
  const length = timesLocked
    ? durationMinutes
    : TIME_RE.test(start) && TIME_RE.test(end) && start !== end
      ? (mins(end) - mins(start) + 1440) % 1440
      : null;
  const breakValue = /^\d+$/.test(breakText.trim()) ? Number(breakText.trim()) : null;
  const paid = length !== null && breakValue !== null && breakValue < length ? length - breakValue : null;
  const overnight = !timesLocked && TIME_RE.test(start) && TIME_RE.test(end) && end < start;

  return (
    <PopupLayout shell={false} onClose={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="shift-editor-title"
        className="flex max-h-[90dvh] w-[calc(100vw-2rem)] max-w-md flex-col overflow-hidden rounded-2xl border border-line bg-panel text-fg shadow-2xl"
      >
        <header className="flex shrink-0 items-center justify-between gap-3 border-b border-line px-5 py-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <span
              aria-hidden="true"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-main-color/15 text-sm font-semibold text-main-color"
            >
              {initials(person.name)}
            </span>
            <div className="min-w-0">
              <h2 id="shift-editor-title" className="text-base font-semibold tracking-tight text-fg">
                {editing ? "Edit shift" : "Add shift"}
              </h2>
              <p className="mt-0.5 truncate text-xs text-fg-muted">{person.name + " · " + dayLabel}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-fg-muted transition hover:bg-hover hover:text-fg"
            aria-label="Close"
          >
            <IoClose className="text-xl" />
          </button>
        </header>
        <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col text-fg" noValidate>
          <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-5 py-5 sm:px-6">
            <div>
              <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-2">
                <div className="flex flex-col gap-1">
                  <label htmlFor="shift-start" className={labelClass}>Start</label>
                  <input id="shift-start" ref={startRef} type="time" disabled={timesLocked} className={fieldClass} value={start} onChange={(e) => setStart(e.target.value)} />
                </div>
                <FiArrowRight aria-hidden="true" className="mb-3.5 text-fg-subtle" size={16} />
                <div className="flex flex-col gap-1">
                  <label htmlFor="shift-end" className={labelClass}>End</label>
                  <input id="shift-end" type="time" disabled={timesLocked} className={fieldClass} value={end} onChange={(e) => setEnd(e.target.value)} />
                </div>
              </div>
              {length !== null && (
                <p aria-live="polite" className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-fg-muted">
                  <FiClock aria-hidden="true" size={12} />
                  <span>{duration(length)} long</span>
                  {paid !== null && <span className="font-semibold text-fg">· {duration(paid)} paid</span>}
                  {overnight && (
                    <span className="rounded-full bg-main-color/15 px-2 py-0.5 font-semibold text-main-color">Ends the next day</span>
                  )}
                </p>
              )}
              {timesLocked && (
                <p className="mt-2 text-xs text-fg-muted">
                  This shift is 24 hours or longer, so its times cannot be changed here. Delete it and add a new one to change them.
                </p>
              )}
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="shift-role" className={labelClass}>Job role</label>
              <div className="relative">
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3 top-1/2 h-2.5 w-2.5 -translate-y-1/2 rounded-full border border-line-strong"
                  style={roleById.get(roleId) ? { backgroundColor: roleById.get(roleId)!.colour, borderColor: "transparent" } : undefined}
                />
                <select id="shift-role" className={`${fieldClass} pl-8`} value={roleId} onChange={(e) => pickRole(e.target.value)}>
                  <option value="">No role</option>
                  {roleOptions.map((r) => (
                    <option key={r.id} value={r.id}>{r.name}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="shift-break" className={labelClass}>Break (minutes)</label>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  id="shift-break"
                  type="text"
                  inputMode="numeric"
                  className={`${fieldClass} !w-20 text-center tabular-nums`}
                  value={breakText}
                  onChange={(e) => {
                    setBreakEdited(true);
                    setBreakText(e.target.value);
                  }}
                />
                <div className="flex flex-wrap gap-1" role="group" aria-label="Common breaks">
                  {BREAK_PRESETS.map((m) => (
                    <button
                      key={m}
                      type="button"
                      aria-pressed={breakText.trim() === String(m)}
                      onClick={() => {
                        setBreakEdited(true);
                        setBreakText(String(m));
                      }}
                      className={`h-10 rounded-lg border px-2.5 text-xs font-semibold tabular-nums transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-main-color ${
                        breakText.trim() === String(m)
                          ? "border-main-color bg-main-color/15 text-main-color"
                          : "border-line text-fg-muted hover:bg-hover hover:text-fg"
                      }`}
                    >
                      {m === 0 ? "None" : `${m}m`}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="shift-note" className={labelClass}>
                Note <span className="font-normal text-fg-subtle">(optional)</span>
              </label>
              <textarea id="shift-note" rows={2} maxLength={500} className={fieldClass} value={note} onChange={(e) => setNote(e.target.value)} />
            </div>

            <label
              htmlFor="shift-publish"
              className={`flex items-center justify-between gap-3 rounded-xl border border-line px-3 py-2.5 ${shift?.published ? "opacity-70" : "cursor-pointer hover:bg-hover"}`}
            >
              <span className="min-w-0">
                <span className="block text-sm font-semibold text-fg">
                  {shift?.published ? "Published" : "Publish now"}
                </span>
                <span className="block text-xs text-fg-muted">
                  {shift?.published
                    ? "Staff can already see this shift."
                    : publish
                      ? "Staff will see this shift as soon as you save."
                      : "Saved as a draft that only managers can see."}
                </span>
              </span>
              <span className="relative inline-flex shrink-0 items-center">
                <input
                  id="shift-publish"
                  type="checkbox"
                  className="peer sr-only"
                  checked={publish}
                  disabled={!!shift?.published}
                  onChange={(e) => setPublish(e.target.checked)}
                />
                <span
                  aria-hidden="true"
                  className="h-6 w-11 rounded-full bg-line-strong transition after:absolute after:left-0.5 after:top-0.5 after:h-5 after:w-5 after:rounded-full after:bg-panel after:shadow after:transition-transform peer-checked:bg-main-color peer-checked:after:translate-x-5 peer-focus-visible:ring-2 peer-focus-visible:ring-main-color peer-focus-visible:ring-offset-2"
                />
              </span>
            </label>

            {error && (
              <p role="alert" className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-sm text-rose-500">
                {error}
              </p>
            )}
          </div>

          <footer className="flex shrink-0 items-center justify-between gap-3 border-t border-line px-5 py-3 sm:px-6">
            {editing ? (
              <button
                type="button"
                className="inline-flex h-10 items-center gap-2 rounded-xl px-3 text-sm font-semibold text-rose-500 transition hover:bg-rose-500/10 disabled:opacity-50"
                disabled={busy}
                onClick={del}
              >
                <FiTrash2 aria-hidden="true" size={15} />
                <span>Delete</span>
              </button>
            ) : (
              <span />
            )}
            <div className="flex gap-2">
              <button
                type="button"
                className="h-10 rounded-xl border border-line px-4 text-sm font-semibold text-fg-muted transition hover:bg-hover hover:text-fg"
                onClick={onClose}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="h-10 rounded-xl border border-fg bg-fg px-5 text-sm font-semibold text-surface transition hover:border-main-color hover:bg-main-color hover:text-white active:scale-95 disabled:opacity-50"
                disabled={busy}
              >
                {busy ? "Saving…" : "Save"}
              </button>
            </div>
          </footer>
        </form>
      </div>
    </PopupLayout>
  );
}
