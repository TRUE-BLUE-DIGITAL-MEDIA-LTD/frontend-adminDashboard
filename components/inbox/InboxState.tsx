import { ReactNode } from "react";
import { MdMailOutline } from "react-icons/md";

interface InboxStateProps {
  title: string;
  children?: ReactNode;
  /** Shows a Retry button and announces the message as an error. */
  onRetry?: () => void;
}

/** Centered message for an empty, unselected or failed inbox pane. */
export default function InboxState({
  title,
  children,
  onRetry,
}: InboxStateProps) {
  return (
    <div
      role={onRetry ? "alert" : undefined}
      className="flex min-h-64 flex-col items-center justify-center gap-1.5 p-6 text-center text-sm text-fg-muted"
    >
      <MdMailOutline aria-hidden className="mb-1 text-4xl text-fg-subtle" />
      <p className="text-base font-semibold text-fg">{title}</p>
      {children && <p className="max-w-xs">{children}</p>}
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-3 min-h-11 rounded-lg bg-blue-600 px-5 font-medium text-white transition hover:bg-blue-700"
        >
          Retry
        </button>
      )}
    </div>
  );
}
