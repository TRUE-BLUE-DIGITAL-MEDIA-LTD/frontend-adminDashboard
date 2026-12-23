"use client";

import React, { useLayoutEffect, useRef } from "react";
import { createPortal } from "react-dom";

const GAP = 4;
const EDGE = 8;
const MIN_HEIGHT = 120;

/** Open panels, oldest first. Only the newest reacts to Escape; clicks inside newer ones are not "outside". */
const openPanels: HTMLElement[] = [];

export interface PopoverProps {
  open: boolean;
  /** Called on Escape and on a press outside both the anchor and the panel. */
  onClose: () => void;
  anchorRef: { readonly current: HTMLElement | null };
  children?: React.ReactNode;
  /** Make the panel at least as wide as the anchor. */
  matchWidth?: boolean;
  className?: string;
}

/** Panel in document.body, placed under the anchor (above it when there is more room there). */
export function Popover({ open, ...rest }: PopoverProps) {
  if (!open || typeof document === "undefined") return null;
  return createPortal(<Panel {...rest} />, document.body);
}

const stop = (e: React.SyntheticEvent) => e.stopPropagation();

function Panel({ onClose, anchorRef, children, matchWidth, className }: Omit<PopoverProps, "open">) {
  const panelRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  useLayoutEffect(() => {
    onCloseRef.current = onClose;
  });

  useLayoutEffect(() => {
    const panel = panelRef.current;
    if (!panel) return;
    let below = true;

    // Styles are written straight to the node, so following a scroll costs no React render.
    const place = (keepSide: boolean) => {
      const anchor = anchorRef.current;
      if (!anchor) return;
      const rect = anchor.getBoundingClientRect();
      const width = document.documentElement.clientWidth || window.innerWidth;
      const height = document.documentElement.clientHeight || window.innerHeight;
      // The visual viewport is what an on-screen keyboard leaves visible.
      const view = window.visualViewport;
      const top = view ? Math.max(0, view.offsetTop) : 0;
      const bottom = view ? Math.min(height, view.offsetTop + view.height) : height;

      const s = panel.style;
      s.maxWidth = `${width - 2 * EDGE}px`;
      s.minWidth = matchWidth ? `${Math.min(rect.width, width - 2 * EDGE)}px` : "";
      s.maxHeight = "";
      const natural = panel.offsetHeight;
      const roomBelow = bottom - rect.bottom - GAP - EDGE;
      const roomAbove = rect.top - top - GAP - EDGE;
      if (!keepSide || natural > (below ? roomBelow : roomAbove)) {
        below = natural <= roomBelow || roomBelow >= roomAbove;
      }
      s.maxHeight = `${Math.max(MIN_HEIGHT, below ? roomBelow : roomAbove)}px`;
      // Above the anchor the bottom edge is pinned, so a shrinking list stays attached to it.
      s.top = below ? `${rect.bottom + GAP}px` : "auto";
      s.bottom = below ? "auto" : `${height - rect.top + GAP}px`;
      s.left = `${Math.max(EDGE, Math.min(rect.left, width - EDGE - panel.offsetWidth))}px`;
      s.visibility = "visible";
    };

    const onMove = () => place(false);
    const onScroll = (e: Event) => {
      if (e.target instanceof Node && panel.contains(e.target)) return;
      place(true);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.isComposing) return;
      if (openPanels[openPanels.length - 1] !== panel) return;
      // Capture phase on window: runs before any dialog's own Escape handler.
      e.preventDefault();
      e.stopImmediatePropagation();
      if (panel.contains(document.activeElement)) focusAnchor(anchorRef.current);
      onCloseRef.current();
    };
    const onPress = (e: MouseEvent) => {
      const target = e.target as Node;
      const newer = openPanels.slice(openPanels.indexOf(panel));
      if (anchorRef.current?.contains(target) || newer.some((p) => p.contains(target))) return;
      onCloseRef.current();
    };

    openPanels.push(panel);
    place(false);
    window.addEventListener("keydown", onKey, true);
    document.addEventListener("mousedown", onPress, true);
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", onMove);
    window.visualViewport?.addEventListener("resize", onMove);
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(() => place(true));
    observer?.observe(panel);
    if (anchorRef.current) observer?.observe(anchorRef.current);
    return () => {
      openPanels.splice(openPanels.indexOf(panel), 1);
      window.removeEventListener("keydown", onKey, true);
      document.removeEventListener("mousedown", onPress, true);
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", onMove);
      window.visualViewport?.removeEventListener("resize", onMove);
      observer?.disconnect();
    };
  }, [anchorRef, matchWidth]);

  return (
    // React events bubble through portals: without the stops, a click here would reach a
    // backdrop or a clickable row that merely contains the anchor.
    <div
      ref={panelRef}
      data-ui-popover=""
      onClick={stop}
      onMouseDown={stop}
      onPointerDown={stop}
      style={{ position: "fixed", visibility: "hidden" }}
      className={[
        "z-[1400] flex flex-col overflow-auto rounded-xl border border-line bg-panel text-fg shadow-xl",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {children}
    </div>
  );
}

function focusAnchor(anchor: HTMLElement | null) {
  const selector = '[role="combobox"], button, input, select, textarea, a[href], [tabindex]';
  const target = anchor?.matches(selector) ? anchor : anchor?.querySelector<HTMLElement>(selector);
  target?.focus({ preventScroll: true });
}
