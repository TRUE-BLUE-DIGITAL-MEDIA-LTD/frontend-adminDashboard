import { useState, type FormEvent } from "react";
import Swal from "../../ui/swal";
import PopupLayout from "../../../layouts/PopupLayout";
import type {
  AddAttendanceBody,
  AttendanceDayRow,
  AttendanceView,
  DateStr,
  ShiftRef,
  UpdateAttendanceBody,
} from "../../../models";
import { useAddAttendance, useDeleteAttendance, useUpdateAttendance } from "../../../react-query/rota";
import { shiftLocalDate } from "../../../utils/rota/grid";
import { formatDate } from "../leave/leave.logic";
import { fieldClass, ghostBtn, labelClass, primaryBtn, showRotaError, showRotaSuccess } from "../staff/notify";
import { localInputToIso, shiftDate, timeIn } from "./attendance.logic";

/** A person the manager can enter attendance for, with their shifts on the viewed day. */
export type StaffOption = { id: string; name: string; shifts: ShiftRef[] };

type Props = {
  mode: "add" | "edit";
  /** edit: the row whose record is edited. add: a row to pre-fill from ("Not clocked in"), or null. */
  row: AttendanceDayRow | null;
  staff: StaffOption[];
  locationId: string;
  /** IANA zone of the viewed location; times are typed and shown in it. */
  timezone: string;
  /** The viewed day (in `timezone`). */
  date: DateStr;
  onClose: () => void;
};

export const NOTE_MAX = 500;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

/** The day's rows plus the rest of the staff list: one entry per person, by name. */
export function staffOptions(rows: AttendanceDayRow[], others: { id: string; name: string }[]): StaffOption[] {
  const byId = new Map<string, StaffOption>();
  for (const row of rows) {
    const entry = byId.get(row.staffId) ?? { id: row.staffId, name: row.name, shifts: [] };
    if (row.shift && !entry.shifts.some((s) => s.id === row.shift?.id)) entry.shifts.push(row.shift);
    byId.set(row.staffId, entry);
  }
  for (const o of others) if (!byId.has(o.id)) byId.set(o.id, { id: o.id, name: o.name, shifts: [] });
  return Array.from(byId.values()).sort((a, b) => a.name.localeCompare(b.name));
}

/** A clock-in may match a shift from this long before it starts (the server's matching window). */
const EARLY_IN_MS = 2 * 60 * 60 * 1000;

/**
 * The in time as an instant. Without a shift it is taken on `base`. With one, it is the day
 * (shift's own, the one before or after) that puts the time inside the shift's window
 * `[startAt - 2h, endAt]`: 00:10 for a 23:30 shift is after midnight, and 18:30 for a
 * 06:00-22:00 shift stays on the shift's day. When two days fit (a shift near 24 hours long),
 * `base` wins, then the one nearer the start. When none fits, the one nearest the start.
 */
function resolveIn(time: string, timezone: string, base: DateStr, shift: ShiftRef | undefined): string {
  if (!shift) return localInputToIso(base, time, timezone);
  const start = new Date(shift.startAt).getTime();
  const end = new Date(shift.endAt).getTime();
  const shiftDay = shiftLocalDate(shift.startAt, timezone);
  const candidates = [0, -1, 1]
    .map((offset) => {
      const day = shiftDate(shiftDay, offset);
      const iso = localInputToIso(day, time, timezone);
      const at = new Date(iso).getTime();
      return { day, iso, at, gap: Math.abs(at - start) };
    })
    .sort((a, b) => a.gap - b.gap);
  const fitting = candidates.filter((c) => c.at >= start - EARLY_IN_MS && c.at <= end);
  const pick = fitting.find((c) => c.day === base) ?? fitting[0] ?? candidates[0];
  return pick.iso;
}

/** The out time on the in time's day, or on the next day when that would not be after the in time. */
function resolveOut(inIso: string, time: string, timezone: string): string {
  const day = shiftLocalDate(inIso, timezone);
  const sameDay = localInputToIso(day, time, timezone);
  if (new Date(sameDay).getTime() > new Date(inIso).getTime()) return sameDay;
  return localInputToIso(shiftDate(day, 1), time, timezone);
}

const minuteOf = (iso: string | null) => (iso ? new Date(iso).toISOString().slice(0, 16) : "");

type Values = { staffId: string; shiftId: string; inTime: string; outTime: string; note: string };
type Errors = Partial<Record<keyof Values, string>>;

function Err({ text }: { text?: string }) {
  return text ? (
    <span role="alert" className="text-xs text-rose-500">
      {text}
    </span>
  ) : null;
}

type FormProps = Omit<Props, "mode"> & { record: AttendanceView | null };

