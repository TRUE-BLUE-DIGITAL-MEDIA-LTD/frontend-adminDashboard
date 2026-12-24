import type {
  AddLeaveBody,
  AllowanceOverride,
  DateStr,
  DecideLeaveBody,
  HalfDay,
  LeavePreview,
  LeaveSummaryRow,
  LeaveType,
  PendingLeave,
  RotaLeave,
  RotaShift,
  ShiftAction,
  UpdateLeaveBody,
} from "../../../models";
import { formatDays, remainingTone } from "../../../utils/rota/format";

export const MESSAGE_MAX = 300; // add-leave message ("Visible to the employee")
export const LONG_MESSAGE_MAX = 500; // server limit; edit dialog and manager reply
export const PREVIEW_CAP = 5; // legacy: people shown in a short list
/** Clashes are checked for every selected person up to this many; beyond it shifts can only be kept. */
export const PREVIEW_MAX = 25;
/** Preview requests are sent this many at a time. */
export const PREVIEW_BATCH = 5;

export const VISIBLE_TYPES: LeaveType[] = ["holiday", "sickness", "public_holiday"];
export const MORE_TYPES: LeaveType[] = [
  "absence_authorised",
  "absence_unauthorised",
  "compassionate",
  "maternity_paternity",
  "parental",
  "carers_leave",
  "study",
  "training",
  "furlough",
  "other",
];
export const ALL_TYPES: LeaveType[] = [...VISIBLE_TYPES, ...MORE_TYPES];

// ---- Summary table ----

export type Tone = "ok" | "low" | "none";

const TONE_CLASS: Record<Tone, string> = {
  ok: "text-emerald-500",
  low: "text-amber-800 dark:text-amber-500",
  none: "text-rose-500",
};
/** The single remainingTone -> theme colour mapping. */
export const toneClass = (tone: Tone): string => TONE_CLASS[tone];
/** Colour for a remaining balance; no allowance (null) is neutral, not "ok". */
export const remainingClass = (remaining: number | null): string =>
  remaining === null || remaining === undefined ? "text-fg-subtle" : toneClass(remainingTone(remaining));

export type SummaryRowVM = {
  staffId: string;
  name: string;
  image: string;
  /** null = no allowance set: the table shows a "Set" link instead. */
  allowance: string | null;
  hasOverride: boolean;
  used: string;
  remaining: string;
  tone: Tone;
  remainingClass: string;
  months: string[];
};

export function buildSummaryRow(
  row: LeaveSummaryRow,
  overrides: AllowanceOverride[] | undefined,
  year: number,
): SummaryRowVM {
  const b = row.balance;
  return {
    staffId: row.staffId,
    name: row.name,
    image: row.image,
    allowance: b.allowance === null ? null : formatDays(b.allowance),
    hasOverride: !!overrides?.some((o) => o.year === year),
    used: formatDays(b.used),
    remaining: formatDays(b.remaining),
    tone: remainingTone(b.remaining),
    remainingClass: remainingClass(b.remaining),
    months: Array.from({ length: 12 }, (_, i) => {
      const n = b.months?.[i] ?? 0;
      return n === 0 ? "–" : formatDays(n);
    }),
  };
}

// ---- Dates ----

const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "2026-12-14" -> "Mon 14 Dec 2026". Pure calendar maths, no timezone. */
export function formatDate(d: DateStr): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d);
  if (!m) return d;
  const [y, mo, da] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const dow = new Date(Date.UTC(y, mo - 1, da)).getUTCDay();
  return `${DAY_NAMES[dow]} ${da} ${MONTH_NAMES[mo - 1]} ${y}`;
}

type Span = { startDate: DateStr; startHalf: HalfDay; endDate: DateStr; endHalf: HalfDay };

