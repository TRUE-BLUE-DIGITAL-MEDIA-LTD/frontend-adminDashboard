"use client";

import React, { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { FaCheck, FaChevronDown, FaMagnifyingGlass, FaSpinner, FaXmark } from "react-icons/fa6";

/** Building blocks shared by Dropdown, MultiSelect and Autocomplete. */

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

/**
 * Caller classes plus a default for each look they leave open. Two Tailwind classes for the
 * same property are resolved by stylesheet order, so a default is only added when it cannot clash.
 */
export function fieldClass(...classNames: (string | undefined)[]) {
  const own = cx(...classNames);
  const tokens = own.split(/\s+/);
  const has = (re: RegExp) => tokens.some((t) => re.test(t));
  return cx(
    "relative min-h-[40px] max-w-full cursor-pointer border text-left focus-within:border-main-color focus-within:ring-1 focus-within:ring-main-color",
    !has(/^rounded/) && "rounded-lg",
    !has(/^border-[a-z]{3,}/) && "border-line-strong",
    !has(/^bg-/) && "bg-panel-raised",
    !has(/^text-(xs|sm|base|lg|\d?xl)$/) && "text-sm",
    !has(/^text-(fg|white|black|[a-z]+-\d)/) && "text-fg",
    own,
  );
}

interface ListboxOptions {
  count: number;
  /** Text used by type-ahead. */
  label: (index: number) => string;
  isDisabled: (index: number) => boolean;
  /** Index to highlight on open, -1 for the first. */
  startIndex: () => number;
  /** Disabled or loading: cannot open. */
  blocked?: boolean;
  /** Runs on every close, e.g. to reset the filter. */
  onClosed?: () => void;
}

/** Open state, highlighted row and keyboard handling. DOM focus stays on the trigger or the filter box. */
export function useListbox<E extends HTMLElement>(o: ListboxOptions) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const triggerRef = useRef<E>(null);
  const typed = useRef({ text: "", at: 0 });
  const optionId = (index: number) => `${id}-option-${index}`;

  const step = (from: number, by: 1 | -1) => {
    for (let i = from + by; i >= 0 && i < o.count; i += by) if (!o.isDisabled(i)) return i;
    return from;
  };
  const show = () => {
    if (o.blocked) return;
    const start = o.startIndex();
    setActive(start >= 0 ? start : step(-1, 1));
    setOpen(true);
  };
  const close = () => {
    setOpen(false);
    o.onClosed?.();
  };
  /** Close and give focus back to the trigger. */
  const hide = () => {
    close();
    triggerRef.current?.focus({ preventScroll: true });
  };

  const typeAhead = (char: string) => {
    const now = Date.now();
    const text = (now - typed.current.at < 600 ? typed.current.text : "") + char.toLowerCase();
    typed.current = { text, at: now };
    const from = Math.max(0, open ? active : o.startIndex());
    for (let n = text.length === 1 ? 1 : 0; n <= o.count; n++) {
      const i = (from + n) % o.count;
      if (!o.isDisabled(i) && o.label(i).toLowerCase().startsWith(text)) return setActive(i);
    }
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
    if (o.blocked || e.nativeEvent.isComposing) return;
    const inText = e.target instanceof HTMLInputElement;
    const isOpenKey = e.key === "ArrowDown" || e.key === "ArrowUp";
    const isPickKey = e.key === "Enter" || (e.key === " " && !inText);
    if (!open && (isOpenKey || (isPickKey && !inText))) {
      e.preventDefault();
      show();
    } else if (open && e.key === "Tab") {
      // From the trigger the browser then moves on in page order, also inside a focus trap.
      hide();
    } else if (open && isOpenKey) {
      e.preventDefault();
      setActive(step(active, e.key === "ArrowDown" ? 1 : -1));
    } else if (open && isPickKey) {
      e.preventDefault();
      document.getElementById(optionId(active))?.click();
    } else if (open && !inText && (e.key === "Home" || e.key === "End")) {
      e.preventDefault();
      setActive(e.key === "Home" ? step(-1, 1) : step(o.count, -1));
    } else if (!inText && o.count > 0 && e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      if (!open) show();
      typeAhead(e.key);
    }
  };

  /** Click handler for the whole field. */
  const toggle = (e: React.MouseEvent) => {
    // Inside a <label> the browser would also click the field's first button, toggling twice.
    e.preventDefault();
    if (open) return hide();
    triggerRef.current?.focus({ preventScroll: true });
    show();
  };

  return {
    open: open && !o.blocked,
    active,
    setActive,
    show,
    close,
    hide,
    toggle,
    onKeyDown,
    triggerRef,
    optionId,
    listId: `${id}-list`,
  };
}

