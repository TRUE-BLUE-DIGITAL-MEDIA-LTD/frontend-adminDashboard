"use client";

import { useId, useRef, useState, type KeyboardEvent } from "react";
import { InputContext, useSlottedContext } from "react-aria-components";
import { MdCalendarToday } from "react-icons/md";
import {
  formatDate,
  formatRange,
  parseDate,
  parseRange,
  type DateFormat,
  type RangeValue,
} from "./calendar.logic";
import { CalendarPanel } from "./calendarPanel";
import { fieldFrame } from "./inputNumber.logic";
import { Popover } from "./popover";
import type { Nullable } from "./types";

export type CalendarSelectionMode = "single" | "range";
export type CalendarValue<TMode extends CalendarSelectionMode> =
  TMode extends "range" ? RangeValue : Date;
export type CalendarChangeEvent<
  TMode extends CalendarSelectionMode = "single",
> = { value: Nullable<CalendarValue<TMode>> };

export type CalendarProps<TMode extends CalendarSelectionMode = "single"> = {
  value?: Nullable<CalendarValue<TMode>>;
  /** A range emits [start, null] after the first pick, then [start, end]. */
  onChange?: (event: CalendarChangeEvent<TMode>) => void;
  selectionMode?: TMode;
  view?: "date" | "month";
  dateFormat?: DateFormat;
  showTime?: boolean;
  timeOnly?: boolean;
  /** Times are always shown on a 24 hour clock. */
  hourFormat?: "24";
  hideOnRangeSelection?: boolean;
  showButtonBar?: boolean;
  showIcon?: boolean;
  readOnlyInput?: boolean;
  required?: boolean;
  disabled?: boolean;
  name?: string;
  placeholder?: string;
  className?: string;
  inputClassName?: string;
  panelClassName?: string;
};

const DEFAULT_INPUT_CLASS = "w-full bg-transparent px-2 py-1.5 text-fg";
export function Calendar<TMode extends CalendarSelectionMode = "single">({
  value,
  onChange,
  selectionMode,
  view = "date",
  dateFormat = "mm/dd/yy",
  showTime = false,
  timeOnly = false,
  hideOnRangeSelection = false,
  showButtonBar = false,
  showIcon = false,
  readOnlyInput = false,
  required,
  disabled,
  name,
  placeholder,
  className,
  inputClassName = DEFAULT_INPUT_CLASS,
  panelClassName = "",
}: CalendarProps<TMode>) {
  // Inside a react-aria TextField, this links the input to its Label.
  const field = useSlottedContext(InputContext);
  const panelId = useId();
  const anchorRef = useRef<HTMLSpanElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [focusPanel, setFocusPanel] = useState(false);
  const [draft, setDraft] = useState<string | null>(null);

  const isRange = selectionMode === "range";
  const anyValue = value as Nullable<Date | RangeValue>;
  const format = { dateFormat, showTime, timeOnly };
  const formatted = Array.isArray(anyValue)
    ? formatRange(anyValue, format)
    : formatDate(anyValue, format);

  const emit = (next: Date | RangeValue | null) => {
    setDraft(null);
    onChange?.({ value: next as Nullable<CalendarValue<TMode>> });
  };

  const show = (withFocus: boolean) => {
    if (disabled) return;
    setFocusPanel(withFocus);
    setOpen(true);
  };

  const close = () => {
    const hadFocus = panelRef.current?.contains(document.activeElement);
    setOpen(false);
    if (hadFocus) inputRef.current?.focus();
  };

  /** Applies typed text. Returns false when it is not a complete date. */
  const commitDraft = () => {
    if (draft === null) return true;
    const text = draft.trim();
    setDraft(null);
    if (text === formatted) return true;
    if (text === "") {
      emit(null);
      return true;
    }
    const parsed = isRange ? parseRange(text, format) : parseDate(text, format);
    if (parsed) emit(parsed);
    return Boolean(parsed);
  };

  const handleInputKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      const active =
        panelRef.current?.querySelector<HTMLElement>("[data-active]");
      if (active) active.focus();
      else show(true);
    } else if (event.key === "Enter") {
      if (!commitDraft()) event.preventDefault();
      setOpen(false);
    } else if (event.key === "Tab") {
      setOpen(false);
    }
  };

  /** Tab cycles inside the panel, which is far from the field in the DOM. */
  const handlePanelKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "Tab") return;
    const items = Array.from(
      event.currentTarget.querySelectorAll<HTMLElement>("button, input"),
    ).filter((item) => item.tabIndex >= 0);
    const edge = event.shiftKey ? items[0] : items[items.length - 1];
    if (document.activeElement !== edge) return;
    event.preventDefault();
    (event.shiftKey ? items[items.length - 1] : items[0]).focus();
  };

  const handleSelect = (next: Date | RangeValue | null, isDone: boolean) => {
    emit(next);
    if (isDone && (next === null || !isRange || hideOnRangeSelection)) close();
  };

  return (
    <span
      ref={anchorRef}
      className={`inline-flex ${fieldFrame(className)} ${disabled ? "opacity-60" : ""}`}
    >
      <input
        ref={inputRef}
        id={field?.id}
        aria-label={field?.["aria-label"]}
        aria-labelledby={field?.["aria-labelledby"]}
        type="text"
        role="combobox"
        aria-haspopup="dialog"
        aria-autocomplete="none"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        autoComplete="off"
        name={name}
        placeholder={placeholder}
        required={required}
        disabled={disabled}
        readOnly={readOnlyInput}
        value={draft ?? formatted}
        onChange={(event) => setDraft(event.target.value)}
        onClick={() => show(false)}
        onKeyDown={handleInputKeyDown}
        onBlur={commitDraft}
        className={`h-full min-w-0 outline-none placeholder:text-fg-subtle disabled:cursor-not-allowed ${inputClassName}`}
      />
      {showIcon && (
        <button
          type="button"
          aria-label="Choose date"
          aria-haspopup="dialog"
          aria-expanded={open}
          tabIndex={-1}
          disabled={disabled}
          onClick={() => (open ? close() : show(true))}
          className="flex h-full min-h-[38px] w-10 shrink-0 items-center justify-center text-fg-muted hover:text-fg disabled:cursor-not-allowed"
        >
          <MdCalendarToday aria-hidden />
        </button>
      )}
      <Popover
        open={open}
        onClose={close}
        anchorRef={anchorRef}
        className={panelClassName}
      >
        {open && (
          <div
            ref={panelRef}
            id={panelId}
            role="dialog"
            aria-label={timeOnly ? "Choose time" : "Choose date"}
            onKeyDown={handlePanelKeyDown}
            className={`max-w-full shrink-0 p-3 text-fg ${timeOnly ? "" : "w-[304px]"}`}
          >
            <CalendarPanel
              value={anyValue}
              isRange={isRange}
              view={view}
              showTime={showTime}
              timeOnly={timeOnly}
              showButtonBar={showButtonBar}
              autoFocus={focusPanel}
              onSelect={handleSelect}
            />
          </div>
        )}
      </Popover>
    </span>
  );
}