export function formatLeaveRange(s: Span): string {
  if (s.startDate === s.endDate) {
    const day = formatDate(s.startDate);
    if (s.startHalf === "am" && s.endHalf === "am") return `${day} (morning)`;
    if (s.startHalf === "pm" && s.endHalf === "pm") return `${day} (afternoon)`;
    return day;
  }
  const a = formatDate(s.startDate) + (s.startHalf === "pm" ? " (from midday)" : "");
  const b = formatDate(s.endDate) + (s.endHalf === "am" ? " (until midday)" : "");
  return `${a} – ${b}`;
}

/** "Mon 14 Dec, 09:00–17:30" in the given IANA zone (UTC when missing or invalid). */
export function describeShift(shift: Pick<RotaShift, "startAt" | "endAt">, timezone?: string): string {
  const make = (tz: string) => {
    const fmt = new Intl.DateTimeFormat("en-GB", {
      timeZone: tz,
      weekday: "short",
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    });
    const parts = (iso: string) => {
      const p: Record<string, string> = {};
      for (const x of fmt.formatToParts(new Date(iso))) p[x.type] = x.value;
      return p;
    };
    const s = parts(shift.startAt);
    const e = parts(shift.endAt);
    return `${s.weekday} ${s.day} ${s.month}, ${s.hour}:${s.minute}–${e.hour}:${e.minute}`;
  };
  try {
    return make(timezone || "UTC");
  } catch {
    return make("UTC");
  }
}

/** describeShift, with "(UTC)" appended when the location's zone is unknown and times fall back to UTC. */
export function describeShiftLabelled(shift: Pick<RotaShift, "startAt" | "endAt">, timezone?: string): string {
  let known = false;
  if (timezone) {
    try {
      new Intl.DateTimeFormat("en-GB", { timeZone: timezone });
      known = true;
    } catch {
      known = false;
    }
  }
  return known ? describeShift(shift, timezone) : `${describeShift(shift)} (UTC)`;
}

// ---- Span validation shared by add and edit ----

function spanErrors(v: Span): { startDate?: string; endDate?: string } {
  const out: { startDate?: string; endDate?: string } = {};
  if (!v.startDate) out.startDate = "Choose a start date";
  if (!v.endDate) out.endDate = "Choose an end date";
  if (v.startDate && v.endDate) {
    if (v.endDate < v.startDate) out.endDate = "End date must not be before the start date";
    else if (v.endDate === v.startDate && v.startHalf === "pm" && v.endHalf === "am")
      out.endDate = "Leave must end after it starts";
  }
  return out;
}

/** Why a filled-in span is invalid, or null (also null while a date is still missing). */
export function spanProblem(v: Span): string | null {
  if (!v.startDate || !v.endDate) return null;
  return spanErrors(v).endDate ?? null;
}

export const isValidSpan = (v: Span) => Object.keys(spanErrors(v)).length === 0;

// ---- Add leave ----

export type AddLeaveValues = Span & {
  staffIds: string[];
  type: LeaveType;
  paid: boolean;
  message: string;
};
export type AddLeaveErrors = { staffIds?: string; startDate?: string; endDate?: string; message?: string };

export function initialAddValues(): AddLeaveValues {
  return {
    staffIds: [],
    type: "holiday",
    startDate: "",
    startHalf: "am",
    endDate: "",
    endHalf: "pm",
    paid: true,
    message: "",
  };
}

export function validateAddLeave(v: AddLeaveValues): AddLeaveErrors {
  const errors: AddLeaveErrors = { ...spanErrors(v) };
  if (v.staffIds.length === 0) errors.staffIds = "Choose at least one employee";
  if (v.message.length > MESSAGE_MAX)
    errors.message = `Keep the message to ${MESSAGE_MAX} characters or fewer`;
  return errors;
}

/** Submit stays off until who and when are chosen, and a clash has an answer. Message length is checked on submit. */
export function canSubmitAdd(v: AddLeaveValues, clashCount: number, shiftAction: ShiftAction | null): boolean {
  if (v.staffIds.length === 0 || !v.startDate || !v.endDate) return false;
  return clashCount === 0 || shiftAction !== null;
}