const PAGE = 60;
const around = (index: number) => {
  const start = Math.max(0, index - PAGE / 2);
  return { start, end: start + PAGE };
};

interface OptionListProps {
  id: string;
  options: readonly any[];
  optionId: (index: number) => string;
  active: number;
  onActive: (index: number) => void;
  onPick: (option: any) => void;
  isSelected: (option: any) => boolean;
  isDisabled: (option: any) => boolean;
  label: (option: any) => string;
  template?: (option: any) => React.ReactNode;
  emptyMessage: React.ReactNode;
  multiple?: boolean;
  itemClassName?: string;
}

/**
 * Only a slice of the rows is in the DOM. It grows as the user scrolls or moves the highlight,
 * so thousands of templated rows open instantly and rows may still have different heights.
 */
export function OptionList(p: OptionListProps) {
  const { options, active, optionId } = p;
  const listRef = useRef<HTMLDivElement>(null);
  const [range, setRange] = useState(() => around(active));
  const shown = useRef({ start: range.start, height: 0 });
  const fromMouse = useRef(false);

  let { start, end } = range;
  if (start >= options.length) ({ start, end } = around(0));
  if (active >= 0 && active < options.length && (active < start || active >= end)) {
    // Close by: extend, so the rows on screen stay. Far away (End, type-ahead): jump.
    if (active >= end && active < end + PAGE) end = active + PAGE;
    else if (active < start && active >= start - PAGE) start = Math.max(0, active - PAGE);
    else ({ start, end } = around(active));
  }
  if (start !== range.start || end !== range.end) setRange({ start, end });

  useLayoutEffect(() => {
    const list = listRef.current;
    if (!list) return;
    // Rows added above push the content down: scroll by the same amount.
    if (start < shown.current.start) list.scrollTop += list.scrollHeight - shown.current.height;
    shown.current = { start, height: list.scrollHeight };
  }, [start, end, options]);

  const reveal = () => {
    const list = listRef.current;
    const row = document.getElementById(optionId(active));
    // Not scrollIntoView: that may also scroll the page behind the panel.
    if (list && row && !fromMouse.current) {
      const top = row.offsetTop;
      const bottom = top + row.offsetHeight;
      if (top < list.scrollTop) list.scrollTop = top - 4;
      else if (bottom > list.scrollTop + list.clientHeight) list.scrollTop = bottom - list.clientHeight + 4;
    }
    fromMouse.current = false;
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useLayoutEffect(reveal, [active]);
  // Once more after the popover has limited the panel to the room on screen.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(reveal, []);

  const onScroll = () => {
    const list = listRef.current;
    if (!list) return;
    if (end < options.length && list.scrollTop + list.clientHeight > list.scrollHeight - 200) {
      setRange({ start, end: end + PAGE });
    } else if (start > 0 && list.scrollTop < 200) {
      setRange({ start: Math.max(0, start - PAGE), end });
    }
  };

  // Stable callbacks keep the memoised rows from re-rendering when only the highlight moves.
  const latest = useRef(p);
  useLayoutEffect(() => {
    latest.current = p;
  });
  const pick = useCallback((option: any) => latest.current.onPick(option), []);
  const hover = useCallback((index: number) => {
    if (latest.current.active === index) return;
    fromMouse.current = true;
    latest.current.onActive(index);
  }, []);

  return (
    <div
      ref={listRef}
      id={p.id}
      role="listbox"
      aria-multiselectable={p.multiple || undefined}
      onScroll={onScroll}
      // Keep DOM focus where the keyboard handler is.
      onMouseDown={(e) => e.preventDefault()}
      className="relative max-h-72 min-h-0 flex-1 overflow-auto overscroll-contain p-1 [overflow-anchor:none]"
    >
      {options.length === 0 && <div className="px-3 py-3 text-sm text-fg-muted">{p.emptyMessage}</div>}
      {options.slice(start, end).map((option, i) => (
        <Row
          key={start + i}
          id={optionId(start + i)}
          option={option}
          index={start + i}
          count={options.length}
          label={p.label(option)}
          template={p.template}
          selected={p.isSelected(option)}
          active={start + i === active}
          disabled={p.isDisabled(option)}
          checkbox={p.multiple}
          className={p.itemClassName}
          onPick={pick}
          onHover={hover}
        />
      ))}
    </div>
  );
}

interface RowProps {
  id: string;
  option: any;
  index: number;
  count: number;
  label: string;
  template?: (option: any) => React.ReactNode;
  selected: boolean;
  active: boolean;
  disabled: boolean;
  checkbox?: boolean;
  className?: string;
  onPick: (option: any) => void;
  onHover: (index: number) => void;
}

const Row = React.memo(function Row(p: RowProps) {
  return (
    <div
      id={p.id}
      role="option"
      aria-selected={p.selected}
      aria-disabled={p.disabled || undefined}
      aria-posinset={p.index + 1}
      aria-setsize={p.count}
      onClick={() => !p.disabled && p.onPick(p.option)}
      onMouseMove={() => !p.disabled && p.onHover(p.index)}
      className={cx(
        "flex min-h-[40px] items-center gap-3 rounded-lg px-3 py-2 text-left text-sm",
        p.disabled ? "cursor-not-allowed opacity-50" : "cursor-pointer",
        p.selected && !p.checkbox ? (p.active ? "bg-main-color/25" : "bg-main-color/15") : p.active && "bg-hover",
        p.className,
      )}
    >
      {p.checkbox && <CheckMark checked={p.selected} />}
      <div className="min-w-0 flex-1 break-words [&>*]:max-w-full">{p.template ? p.template(p.option) : p.label}</div>
      {!p.checkbox && p.selected && <FaCheck aria-hidden="true" className="shrink-0 text-main-color" />}
    </div>
  );
});

export function CheckMark({ checked }: { checked: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={cx(
        "flex h-4 w-4 shrink-0 items-center justify-center rounded border",
        checked ? "border-main-color bg-main-color text-white" : "border-line-strong",
      )}
    >
      {checked && <FaCheck className="h-2.5 w-2.5" />}
    </span>
  );
}

interface FilterBoxProps {
  value: string;
  onChange: (value: string) => void;
  onKeyDown: (e: React.KeyboardEvent<HTMLElement>) => void;
  listId: string;
  activeId?: string;
}

export function FilterBox({ value, onChange, onKeyDown, listId, activeId }: FilterBoxProps) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => ref.current?.focus({ preventScroll: true }), []);
  return (
    <div className="relative min-w-0 flex-1">
      <FaMagnifyingGlass aria-hidden="true" className="absolute left-3 top-1/2 h-3 w-3 -translate-y-1/2 text-fg-subtle" />
      <input
        ref={ref}
        type="text"
        role="searchbox"
        aria-label="Search options"
        aria-controls={listId}
        aria-activedescendant={activeId}
        autoComplete="off"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={onKeyDown}
        className="h-10 w-full rounded-lg border border-line bg-surface pl-8 pr-3 text-base text-fg outline-none focus:border-main-color sm:text-sm"
      />
    </div>
  );
}