function EditorForm({ record, row, staff, locationId, timezone, date, onClose }: FormProps) {
  const add = useAddAttendance();
  const update = useUpdateAttendance();
  const remove = useDeleteAttendance();

  const shiftsOf = (staffId: string): ShiftRef[] =>
    staff.find((s) => s.id === staffId)?.shifts ?? (row?.shift && row.staffId === staffId ? [row.shift] : []);

  const [initial] = useState<Values>(() => {
    if (!record) {
      return {
        staffId: row?.staffId ?? "",
        shiftId: row?.shift?.id ?? "",
        inTime: row?.shift ? timeIn(row.shift.startAt, timezone) : "",
        outTime: "",
        note: "",
      };
    }
    // A link that no longer counts (shift deleted, moved, reassigned) reads as "No shift".
    const linked = shiftsOf(record.staffId).some((s) => s.id === record.shiftId);
    return {
      staffId: record.staffId,
      shiftId: linked && record.shiftId ? record.shiftId : "",
      inTime: timeIn(record.clockInAt, timezone),
      outTime: record.clockOutAt ? timeIn(record.clockOutAt, timezone) : "",
      note: record.note ?? "",
    };
  });
  const [values, setValues] = useState<Values>(initial);
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);
  const patch = (p: Partial<Values>) => setValues((v) => ({ ...v, ...p }));

  const shifts = shiftsOf(values.staffId);
  const shift = shifts.find((s) => s.id === values.shiftId);
  const inChanged = values.inTime !== initial.inTime;
  const outChanged = values.outTime !== initial.outTime;

  const validate = (): Errors => {
    const found: Errors = {};
    if (!values.staffId) found.staffId = "Choose a person";
    if (!TIME.test(values.inTime)) found.inTime = "Enter the in time as HH:mm";
    if (values.outTime && !TIME.test(values.outTime)) found.outTime = "Enter the out time as HH:mm";
    else if (!values.outTime && record?.clockOutAt) found.outTime = "The out time cannot be removed. Change it instead.";
    else if (values.outTime && values.outTime === values.inTime && (!record || inChanged || outChanged))
      found.outTime = "The out time must differ from the in time";
    if (values.note.trim().length > NOTE_MAX) found.note = `${NOTE_MAX} characters or fewer`;
    return found;
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const found = validate();
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    let inIso: string;
    let outIso: string | undefined;
    try {
      // An untouched in time keeps its exact instant (seconds included).
      inIso =
        record && !inChanged
          ? record.clockInAt
          : resolveIn(values.inTime, timezone, record ? shiftLocalDate(record.clockInAt, timezone) : date, shift);
      outIso = values.outTime ? resolveOut(inIso, values.outTime, timezone) : undefined;
    } catch {
      setErrors({ inTime: "Enter the times as HH:mm" });
      return;
    }
    const note = values.note.trim();

    try {
      setBusy(true);
      if (!record) {
        const body: AddAttendanceBody = { staffId: values.staffId, clockInAt: inIso };
        if (shift) body.shiftId = shift.id;
        else body.locationId = locationId;
        if (outIso) body.clockOutAt = outIso;
        if (note) body.note = note;
        await add.mutateAsync(body);
        showRotaSuccess("Attendance added");
      } else {
        const body: UpdateAttendanceBody = {};
        if (inChanged && minuteOf(inIso) !== minuteOf(record.clockInAt)) body.clockInAt = inIso;
        if (outIso && (inChanged || outChanged) && minuteOf(outIso) !== minuteOf(record.clockOutAt)) body.clockOutAt = outIso;
        if (values.shiftId !== initial.shiftId) body.shiftId = values.shiftId || null;
        if (note !== initial.note.trim()) body.note = note || null;
        if (Object.keys(body).length === 0) return onClose();
        await update.mutateAsync({ id: record.id, body });
        showRotaSuccess("Attendance updated");
      }
      onClose();
    } catch (err) {
      showRotaError(err);
    } finally {
      setBusy(false);
    }
  };

  const onDelete = async () => {
    if (!record || busy) return;
    const res = await Swal.fire({
      title: "Delete this attendance record?",
      text: `${row?.name ?? "This person"}, in ${timeIn(record.clockInAt, timezone)}. The saved positions are deleted with it.`,
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "Delete",
      cancelButtonText: "Keep it",
    });
    if (!res?.isConfirmed) return;
    try {
      setBusy(true);
      await remove.mutateAsync({ id: record.id });
      showRotaSuccess("Attendance deleted");
      onClose();
    } catch (err) {
      showRotaError(err);
    } finally {
      setBusy(false);
    }
  };

  const nextDay = TIME.test(values.inTime) && TIME.test(values.outTime) && values.outTime < values.inTime;

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      {!record && (
        <div className="flex flex-col gap-1.5">
          <label htmlFor="att-staff" className={labelClass}>
            Person
          </label>
          <select
            id="att-staff"
            className={fieldClass}
            value={values.staffId}
            // A shift belongs to one person, so the link cannot carry over to another.
            onChange={(e) => patch({ staffId: e.target.value, shiftId: "" })}
          >
            <option value="">Choose a person</option>
            {staff.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
          <Err text={errors.staffId} />
        </div>
      )}

      <div className="flex flex-col gap-1.5">
        <label htmlFor="att-shift" className={labelClass}>
          Shift
        </label>
        <select id="att-shift" className={fieldClass} value={values.shiftId} onChange={(e) => patch({ shiftId: e.target.value })}>
          <option value="">No shift (unscheduled)</option>
          {shifts.map((s) => (
            <option key={s.id} value={s.id}>
              {`${timeIn(s.startAt, timezone)}–${timeIn(s.endAt, timezone)}`}
            </option>
          ))}
        </select>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="att-in" className={labelClass}>
            In
          </label>
          <input
            id="att-in"
            type="time"
            className={fieldClass}
            value={values.inTime}
            onChange={(e) => patch({ inTime: e.target.value })}
          />
          <Err text={errors.inTime} />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="att-out" className={labelClass}>
            Out (optional)
          </label>
          <input
            id="att-out"
            type="time"
            className={fieldClass}
            value={values.outTime}
            onChange={(e) => patch({ outTime: e.target.value })}
          />
          <Err text={errors.outTime} />
          {nextDay && <span className="text-xs text-fg-subtle">Earlier than the in time, so it counts as the next day.</span>}
        </div>
      </div>
      <p className="text-xs text-fg-subtle">
        Times are in {timezone}. A time entered here is saved without a GPS position and marked as entered by a manager.
      </p>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="att-note" className={labelClass}>
          Note (optional)
        </label>
        <textarea
          id="att-note"
          rows={3}
          className={fieldClass}
          value={values.note}
          onChange={(e) => patch({ note: e.target.value })}
        />
        <div className="flex justify-between">
          <Err text={errors.note} />
          <span className={`ml-auto text-xs ${values.note.trim().length > NOTE_MAX ? "text-rose-500" : "text-fg-subtle"}`}>
            {values.note.trim().length}/{NOTE_MAX}
          </span>
        </div>
      </div>

      <div className="flex items-center justify-end gap-3">
        {record && (
          <button
            type="button"
            data-delete
            className={`${ghostBtn} mr-auto !border-rose-500/40 !text-rose-500`}
            onClick={onDelete}
            disabled={busy}
          >
            Delete
          </button>
        )}
        <button type="button" className={ghostBtn} onClick={onClose}>
          Cancel
        </button>
        <button type="submit" className={primaryBtn} disabled={busy}>
          {record ? "Save changes" : "Add record"}
        </button>
      </div>
    </form>
  );
}

