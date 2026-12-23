"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { IoAlertCircleOutline, IoCheckmarkCircleOutline, IoInformationCircleOutline, IoWarningOutline } from "react-icons/io5";

export type SnackbarCloseReason = "timeout" | "escapeKeyDown";

export interface SnackbarProps {
  open: boolean;
  /** Milliseconds before onClose is called with "timeout". Paused while hovered. */
  autoHideDuration?: number;
  onClose?: (event: React.SyntheticEvent | Event, reason: SnackbarCloseReason) => void;
  children?: ReactNode;
}

export function Snackbar({ open, autoHideDuration, onClose, children }: SnackbarProps) {
  const [hovered, setHovered] = useState(false);
  const latestOnClose = useRef(onClose);
  latestOnClose.current = onClose;

  useEffect(() => {
    if (!open || hovered || autoHideDuration == null) return;
    const timer = setTimeout(() => latestOnClose.current?.(new Event("timeout"), "timeout"), autoHideDuration);
    return () => clearTimeout(timer);
  }, [open, hovered, autoHideDuration]);

  useEffect(() => {
    if (!open) {
      setHovered(false); // no mouseleave arrives when the hovered element is removed
      return;
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.defaultPrevented) latestOnClose.current?.(event, "escapeKeyDown");
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  if (!open) return null;
  return (
    <div
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className="fixed bottom-4 left-4 right-4 z-[1600] sm:bottom-6 sm:left-6 sm:right-auto sm:max-w-md"
    >
      {children}
    </div>
  );
}

export type AlertColor = "success" | "error" | "warning" | "info";

export interface AlertProps {
  severity?: AlertColor;
  /** "standard" is tinted, for use inside a page; "filled" is solid, for snackbars. */
  variant?: "standard" | "filled";
  className?: string;
  children?: ReactNode;
}

const ALERT = {
  success: {
    Icon: IoCheckmarkCircleOutline,
    filled: "bg-green-700 text-white",
    standard: "bg-green-500/10 text-green-800 dark:text-green-300",
  },
  error: {
    Icon: IoAlertCircleOutline,
    filled: "bg-red-700 text-white",
    standard: "bg-red-500/10 text-red-800 dark:text-red-300",
  },
  warning: {
    Icon: IoWarningOutline,
    filled: "bg-orange-700 text-white",
    standard: "bg-orange-500/10 text-orange-800 dark:text-orange-300",
  },
  info: {
    Icon: IoInformationCircleOutline,
    filled: "bg-blue-700 text-white",
    standard: "bg-blue-500/10 text-blue-800 dark:text-blue-300",
  },
};

export function Alert({ severity = "success", variant = "standard", className = "", children }: AlertProps) {
  const { Icon, ...tones } = ALERT[severity];
  return (
    <div
      role="alert"
      className={`flex items-start gap-3 rounded-lg px-4 py-3 text-left font-Poppins text-sm ${tones[variant]} ${variant === "filled" ? "shadow-lg" : ""} ${className}`}
    >
      <Icon aria-hidden="true" className="shrink-0 text-xl" />
      <div className="min-w-0 [overflow-wrap:anywhere]">{children}</div>
    </div>
  );
}
