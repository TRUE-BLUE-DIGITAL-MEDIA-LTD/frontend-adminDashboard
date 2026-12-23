"use client";
import type { IconType } from "react-icons";
import { IoCheckmark, IoClose, IoHelp, IoInformation, IoWarningOutline } from "react-icons/io5";

export type OverlayStatus = "success" | "error" | "warning" | "info" | "question";

const STATUS: Record<OverlayStatus, { Icon: IconType; tint: string }> = {
  success: { Icon: IoCheckmark, tint: "bg-green-500/15 text-green-700 dark:text-green-400" },
  error: { Icon: IoClose, tint: "bg-red-500/15 text-red-700 dark:text-red-400" },
  warning: { Icon: IoWarningOutline, tint: "bg-orange-500/15 text-orange-700 dark:text-orange-400" },
  info: { Icon: IoInformation, tint: "bg-blue-500/15 text-blue-700 dark:text-blue-400" },
  question: { Icon: IoHelp, tint: "bg-main-color/15 text-main-color" },
};

/** Icon chip shared by alerts, toasts and dialogs. Decorative: the text carries the meaning. */
export function StatusChip({ status, small = false }: { status: OverlayStatus; small?: boolean }) {
  const { Icon, tint } = STATUS[status];
  return (
    <span
      aria-hidden="true"
      data-status={status}
      className={`flex shrink-0 items-center justify-center rounded-lg ${small ? "h-7 w-7 text-base" : "h-10 w-10 text-xl"} ${tint}`}
    >
      <Icon />
    </span>
  );
}
