"use client";
import { useId, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { createRoot } from "react-dom/client";
import { sanitizeEmailHtml } from "../../utils/sanitizeEmailHtml";
import { useBackdropClick, useModal } from "./overlay";
import { StatusChip, type OverlayStatus } from "./overlayStatus";

/* Imperative alerts with the sweetalert2 call signatures this app uses. Works from any module:
   the first fire() mounts its own React root. One alert shows at a time, modal or toast. */

export type SwalIcon = OverlayStatus;

export interface SwalOptions {
  /** Plain text, like titleText. Markup is shown, not interpreted. */
  title?: string;
  titleText?: string;
  text?: string;
  /** Sanitised before display; wins over text. An element is copied, so its listeners are lost. */
  html?: string | HTMLElement;
  /** HTML, sanitised before display. */
  footer?: string;
  icon?: SwalIcon;
  showConfirmButton?: boolean;
  showDenyButton?: boolean;
  showCancelButton?: boolean;
  confirmButtonText?: string;
  denyButtonText?: string;
  cancelButtonText?: string;
  /** Accepted but not applied: buttons follow the theme, and warnings that ask for confirmation are red. */
  confirmButtonColor?: string;
  /** Accepted but not applied, see confirmButtonColor. */
  cancelButtonColor?: string;
  allowOutsideClick?: boolean;
  allowEscapeKey?: boolean;
  allowEnterKey?: boolean;
  input?: "text";
  inputLabel?: string;
  inputPlaceholder?: string;
  /** Return a message to refuse the value and keep the dialog open. */
  inputValidator?: (value: string) => string | null | undefined | void;
  /** Milliseconds until the alert closes itself. */
  timer?: number;
  timerProgressBar?: boolean;
  /** Small, non-blocking, never takes focus. */
  toast?: boolean;
  /** Toasts only. */
  position?: "top" | "top-end";
  /** willOpen and didOpen both run during fire(), when showLoading() already applies to this alert. */
  willOpen?: () => void;
  didOpen?: () => void;
}

export type SwalDismissReason = "cancel" | "backdrop" | "esc" | "timer";

export interface SwalResult<T = any> {
  isConfirmed: boolean;
  isDenied: boolean;
  isDismissed: boolean;
  /** The input text, or true without an input, when confirmed; false when denied. */
  value?: T;
  /** Missing when the alert was replaced by another one or closed with Swal.close(). */
  dismiss?: SwalDismissReason;
}

interface ActiveAlert {
  id: number;
  options: SwalOptions;
  loading: boolean;
  resolve: (result: SwalResult) => void;
}

/* ── Store ── */

let current: ActiveAlert | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
let lastId = 0;
let container: HTMLElement | null = null;
const listeners = new Set<() => void>();

function setCurrent(next: ActiveAlert | null) {
  current = next;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const dismissed = (dismiss?: SwalDismissReason): SwalResult => ({
  isConfirmed: false,
  isDenied: false,
  isDismissed: true,
  ...(dismiss && { dismiss }),
});

/** Closes the alert and settles its promise. Ignored when that alert is no longer showing. */
function settle(id: number, result: SwalResult) {
  if (current?.id !== id) return;
  const { resolve } = current;
  clearTimeout(timer);
  setCurrent(null);
  resolve(result);
}

function mountRoot() {
  if (!container) {
    container = document.createElement("div");
    createRoot(container).render(<SwalRoot />);
  }
  if (!container.isConnected) document.body.appendChild(container);
}

function fire(options: SwalOptions): Promise<SwalResult>;
function fire(title?: string, text?: string, icon?: SwalIcon): Promise<SwalResult>;
function fire(first?: SwalOptions | string, text?: string, icon?: SwalIcon): Promise<SwalResult> {
  if (typeof document === "undefined") return Promise.resolve(dismissed());
  const options: SwalOptions = first && typeof first === "object" ? first : { title: first, text, icon };

  return new Promise((resolve) => {
    mountRoot();
    clearTimeout(timer);
    const replaced = current;
    const id = ++lastId;
    setCurrent({ id, options, loading: false, resolve });
    replaced?.resolve(dismissed());
    if (options.timer) timer = setTimeout(() => settle(id, dismissed("timer")), options.timer);
    options.willOpen?.();
    options.didOpen?.();
  });
}

/** Swaps the confirm button of the open alert for a spinner. */
function showLoading() {
  if (current) setCurrent({ ...current, loading: true });
}

function close() {
  if (current) settle(current.id, dismissed());
}

const Swal = { fire, showLoading, close };
export default Swal;

/* ── View ── */

// Callers pass error fields typed `any`; an object there must not crash the alert.
const toText = (value: unknown) => (value == null ? "" : String(value));

function SwalRoot() {
  const alert = useSyncExternalStore(
    subscribe,
    () => current,
    () => null,
  );
  if (!alert) return null;
  return alert.options.toast ? <SwalToast key={alert.id} alert={alert} /> : <SwalModal alert={alert} />;
}

function Html({ html, className, id }: { html: string | HTMLElement; className?: string; id?: string }) {
  const clean = useMemo(
    () => ({ __html: sanitizeEmailHtml(html instanceof HTMLElement ? html.outerHTML : toText(html)) }),
    [html],
  );
  return <div id={id} className={className} dangerouslySetInnerHTML={clean} />;
}

function Body({ options, id, className }: { options: SwalOptions; id?: string; className: string }) {
  if (options.html) return <Html id={id} html={options.html} className={className} />;
  const text = toText(options.text);
  return text ? (
    <div id={id} className={className}>
      {text}
    </div>
  ) : null;
}

function TimerBar({ duration }: { duration: number }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const bar = ref.current;
    if (!bar) return;
    bar.style.transform = "scaleX(1)";
    void bar.offsetWidth; // commit the full width first, so the change below animates
    bar.style.transition = `transform ${duration}ms linear`;
    bar.style.transform = "scaleX(0)";
  }, [duration]);
  return <div ref={ref} aria-hidden="true" className="absolute inset-x-0 bottom-0 h-1 origin-left bg-main-color/60" />;
}