export function buildAddPayload(
  v: AddLeaveValues,
  clashCount: number,
  shiftAction: ShiftAction | null,
): AddLeaveBody {
  const message = v.message.trim();
  return {
    staffIds: v.staffIds,
    type: v.type,
    startDate: v.startDate,
    startHalf: v.startHalf,
    endDate: v.endDate,
    endHalf: v.endHalf,
    paid: v.paid,
    message: message === "" ? null : message,
    shiftAction: clashCount > 0 && shiftAction ? shiftAction : "keep",
  };
}

export function submitLabel(totalDays: number | null): string {
  if (totalDays === null || !Number.isFinite(totalDays) || totalDays <= 0) return "Add leave";
  return `Add ${formatDays(totalDays)} ${totalDays <= 1 ? "day" : "days"}`;
}

/** Preview is fetched for the first PREVIEW_CAP selected people only. */
export const previewTargets = (staffIds: string[]): string[] => staffIds.slice(0, PREVIEW_CAP);

/**
 * Days come from the first person; clashes are the union by shift id. Colleagues off are merged by
 * (name, date) taking the highest count any one preview reports, so two different people who share
 * a name on the same day are both kept while the same person seen by several previews appears once.
 */
export function mergePreviews(previews: LeavePreview[]): LeavePreview {
  const clashes = new Map<string, RotaShift>();
  const off = new Map<string, { name: string; date: DateStr; n: number }>();
  for (const p of previews) {
    for (const s of p.clashingShifts) clashes.set(s.id, s);
    const seen = new Map<string, number>();
    for (const o of p.othersOff) {
      const key = `${o.name}|${o.date}`;
      const n = (seen.get(key) ?? 0) + 1;
      seen.set(key, n);
      const cur = off.get(key);
      if (!cur) off.set(key, { name: o.name, date: o.date, n });
      else if (n > cur.n) cur.n = n;
    }
  }
  const first = previews[0];
  const others: { name: string; date: DateStr }[] = [];
  for (const o of off.values()) for (let i = 0; i < o.n; i++) others.push({ name: o.name, date: o.date });
  return {
    days: first?.days ?? [],
    totalDays: first?.totalDays ?? 0,
    clashingShifts: [...clashes.values()],
    othersOff: others.sort((a, b) => a.date.localeCompare(b.date) || a.name.localeCompare(b.name)),
  };
}

export type AddSubmitInput = {
  previewing: boolean;
  /** A preview of exactly the current people and dates has finished. */
  previewComplete: boolean;
  failedCount: number;
  clashCount: number;
  shiftAction: ShiftAction | null;
  acknowledged: boolean;
  selectedCount: number;
};

/**
 * A shift action may only be sent on the strength of a finished clash check of the current inputs.
 * When some people could not be checked (or there are more than PREVIEW_MAX), shifts can only be
 * kept and the manager must tick "Continue without checking their shifts".
 */
export function addLeaveSubmitState(i: AddSubmitInput): {
  canSubmit: boolean;
  deleteAvailable: boolean;
  needsAcknowledge: boolean;
  reason: string | null;
} {
  const needsAcknowledge = i.failedCount > 0 || i.selectedCount > PREVIEW_MAX;
  const deleteAvailable = !needsAcknowledge;
  const no = (reason: string) => ({ canSubmit: false, deleteAvailable, needsAcknowledge, reason });
  if (i.previewing) return no("Checking for clashing shifts…");
  if (!i.previewComplete) return no("Waiting for the clash check");
  if (needsAcknowledge && !i.acknowledged) return no("Tick “Continue without checking their shifts” to go on");
  if (i.clashCount > 0 && i.shiftAction === null) return no("Choose what to do with the clashing shifts");
  if (i.clashCount > 0 && i.shiftAction === "delete" && !deleteAvailable)
    return no("Shifts can only be kept for this selection");
  return { canSubmit: true, deleteAvailable, needsAcknowledge, reason: null };
}

