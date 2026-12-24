import { useEffect, useRef, type ReactNode } from "react";
import { IoClose } from "react-icons/io5";
import { useHeadingName, useModal } from "../components/ui/overlay";

type LayoutProps = {
  children: ReactNode;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  footer?: ReactNode;
  maxWidthClassName?: string;
  zIndexClassName?: string;
  /** When true (default if title/footer provided), wrap children in modern card shell */
  shell?: boolean;
  /** Accessible name, for content without a heading. */
  label?: string;
  /** false while closing must wait, for example during a save. */
  closeOnEscape?: boolean;
};

function PopupLayout({
  children,
  onClose,
  title,
  subtitle,
  footer,
  maxWidthClassName = "max-w-lg",
  zIndexClassName = "z-50",
  shell,
  label,
  closeOnEscape = true,
}: LayoutProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  useModal(dialogRef, {
    onEscape: () => {
      if (closeOnEscape) close();
    },
  });
  useHeadingName(dialogRef);

  // useModal locks the scroll. Callers may also have set this style to open the popup, so clear it.
  useEffect(() => {
    return () => {
      document.body.style.overflow = "initial";
    };
  }, []);

  const close = () => {
    document.body.style.overflow = "auto";
    onClose();
  };

  const dialogProps = {
    ref: dialogRef,
    role: "dialog",
    "aria-modal": true,
    "aria-label": label,
    tabIndex: -1,
  } as const;

  const useShell = shell ?? Boolean(title || footer);

  return (
    <section className={`fixed inset-0 ${zIndexClassName} flex items-center justify-center p-4`}>
      {useShell ? (
        <div
          {...dialogProps}
          className={`relative z-10 flex max-h-[90dvh] w-full ${maxWidthClassName} flex-col overflow-hidden rounded-2xl border border-line bg-panel text-fg shadow-2xl outline-none`}
        >
          <header className="flex shrink-0 items-center justify-between gap-3 border-b border-line px-4 py-3 sm:px-6 sm:py-4">
            <div className="min-w-0 break-words">
              <h2 className="text-lg font-semibold tracking-tight text-fg">
                {title ?? ""}
              </h2>
              {subtitle ? (
                <p className="mt-0.5 text-xs text-fg-subtle">{subtitle}</p>
              ) : null}
            </div>
            <button
              type="button"
              onClick={close}
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-fg-muted transition hover:bg-hover hover:text-fg"
              aria-label="Close"
            >
              <IoClose className="text-xl" />
            </button>
          </header>
          <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5">
            {children}
          </div>
          {footer ? (
            <div className="flex shrink-0 flex-wrap items-center justify-end gap-3 border-t border-line px-4 py-3 sm:px-6 sm:py-4">
              {footer}
            </div>
          ) : null}
        </div>
      ) : (
        <div {...dialogProps} className="relative z-10 outline-none">
          {children}
        </div>
      )}
      <div onClick={close} className="fixed inset-0 -z-10 bg-scrim" />
    </section>
  );
}

export default PopupLayout;
