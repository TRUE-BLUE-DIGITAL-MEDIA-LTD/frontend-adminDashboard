"use client";
import { useRef, type ComponentProps } from "react";
import { useHeadingName, useModal } from "./overlay";

const UNNAMED = { current: null };

type ModalOverlayProps = Omit<ComponentProps<"div">, "ref" | "role"> & {
  onClose: () => void;
  /** false while closing must wait, for example during a save. */
  closeOnEscape?: boolean;
  /** Accessible name, for content without a heading of its own. */
  label?: string;
};

/**
 * The full-screen layer of a popup that draws its own panel and backdrop: dialog role, Escape,
 * focus trap and focus return. Render it only while the popup is open.
 */
export function ModalOverlay({ onClose, closeOnEscape = true, label, className = "", ...props }: ModalOverlayProps) {
  const ref = useRef<HTMLDivElement>(null);
  useModal(ref, {
    onEscape: () => {
      if (closeOnEscape) onClose();
    },
  });
  useHeadingName(label ? UNNAMED : ref);

  return (
    <div
      {...props}
      ref={ref}
      role="dialog"
      aria-modal="true"
      aria-label={label}
      tabIndex={-1}
      className={`fixed inset-0 outline-none ${className}`}
    />
  );
}
