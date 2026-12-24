"use client";
import { useId, useLayoutEffect, useRef, useState, useSyncExternalStore, type RefObject } from "react";

/* Shared behaviour of modal overlays: stacking, Escape, focus trap, focus return, scroll lock.
   Stacking order: Dialog z-[1000], Swal z-[1500], Toast and Snackbar z-[1600]. */

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [contenteditable="true"], [tabindex]:not([tabindex="-1"])';

/** Open modals, topmost last. Only the topmost reacts to the keyboard. */
const stack: symbol[] = [];

// A class with !important, not an inline style: page modals write body.style.overflow
// themselves, often while an alert is open, and restoring a saved value would undo that.
const LOCK_CLASS = "!overflow-hidden";
let locks = 0;
let paddingBefore = "";

function lockScroll() {
  if (locks++ > 0) return;
  const { clientWidth } = document.documentElement;
  const scrollbar = clientWidth > 0 ? window.innerWidth - clientWidth : 0;
  paddingBefore = document.body.style.paddingRight;
  if (scrollbar > 0) document.body.style.paddingRight = `${scrollbar}px`;
  document.body.classList.add(LOCK_CLASS);
}

function unlockScroll() {
  if (--locks > 0) return;
  document.body.classList.remove(LOCK_CLASS);
  document.body.style.paddingRight = paddingBefore;
}

function focusables(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
    (el) => el.checkVisibility?.() ?? true,
  );
}

function trapTab(event: KeyboardEvent, container: HTMLElement) {
  const active = document.activeElement;
  const inside = container.contains(active);
  // Focus in a menu portalled out of this modal belongs to that menu.
  if (!inside && active && active !== document.body) return;
  const items = focusables(container);
  const first = items[0] ?? container;
  const last = items[items.length - 1] ?? container;
  const atEdge = !inside || active === container || active === (event.shiftKey ? first : last);
  if (!atEdge) return;
  if (active === container && !event.shiftKey && items.length > 0) return; // the browser moves to the first one
  event.preventDefault();
  (event.shiftKey ? last : first).focus();
}

interface ModalOptions {
  onEscape: (event: KeyboardEvent) => void;
  /**
   * false (Dialog): Escape is handled last, so a menu open inside can use it first by calling
   * preventDefault or stopPropagation. true (Swal): handled first and hidden from the page.
   */
  ownsEscape?: boolean;
}

/** Call from a component that is mounted only while the modal is open. */
export function useModal(ref: RefObject<HTMLElement | null>, options: ModalOptions) {
  // Read during the first render: an autoFocus child takes focus before any effect runs.
  const [opener] = useState(() => document.activeElement as HTMLElement | null);
  const latest = useRef(options);
  latest.current = options;
  const ownsEscape = options.ownsEscape ?? false;

  useLayoutEffect(() => {
    const token = Symbol("modal");
    stack.push(token);
    lockScroll();
    if (!ref.current?.contains(document.activeElement)) ref.current?.focus({ preventScroll: true });

    const isTop = () => stack[stack.length - 1] === token;
    const onEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.isComposing || event.defaultPrevented || !isTop()) return;
      if (ownsEscape) event.stopPropagation();
      latest.current.onEscape(event);
    };
    const onTab = (event: KeyboardEvent) => {
      if (event.key === "Tab" && !event.defaultPrevented && isTop() && ref.current) trapTab(event, ref.current);
    };
    window.addEventListener("keydown", onEscape, ownsEscape);
    window.addEventListener("keydown", onTab);
    return () => {
      window.removeEventListener("keydown", onEscape, ownsEscape);
      window.removeEventListener("keydown", onTab);
      stack.splice(stack.indexOf(token), 1);
      unlockScroll();
      if (opener?.isConnected && opener !== document.body) opener.focus({ preventScroll: true });
    };
  }, [ref, opener, ownsEscape]);
}

/** Names the dialog after its first heading, whether that is ours or the caller's own. */
export function useHeadingName(ref: RefObject<HTMLElement | null>) {
  const headingId = useId();
  useLayoutEffect(() => {
    const heading = ref.current?.querySelector("h1, h2, h3");
    if (!heading) return;
    heading.id ||= headingId;
    ref.current?.setAttribute("aria-labelledby", heading.id);
  }, [ref, headingId]);
}

/** Backdrop props: only a press that starts and ends on the backdrop counts, not a text selection dragged out. */
export function useBackdropClick(onBackdrop: (event: React.MouseEvent) => void) {
  const pressed = useRef(false);
  return {
    onMouseDown: (event: React.MouseEvent) => {
      pressed.current = event.target === event.currentTarget;
    },
    onClick: (event: React.MouseEvent) => {
      if (pressed.current && event.target === event.currentTarget) onBackdrop(event);
      pressed.current = false;
    },
  };
}

const noSubscribe = () => () => {};

/** false on the server and while hydrating, so portals render only in the browser. */
export function useIsClient(): boolean {
  return useSyncExternalStore(
    noSubscribe,
    () => true,
    () => false,
  );
}