/** Manager's add / correct dialog for one attendance record. */
export default function AttendanceEditor({ mode, row, timezone, date, onClose, ...rest }: Props) {
  const records = mode === "edit" ? (row?.records ?? []) : [];
  const [recordId, setRecordId] = useState(records[0]?.id ?? "");
  const record = records.find((r) => r.id === recordId) ?? records[0] ?? null;
  if (mode === "edit" && !record) return null;

  const span = (r: AttendanceView) =>
    `${timeIn(r.clockInAt, timezone)}–${r.clockOutAt ? timeIn(r.clockOutAt, timezone) : "still clocked in"}`;

  return (
    <PopupLayout
      title={mode === "add" ? "Add attendance" : "Edit attendance"}
      subtitle={[mode === "edit" ? row?.name : null, formatDate(date)].filter(Boolean).join(" · ")}
      maxWidthClassName="max-w-lg"
      onClose={onClose}
    >
      <div className="flex flex-col gap-4">
        {records.length > 1 && record && (
          <div className="flex flex-col gap-1.5">
            <label htmlFor="att-record" className={labelClass}>
              Record
            </label>
            <select id="att-record" className={fieldClass} value={record.id} onChange={(e) => setRecordId(e.target.value)}>
              {records.map((r) => (
                <option key={r.id} value={r.id}>
                  {span(r)}
                </option>
              ))}
            </select>
          </div>
        )}
        <EditorForm
          key={record?.id ?? "add"}
          record={record}
          row={row}
          timezone={timezone}
          date={date}
          onClose={onClose}
          {...rest}
        />
      </div>
    </PopupLayout>
  );
}