/** A lost race: the request was already decided by someone else. */
export function isAlreadyDecided(err: unknown): boolean {
  return !!err && typeof err === "object" && (err as { statusCode?: number }).statusCode === 409;
}

// ---- Decide ----

export type PreviewState = "idle" | "loading" | "ready" | "error";

export function decideEnabled(
  approve: boolean,
  state: PreviewState,
  clashCount: number,
  shiftAction: ShiftAction | null,
): boolean {
  if (!approve) return true; // deny never touches shifts
  if (state === "loading") return false;
  if (state === "error") return true; // clashes unknown; the server default is keep
  return clashCount === 0 || shiftAction !== null;
}

export function buildDecideBody(
  approve: boolean,
  message: string,
  clashCount: number,
  shiftAction: ShiftAction | null,
): DecideLeaveBody {
  const body: DecideLeaveBody = { approve };
  const m = message.trim();
  if (m) body.managerMessage = m;
  if (approve) body.shiftAction = clashCount > 0 && shiftAction ? shiftAction : "keep";
  return body;
}

// ---- Pending list ----

/** Only holiday uses the allowance. The balance is for the current UTC year, so compare only that year's days. */
export function exceedsRemaining(leave: PendingLeave, currentYear: number): boolean {
  if (leave.type !== "holiday") return false;
  const remaining = leave.balance?.remaining;
  if (remaining === null || remaining === undefined) return false;
  const days = (leave.days ?? [])
    .filter((d) => d.year === currentYear)
    .reduce((sum, d) => sum + d.amount, 0);
  return days > remaining;
}

// ---- Edit a record ----

export type EditLeaveValues = Span & {
  type: LeaveType;
  paid: boolean;
  message: string;
  managerMessage: string;
};
export type EditLeaveErrors = { startDate?: string; endDate?: string; message?: string; managerMessage?: string };

export function initialEditValues(l: RotaLeave): EditLeaveValues {
  return {
    type: l.type,
    startDate: l.startDate,
    startHalf: l.startHalf,
    endDate: l.endDate,
    endHalf: l.endHalf,
    paid: l.paid,
    message: l.message ?? "",
    managerMessage: l.managerMessage ?? "",
  };
}

export function validateEdit(v: EditLeaveValues): EditLeaveErrors {
  const errors: EditLeaveErrors = { ...spanErrors(v) };
  const tooLong = `Keep it to ${LONG_MESSAGE_MAX} characters or fewer`;
  if (v.message.length > LONG_MESSAGE_MAX) errors.message = tooLong;
  if (v.managerMessage.length > LONG_MESSAGE_MAX) errors.managerMessage = tooLong;
  return errors;
}

/** Changed fields only; a cleared message is sent as null, an untouched blank reply is not sent. */
export function buildUpdateBody(initial: EditLeaveValues, v: EditLeaveValues): UpdateLeaveBody {
  const body: UpdateLeaveBody = {};
  if (v.type !== initial.type) body.type = v.type;
  if (v.startDate !== initial.startDate) body.startDate = v.startDate;
  if (v.startHalf !== initial.startHalf) body.startHalf = v.startHalf;
  if (v.endDate !== initial.endDate) body.endDate = v.endDate;
  if (v.endHalf !== initial.endHalf) body.endHalf = v.endHalf;
  if (v.paid !== initial.paid) body.paid = v.paid;
  const text = (cur: string, prev: string): string | null | undefined => {
    const t = cur.trim();
    if (t === prev.trim()) return undefined;
    return t === "" ? null : t;
  };
  const message = text(v.message, initial.message);
  if (message !== undefined) body.message = message;
  const reply = text(v.managerMessage, initial.managerMessage);
  if (reply !== undefined) body.managerMessage = reply;
  return body;
}
