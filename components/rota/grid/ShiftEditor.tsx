import moment from "moment-timezone";
import { useState, type FormEvent } from "react";
import Swal from "sweetalert2";
import PopupLayout from "../../../layouts/PopupLayout";
import type { RotaJobRole, RotaShift } from "../../../models/rota.model";
import {
  useCreateRotaShift,
  useDeleteRotaShift,
  useUpdateRotaShift,
} from "../../../react-query/rota";
import { rotaErrorMessage } from "../../../utils/rota/format";
import { localToIso, shiftLocalDate } from "../../../utils/rota/grid";
import { fieldClass, ghostBtn, labelClass, primaryBtn } from "../staff/notify";
import { toastWarnings } from "./gridToast";

export type EditorPerson = {
  id: string;
  name: string;
  jobRoleIds: string[];
  defaultJobRoleId: string | null;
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
  const startRole = shift
    ? shift.jobRoleId ?? ""
    : person.defaultJobRoleId && person.jobRoleIds.includes(person.defaultJobRoleId)
      ? person.defaultJobRoleId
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

  const pickRole = (id: string) => {
    setRoleId(id);
    const role = roleById.get(id);
    if (!breakEdited && role) setBreakText(String(role.defaultBreakMinutes));
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (!TIME_RE.test(start) || !TIME_RE.test(end)) return setError("Enter a start and end time");
    if (start === end) return setError("End time must differ from start time");
    if (!/^\d+$/.test(breakText.trim())) return setError("Break must be a whole number of minutes");
    const breakMinutes = Number(breakText.trim());

    let startAt: string;
    let endAt: string;
    try {
      startAt = localToIso(day, start, timezone);
      // End at or before the start means the next calendar day (at most 24 h long).
      endAt = localToIso(end > start ? day : nextDay(day), end, timezone);
    } catch {
      return setError("Enter a valid start and end time");
    }
    const minutes = moment(endAt).diff(moment(startAt), "minutes");
    if (breakMinutes >= minutes) return setError("Break must be shorter than the shift");
    if (note.length > 500) return setError("Note must be at most 500 characters");

    setError(null);
    try {
      const fields = {
        startAt,
        endAt,
        breakMinutes,
        jobRoleId: roleId || null,
        note: note.trim() === "" ? null : note.trim(),
      };
      const res = shift
        ? await update.mutateAsync({ id: shift.id, body: { ...fields, ...(publish && !shift.published ? { published: true } : {}) } })
        : await create.mutateAsync({ locationId, staffId: person.id, ...fields, published: publish });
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

  return (
    <PopupLayout
      title={editing ? "Edit shift" : "Add shift"}
      subtitle={`${person.name} · ${dayLabel}`}
      maxWidthClassName="max-w-md"
      onClose={onClose}
    >
      <form onSubmit={submit} className="flex flex-col gap-4 text-fg" noValidate>
        <div className="grid grid-cols-2 gap-3">
          <div className="flex flex-col gap-1">
            <label htmlFor="shift-start" className={labelClass}>Start</label>
            <input id="shift-start" type="time" className={fieldClass} value={start} onChange={(e) => setStart(e.target.value)} />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="shift-end" className={labelClass}>End</label>
            <input id="shift-end" type="time" className={fieldClass} value={end} onChange={(e) => setEnd(e.target.value)} />
          </div>
        </div>
        {end && start && end < start && (
          <p className="-mt-2 text-xs text-fg-muted">Ends the next day.</p>
        )}
        <div className="grid grid-cols-2 gap-3">
          <div className="flex flex-col gap-1">
            <label htmlFor="shift-role" className={labelClass}>Job role</label>
            <select id="shift-role" className={fieldClass} value={roleId} onChange={(e) => pickRole(e.target.value)}>
              <option value="">No role</option>
              {roleOptions.map((r) => (
                <option key={r.id} value={r.id}>{r.name}</option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="shift-break" className={labelClass}>Break (minutes)</label>
            <input
              id="shift-break"
              type="text"
              inputMode="numeric"
              className={fieldClass}
              value={breakText}
              onChange={(e) => {
                setBreakEdited(true);
                setBreakText(e.target.value);
              }}
            />
          </div>
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="shift-note" className={labelClass}>Note</label>
          <textarea id="shift-note" rows={2} maxLength={500} className={fieldClass} value={note} onChange={(e) => setNote(e.target.value)} />
        </div>
        <label htmlFor="shift-publish" className="flex items-center gap-2 text-sm">
          <input
            id="shift-publish"
            type="checkbox"
            className="h-4 w-4 accent-main-color"
            checked={publish}
            disabled={!!shift?.published}
            onChange={(e) => setPublish(e.target.checked)}
          />
          <span>Publish now{shift?.published ? " (already published)" : ""}</span>
        </label>
        {error && (
          <p role="alert" className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-sm text-rose-500">
            {error}
          </p>
        )}
        <div className="flex items-center justify-between gap-3">
          {editing ? (
            <button type="button" className="rounded-full border border-rose-500/40 px-4 py-2 text-sm font-semibold text-rose-500 transition hover:bg-rose-500/10 disabled:opacity-50" disabled={busy} onClick={del}>
              Delete
            </button>
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            <button type="button" className={ghostBtn} onClick={onClose}>Cancel</button>
            <button type="submit" className={primaryBtn} disabled={busy}>
              {busy ? "Saving…" : "Save"}
            </button>
          </div>
        </div>
      </form>
    </PopupLayout>
  );
}