function Spinner() {
  return (
    <span
      data-swal-loader=""
      aria-hidden="true"
      className="h-6 w-6 animate-spin rounded-full border-2 border-line-strong border-t-main-color"
    />
  );
}

// The swal2-popup and swal2-toast class names are how ShiftEditor tells that a modal alert is open.
function SwalToast({ alert: { options, loading } }: { alert: ActiveAlert }) {
  const title = toText(options.titleText || options.title);
  return (
    <div
      className={`pointer-events-none fixed left-4 right-4 top-4 z-[1600] flex ${options.position === "top" ? "justify-center" : "justify-end"}`}
    >
      <div
        role={options.icon === "error" ? "alert" : "status"}
        className="swal2-popup swal2-toast pointer-events-auto relative flex max-h-[80dvh] max-w-sm items-start gap-3 overflow-y-auto rounded-xl border border-line bg-panel p-3 text-left font-Poppins text-sm text-fg shadow-2xl"
      >
        {loading ? <Spinner /> : options.icon ? <StatusChip status={options.icon} small /> : null}
        <div className="min-w-0 pt-1 [overflow-wrap:anywhere]">
          {title && <p className="font-semibold">{title}</p>}
          <Body options={options} className="mt-1 text-fg-muted" />
        </div>
        {options.timer && options.timerProgressBar ? <TimerBar duration={options.timer} /> : null}
      </div>
    </div>
  );
}

const BUTTON =
  "inline-flex min-h-10 flex-1 items-center justify-center rounded-lg px-4 py-2 text-sm font-semibold outline-none transition focus-visible:ring-2 focus-visible:ring-main-color focus-visible:ring-offset-2 focus-visible:ring-offset-panel sm:flex-none";
const SECONDARY = "border border-line-strong text-fg hover:bg-hover";
const PRIMARY = "bg-main-color text-white hover:brightness-110";
const DANGER = "bg-red-600 text-white hover:bg-red-700";

function SwalModal({ alert }: { alert: ActiveAlert }) {
  const { id, options, loading } = alert;
  const popupRef = useRef<HTMLDivElement>(null);
  const dismissBy = (reason: SwalDismissReason) => settle(id, dismissed(reason));

  // Stays mounted while one alert replaces another, so the opener gets focus back at the very end.
  useModal(popupRef, {
    ownsEscape: true,
    onEscape: () => {
      if (options.allowEscapeKey !== false) dismissBy("esc");
    },
  });
  const backdrop = useBackdropClick(() => {
    if (options.allowOutsideClick !== false) dismissBy("backdrop");
  });

  useLayoutEffect(() => {
    const popup = popupRef.current;
    const target = popup?.querySelector<HTMLElement>("[data-swal-focus]") ?? popup;
    target?.focus({ preventScroll: true });
  }, [id]);

  return (
    <div {...backdrop} className="fixed inset-0 z-[1500] flex items-center justify-center bg-scrim p-4">
      <SwalPopup key={id} id={id} options={options} loading={loading} popupRef={popupRef} dismissBy={dismissBy} />
    </div>
  );
}

