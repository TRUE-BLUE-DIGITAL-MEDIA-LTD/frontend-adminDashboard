import type { LeaveType } from "../../../models/rota.model";

const MUTED = "border-line bg-panel-raised text-fg-muted";

/** Theme-token classes per leave type. 'off' (what non-managers see) is neutral. */
export const LEAVE_TONE: Record<LeaveType | "off", string> = {
  holiday: "border-sky-500/30 bg-sky-500/10 text-sky-500",
  sickness: "border-rose-500/30 bg-rose-500/10 text-rose-500",
  public_holiday: "border-purple-500/30 bg-purple-500/10 text-purple-500",
  absence_authorised: "border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-500",
  absence_unauthorised: "border-orange-500/30 bg-orange-500/10 text-orange-500",
  compassionate: "border-teal-500/30 bg-teal-500/10 text-teal-500",
  maternity_paternity: "border-pink-500/30 bg-pink-500/10 text-pink-500",
  parental: "border-indigo-500/30 bg-indigo-500/10 text-indigo-500",
  carers_leave: "border-violet-500/30 bg-violet-500/10 text-violet-500",
  study: "border-emerald-500/30 bg-emerald-500/10 text-emerald-500",
  training: "border-cyan-500/30 bg-cyan-500/10 text-cyan-500",
  furlough: "border-lime-500/30 bg-lime-500/10 text-lime-500",
  other: "border-yellow-400/50 bg-yellow-400/20 text-yellow-700 dark:text-yellow-300",
  off: MUTED,
};