/** Clear button and arrow (or spinner) at the right of a field. */
export function FieldIcons({
  open,
  loading,
  onClear,
  className,
}: {
  open: boolean;
  loading?: boolean;
  onClear?: () => void;
  className?: string;
}) {
  return (
    <>
      {onClear && (
        <button
          type="button"
          aria-label="Clear"
          onClick={(e) => {
            e.stopPropagation();
            onClear();
          }}
          className="flex w-10 shrink-0 items-center justify-center self-stretch text-fg-muted hover:text-fg"
        >
          <FaXmark aria-hidden="true" className="h-3.5 w-3.5" />
        </button>
      )}
      <span aria-hidden="true" className={cx("shrink-0 self-center text-fg-muted", className ?? "pr-3")}>
        {loading ? (
          <FaSpinner className="h-3.5 w-3.5 animate-spin" />
        ) : (
          <FaChevronDown className={cx("h-3 w-3 transition-transform", open && "rotate-180")} />
        )}
      </span>
    </>
  );
}

export function Chip({ label, onRemove }: { label: string; onRemove?: () => void }) {
  return (
    <span className="inline-flex max-w-full items-center gap-1 rounded-md bg-main-color/15 py-1 pl-2 pr-1 text-xs text-fg">
      <span className="truncate">{label}</span>
      {onRemove && (
        <button
          type="button"
          aria-label={`Remove ${label}`}
          onClick={(e) => {
            e.stopPropagation();
            onRemove();
          }}
          // The ::after enlarges the touch target without making the chip taller.
          className="relative flex h-5 w-5 shrink-0 items-center justify-center rounded text-fg-muted after:absolute after:-inset-2 hover:bg-hover hover:text-fg"
        >
          <FaXmark aria-hidden="true" className="h-3 w-3" />
        </button>
      )}
    </span>
  );
}