interface SwalPopupProps {
  id: number;
  options: SwalOptions;
  loading: boolean;
  popupRef: React.RefObject<HTMLDivElement | null>;
  dismissBy: (reason: SwalDismissReason) => void;
}

function SwalPopup({ id, options, loading, popupRef, dismissBy }: SwalPopupProps) {
  const uid = useId();
  const [value, setValue] = useState("");
  const [problem, setProblem] = useState("");
  const title = toText(options.titleText || options.title);
  const showConfirm = options.showConfirmButton !== false && !loading;
  const enterAllowed = options.allowEnterKey !== false;
  const isDanger = options.icon === "warning" && options.showCancelButton;

  const confirm = () => {
    const refusal = options.input && options.inputValidator?.(value);
    if (refusal) return setProblem(refusal);
    settle(id, { isConfirmed: true, isDenied: false, isDismissed: false, value: options.input ? value : true });
  };

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
    const inInput = event.target instanceof HTMLInputElement;
    if (inInput || !enterAllowed) event.preventDefault();
    if (inInput && enterAllowed && !loading) confirm();
  };

  return (
    <div
      ref={popupRef as React.RefObject<HTMLDivElement>}
      role="dialog"
      aria-modal="true"
      aria-busy={loading}
      aria-labelledby={title ? `${uid}-title` : undefined}
      aria-describedby={options.html || options.text ? `${uid}-body` : undefined}
      tabIndex={-1}
      onKeyDown={onKeyDown}
      className="swal2-popup relative flex max-h-full w-full max-w-md flex-col overflow-hidden rounded-xl border border-line bg-panel text-left font-Poppins text-fg shadow-2xl outline-none"
    >
      <div className="flex min-h-0 flex-1 items-start gap-4 overflow-y-auto p-5 sm:p-6">
        {options.icon && <StatusChip status={options.icon} />}
        <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
          {title && (
            <h2 id={`${uid}-title`} className="text-lg font-semibold leading-snug text-fg">
              {title}
            </h2>
          )}
          <Body options={options} id={`${uid}-body`} className="mt-1 text-sm text-fg-muted" />
          {options.input && (
            <div className="mt-4">
              {options.inputLabel && (
                <label htmlFor={`${uid}-input`} className="mb-1 block text-sm font-medium text-fg">
                  {options.inputLabel}
                </label>
              )}
              <input
                id={`${uid}-input`}
                data-swal-focus=""
                type="text"
                autoComplete="off"
                value={value}
                placeholder={options.inputPlaceholder}
                aria-label={options.inputLabel ? undefined : title}
                aria-invalid={problem !== ""}
                aria-describedby={problem ? `${uid}-problem` : undefined}
                onChange={(event) => {
                  setValue(event.target.value);
                  setProblem("");
                }}
                className="h-10 w-full rounded-lg border border-line-strong bg-panel-raised px-3 text-base text-fg outline-none focus:border-main-color focus:ring-1 focus:ring-main-color sm:text-sm"
              />
              {problem && (
                <p id={`${uid}-problem`} role="alert" className="mt-2 text-sm text-red-700 dark:text-red-400">
                  {problem}
                </p>
              )}
            </div>
          )}
          {options.footer && (
            <Html
              html={options.footer}
              className="mt-4 border-t border-line pt-3 text-xs text-fg-muted [&_a]:text-main-color [&_a]:underline"
            />
          )}
        </div>
      </div>
      {(showConfirm || loading || options.showDenyButton || options.showCancelButton) && (
        <div className="flex shrink-0 flex-wrap items-center justify-end gap-2 px-5 pb-5 sm:px-6">
          {options.showCancelButton && (
            <button type="button" onClick={() => dismissBy("cancel")} className={`${BUTTON} ${SECONDARY}`}>
              {options.cancelButtonText || "Cancel"}
            </button>
          )}
          {options.showDenyButton && (
            <button
              type="button"
              onClick={() => settle(id, { isConfirmed: false, isDenied: true, isDismissed: false, value: false })}
              className={`${BUTTON} ${SECONDARY}`}
            >
              {options.denyButtonText || "No"}
            </button>
          )}
          {showConfirm && (
            <button
              type="button"
              data-swal-focus={options.input || !enterAllowed ? undefined : ""}
              onClick={confirm}
              className={`${BUTTON} ${isDanger ? DANGER : PRIMARY}`}
            >
              {options.confirmButtonText || "OK"}
            </button>
          )}
          {loading && <Spinner />}
        </div>
      )}
      {options.timer && options.timerProgressBar ? <TimerBar duration={options.timer} /> : null}
    </div>
  );
}
