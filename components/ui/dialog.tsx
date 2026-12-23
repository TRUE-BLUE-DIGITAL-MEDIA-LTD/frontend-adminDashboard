"use client";
import { useId, useLayoutEffect, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useBackdropClick, useIsClient, useModal } from "./overlay";

export type DialogCloseReason = "backdropClick" | "escapeKeyDown";

export interface DialogProps {
  open: boolean;
  onClose?: (event: React.SyntheticEvent | Event, reason: DialogCloseReason) => void;
  /** Take the whole of maxWidth even when the content is narrower. */
  fullWidth?: boolean;
  maxWidth?: "sm" | "md";
  children?: ReactNode;
}

const MAX_WIDTH = { sm: "max-w-[600px]", md: "max-w-[900px]" };

export function Dialog({ open, ...props }: DialogProps) {
  const isClient = useIsClient();
  if (!open || !isClient) return null;
  return createPortal(<OpenDialog {...props} />, document.body);
}

function OpenDialog({ onClose, fullWidth, maxWidth = "sm", children }: Omit<DialogProps, "open">) {
  const panelRef = useRef<HTMLDivElement>(null);
  const headingId = useId();
  useModal(panelRef, { onEscape: (event) => onClose?.(event, "escapeKeyDown") });
  const backdrop = useBackdropClick((event) => onClose?.(event, "backdropClick"));

  // The first heading names the dialog, whether it is a DialogTitle or the caller's own.
  useLayoutEffect(() => {
    const heading = panelRef.current?.querySelector("h1, h2, h3");
    if (!heading) return;
    heading.id ||= headingId;
    panelRef.current?.setAttribute("aria-labelledby", heading.id);
  }, [headingId]);

  return (
    <div {...backdrop} className="fixed inset-0 z-[1000] flex items-center justify-center bg-scrim p-4">
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        tabIndex={-1}
        className={`flex max-h-full min-w-0 flex-col overflow-y-auto rounded-xl border border-line bg-panel font-Poppins text-fg shadow-2xl outline-none ${MAX_WIDTH[maxWidth]} ${fullWidth ? "w-full" : ""}`}
      >
        {children}
      </div>
    </div>
  );
}

export function DialogTitle({ children }: { children?: ReactNode }) {
  return <h2 className="shrink-0 px-6 py-4 text-left text-lg font-semibold text-fg">{children}</h2>;
}

export function DialogContent({ children, dividers }: { children?: ReactNode; dividers?: boolean }) {
  return (
    <div className={`min-h-0 flex-1 overflow-y-auto px-6 py-4 ${dividers ? "border-y border-line" : ""}`}>
      {children}
    </div>
  );
}

export function DialogActions({ children }: { children?: ReactNode }) {
  return <div className="flex shrink-0 flex-wrap items-center justify-end gap-2 px-6 py-3">{children}</div>;
}
