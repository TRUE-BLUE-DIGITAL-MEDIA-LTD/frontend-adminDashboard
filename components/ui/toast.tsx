"use client";
import { forwardRef, useEffect, useImperativeHandle, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { IoClose } from "react-icons/io5";
import { useIsClient } from "./overlay";
import { StatusChip } from "./overlayStatus";

export interface ToastMessage {
  id?: string;
  severity?: "success" | "info" | "error";
  summary?: ReactNode;
  detail?: ReactNode;
  /** Milliseconds on screen. */
  life?: number;
  /** Replaces the icon, summary and detail. Pass its argument to `remove` to close this toast. */
  content?: (props: { message: ToastMessage }) => ReactNode;
}

/** The ref handle: `const toast = useRef<Toast>(null)`, then `toast.current?.show({ ... })`. */
export interface Toast {
  show(message: ToastMessage): void;
  remove(message: ToastMessage | { message: ToastMessage }): void;
}

const DEFAULT_LIFE = 3000;

export const Toast = forwardRef<Toast>(function Toast(_props, ref) {
  const [items, setItems] = useState<{ key: number; message: ToastMessage }[]>([]);
  const nextKey = useRef(0);
  const isClient = useIsClient();

  useImperativeHandle(
    ref,
    () => ({
      show: (message) => {
        const key = nextKey.current++;
        setItems((current) => [...current, { key, message }]);
      },
      remove: (target) => {
        const message = "message" in target ? target.message : target;
        setItems((current) => current.filter((item) => item.message !== message));
      },
    }),
    [],
  );

  if (!isClient || items.length === 0) return null;
  return createPortal(
    <div className="pointer-events-none fixed left-4 right-4 top-4 z-[1600] flex max-h-[calc(100%-2rem)] flex-col gap-2 overflow-y-auto sm:left-auto sm:w-96">
      {items.map(({ key, message }) => (
        <ToastItem
          key={key}
          message={message}
          onClose={() => setItems((current) => current.filter((item) => item.key !== key))}
        />
      ))}
    </div>,
    document.body,
  );
});

function ToastItem({ message, onClose }: { message: ToastMessage; onClose: () => void }) {
  const { severity = "info", summary, detail, life = DEFAULT_LIFE, content } = message;
  const latestOnClose = useRef(onClose);
  latestOnClose.current = onClose;

  useEffect(() => {
    const timer = setTimeout(() => latestOnClose.current(), life);
    return () => clearTimeout(timer);
  }, [life]);

  return (
    <div
      role={severity === "error" ? "alert" : "status"}
      className="pointer-events-auto flex shrink-0 items-start gap-3 rounded-xl border border-line bg-panel p-3 text-left font-Poppins text-sm text-fg shadow-2xl"
    >
      {content ? (
        <div className="min-w-0 flex-1 overflow-x-auto">{content({ message })}</div>
      ) : (
        <>
          <StatusChip status={severity} small />
          <div className="min-w-0 flex-1 pt-1 [overflow-wrap:anywhere]">
            <p className="font-semibold">{summary}</p>
            {detail ? <p className="mt-0.5 text-fg-muted">{detail}</p> : null}
          </div>
        </>
      )}
      <button
        type="button"
        onClick={onClose}
        aria-label="Close"
        className="-mr-1 -mt-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-lg text-fg-muted outline-none transition hover:bg-hover hover:text-fg focus-visible:ring-2 focus-visible:ring-main-color"
      >
        <IoClose aria-hidden="true" />
      </button>
    </div>
  );
}
