import type { LeaveType } from "../../models/rota.model";

/** 0.5 -> "½", 25.5 -> "25½", 10 -> "10", null -> "–". */
export function formatDays(n: number | null): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return "–";
  const sign = n < 0 ? "-" : "";
  const abs = Math.abs(n);
  const whole = Math.floor(abs);
  const half = abs - whole >= 0.5;
  if (!half) return `${sign}${whole}`;
  return `${sign}${whole === 0 ? "" : whole}½`;
}

const LEAVE_LABELS: Record<LeaveType | "off", string> = {
  holiday: "Holiday",
  sickness: "Sickness",
  public_holiday: "Public Holiday",
  absence_authorised: "Absence (Authorised)",
  absence_unauthorised: "Absence (Unauthorised)",
  compassionate: "Compassionate",
  maternity_paternity: "Maternity / Paternity",
  parental: "Parental",
  carers_leave: "Carer's Leave",
  study: "Study Leave",
  training: "Training",
  furlough: "Furlough",
  other: "Other Leave",
  off: "Off",
};

export function leaveTypeLabel(t: LeaveType | "off"): string {
  return LEAVE_LABELS[t] ?? t;
}

/** >= 4 ok, > 0 low, <= 0 none; no allowance (null) counts as ok. */
export function remainingTone(
  remaining: number | null,
): "ok" | "low" | "none" {
  if (
    remaining === null ||
    remaining === undefined ||
    !Number.isFinite(remaining)
  )
    return "ok";
  if (remaining <= 0) return "none";
  return remaining >= 4 ? "ok" : "low";
}

const FALLBACK = "Something went wrong";

/** Error bodies carry `message` as a string (service) or string[] (validation). */
export function rotaErrorMessage(err: unknown): string {
  if (typeof err === "string") return err.trim() || FALLBACK;
  if (err instanceof Error && err.message) return err.message;
  if (err && typeof err === "object") {
    const message = (err as { message?: unknown }).message;
    if (typeof message === "string" && message.trim()) return message;
    if (Array.isArray(message)) {
      const first = message.find(
        (m): m is string => typeof m === "string" && m.trim() !== "",
      );
      if (first) return first;
    }
  }
  return FALLBACK;
}
