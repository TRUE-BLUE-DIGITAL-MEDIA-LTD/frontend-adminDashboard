"use client";

import React, { createContext, useContext, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { cx, Chip, FieldIcons, OptionList, useListbox } from "./listbox";
import { filterOptions } from "./listbox.logic";
import { Popover } from "./popover";

/* ── Combobox: compound parts, the caller filters and styles ── */

interface ComboboxContextValue {
  value: any;
  open: boolean;
  activeId: string | null;
  listId: string;
  setActiveId: (id: string | null) => void;
  /** `first`: highlight the first row instead of the selected one. */
  show: (first: boolean) => void;
  close: () => void;
  choose: (value: any) => void;
  /** Values of the mounted options, by DOM id. */
  values: React.MutableRefObject<Map<string, any>>;
  preferFirst: React.MutableRefObject<boolean>;
  inputRef: React.MutableRefObject<HTMLInputElement | null>;
  listRef: React.MutableRefObject<HTMLElement | null>;
  buttonRef: React.MutableRefObject<HTMLButtonElement | null>;
}

const ComboboxContext = createContext<ComboboxContextValue | null>(null);

function useCombobox() {
  const context = useContext(ComboboxContext);
  if (!context) throw new Error("Combobox parts must be rendered inside <Combobox>");
  return context;
}

export interface ComboboxProps {
  /** `undefined` leaves the selection to the component. */
  value?: any;
  onChange?: (value: any) => void;
  children?: React.ReactNode;
}

function ComboboxRoot({ value, onChange, children }: ComboboxProps) {
  const listId = useId();
  const [inner, setInner] = useState<any>(undefined);
  const [open, setOpen] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);
  const values = useRef(new Map<string, any>());
  const preferFirst = useRef(false);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const listRef = useRef<HTMLElement | null>(null);
  const buttonRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onPress = (e: MouseEvent) => {
      const target = e.target as Node;
      if ([inputRef, listRef, buttonRef].some((r) => r.current?.contains(target))) return;
      setOpen(false);
    };
    document.addEventListener("mousedown", onPress, true);
    return () => document.removeEventListener("mousedown", onPress, true);
  }, [open]);

  const context: ComboboxContextValue = {
    value: value === undefined ? inner : value,
    open,
    activeId: open ? activeId : null,
    listId,
    setActiveId,
    show: (first) => {
      preferFirst.current = first;
      setActiveId(null);
      setOpen(true);
    },
    close: () => setOpen(false),
    choose: (next) => {
      setInner(next);
      setOpen(false);
      onChange?.(next);
    },
    values,
    preferFirst,
    inputRef,
    listRef,
    buttonRef,
  };
  return <ComboboxContext.Provider value={context}>{children}</ComboboxContext.Provider>;
}

const rowsOf = (list: HTMLElement | null) =>
  Array.from(list?.querySelectorAll<HTMLElement>('[role="option"]') ?? []);

interface ComboboxInputProps {
  name?: string;
  className?: string;
  /** Text for the selected value while the user is not typing. */
  displayValue?: (value: any) => string;
  onChange?: (event: React.ChangeEvent<HTMLInputElement>) => void;
  "aria-label"?: string;
}

function ComboboxInput({ displayValue, onChange, ...rest }: ComboboxInputProps) {
  const c = useCombobox();
  const [typed, setTyped] = useState<string | null>(null);
  useEffect(() => {
    if (!c.open) setTyped(null);
  }, [c.open]);

  let shown = "";
  if (displayValue && c.value !== undefined) shown = displayValue(c.value) ?? "";
  else if (typeof c.value === "string") shown = c.value;

  const move = (to: (index: number, count: number) => number) => {
    const rows = rowsOf(c.listRef.current);
    if (!rows.length) return;
    const index = rows.findIndex((r) => r.id === c.activeId);
    c.setActiveId(rows[Math.min(rows.length - 1, Math.max(0, to(index, rows.length)))].id);
  };
  const chooseActive = () => {
    if (c.activeId !== null && c.values.current.has(c.activeId)) c.choose(c.values.current.get(c.activeId));
    else c.close();
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.nativeEvent.isComposing) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!c.open) c.show(false);
      else move((i) => (e.key === "ArrowDown" ? i + 1 : i - 1));
    } else if (!c.open) {
      return;
    } else if (e.key === "Home" || e.key === "End") {
      e.preventDefault();
      move((_, count) => (e.key === "Home" ? 0 : count - 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      chooseActive();
    } else if (e.key === "Tab") {
      chooseActive();
    } else if (e.key === "Escape") {
      // Closes only the list, not the dialog around it.
      e.preventDefault();
      e.stopPropagation();
      c.close();
    }
  };

  return (
    <input
      {...rest}
      ref={c.inputRef}
      type="text"
      role="combobox"
      autoComplete="off"
      aria-autocomplete="list"
      aria-expanded={c.open}
      aria-controls={c.open ? c.listId : undefined}
      aria-activedescendant={c.activeId ?? undefined}
      value={typed ?? shown}
      onChange={(e) => {
        setTyped(e.target.value);
        c.show(true);
        onChange?.(e);
      }}
      onKeyDown={onKeyDown}
    />
  );
}

function ComboboxButton({ className, children }: { className?: string; children?: React.ReactNode }) {
  const c = useCombobox();
  return (
    <button
      ref={c.buttonRef}
      type="button"
      tabIndex={-1}
      aria-label="Show options"
      aria-haspopup="listbox"
      aria-expanded={c.open}
      onClick={() => {
        if (c.open) c.close();
        else c.show(false);
        c.inputRef.current?.focus({ preventScroll: true });
      }}
      className={cx("min-w-[40px] justify-end", className)}
    >
      {children}
    </button>
  );
}

function ComboboxOptions({ className, children }: { className?: string; children?: React.ReactNode }) {
  const c = useCombobox();
  const { open, activeId, setActiveId, listRef, values, preferFirst, value } = c;

  // After every render: the caller may have filtered the highlighted row away.
  useLayoutEffect(() => {
    if (!open) return;
    const list = listRef.current;
    const rows = rowsOf(list);
    const active = rows.find((r) => r.id === activeId);
    if (!active) {
      const selected = preferFirst.current ? undefined : rows.find((r) => values.current.get(r.id) === value);
      const next = (selected ?? rows[0])?.id ?? null;
      if (next !== activeId) setActiveId(next);
    }
  });
  useLayoutEffect(() => {
    const list = listRef.current;
    const row = activeId === null ? null : document.getElementById(activeId);
    if (!list || !row) return;
    const bottom = row.offsetTop + row.offsetHeight;
    if (row.offsetTop < list.scrollTop) list.scrollTop = row.offsetTop;
    else if (bottom > list.scrollTop + list.clientHeight) list.scrollTop = bottom - list.clientHeight;
  }, [activeId, listRef]);

  if (!open) return null;
  return (
    <div
      ref={(node) => {
        listRef.current = node;
      }}
      id={c.listId}
      role="listbox"
      onMouseDown={(e) => e.preventDefault()}
      className={className}
    >
      {children}
    </div>
  );
}

interface ComboboxOptionProps {
  value: any;
  className?: string | ((state: { active: boolean; selected: boolean }) => string);
  children?: React.ReactNode | ((state: { active: boolean; selected: boolean }) => React.ReactNode);
}

function ComboboxOption({ value, className, children }: ComboboxOptionProps) {
  const c = useCombobox();
  const id = useId();
  const { values } = c;
  // Child effects run before ComboboxOptions' effect, which reads this map.
  useLayoutEffect(() => {
    const map = values.current;
    map.set(id, value);
    return () => {
      map.delete(id);
    };
  }, [id, value, values]);
  const state = { active: c.activeId === id, selected: c.value === value };
  return (
    <div
      id={id}
      role="option"
      aria-selected={state.selected}
      onClick={() => {
        c.choose(value);
        c.inputRef.current?.focus({ preventScroll: true });
      }}
      onMouseMove={() => c.activeId !== id && c.setActiveId(id)}
      className={typeof className === "function" ? className(state) : className}
    >
      {typeof children === "function" ? children(state) : children}
    </div>
  );
}

export const Combobox = Object.assign(ComboboxRoot, {
  Input: ComboboxInput,
  Button: ComboboxButton,
  Options: ComboboxOptions,
  Option: ComboboxOption,
});

export interface TransitionProps {
  /** Runs once the list has closed. */
  afterLeave?: () => void;
  /** Accepted so existing call sites type-check; the list closes without a fade. */
  as?: React.ElementType;
  leave?: string;
  leaveFrom?: string;
  leaveTo?: string;
  children?: React.ReactNode;
}

/** Wrapper for Combobox.Options that reports when the list has closed. */
export function Transition({ afterLeave, children }: TransitionProps) {
  const { open } = useCombobox();
  const wasOpen = useRef(open);
  useEffect(() => {
    if (wasOpen.current && !open) afterLeave?.();
    wasOpen.current = open;
    // Only the change of `open` counts, not a new callback.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  return <>{children}</>;
}

/* ── Autocomplete: several values as chips inside a TextField ── */

/** Spread onto TextField in `renderInput`. */
export interface AutocompleteRenderInputParams {
  id: string;
  fullWidth: true;
  inputProps: React.InputHTMLAttributes<HTMLInputElement> & { ref?: React.Ref<HTMLInputElement> };
  InputProps: {
    ref: React.Ref<HTMLDivElement>;
    className: string;
    startAdornment: React.ReactNode;
    endAdornment: React.ReactNode;
  };
}

export interface AutocompleteProps<T> {
  multiple: true;
  options: readonly T[];
  value: readonly T[];
  /** Gets a new array each time, so the caller may modify it. */
  onChange: (event: null, value: T[]) => void;
  getOptionLabel: (option: T) => string;
  renderInput: (params: AutocompleteRenderInputParams) => React.ReactNode;
}

const neverDisabled = () => false;

export function Autocomplete<T>({ options, value, onChange, getOptionLabel, renderInput }: AutocompleteProps<T>) {
  const id = useId();
  const boxRef = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState("");
  const matches = (text: string) =>
    filterOptions(options.map((option) => ({ option, label: getOptionLabel(option) })), text, "label");
  // `options` and `getOptionLabel` are usually rebuilt by the caller, so memoising rarely hits; it is cheap.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const visible = useMemo(() => matches(query), [options, query]);

  const list = useListbox<HTMLInputElement>({
    count: visible.length,
    label: (i) => visible[i].label,
    isDisabled: neverDisabled,
    startIndex: () => -1,
    onClosed: () => setQuery(""),
  });

  const remove = (item: T) => onChange(null, value.filter((v) => v !== item));
  const pick = ({ option }: { option: T }) => {
    list.hide();
    if (value.includes(option)) remove(option);
    else onChange(null, [...value, option]);
  };

  const params: AutocompleteRenderInputParams = {
    id,
    fullWidth: true,
    inputProps: {
      ref: list.triggerRef,
      role: "combobox",
      autoComplete: "off",
      "aria-autocomplete": "list",
      "aria-expanded": list.open,
      "aria-controls": list.open ? list.listId : undefined,
      "aria-activedescendant": list.open && list.active >= 0 ? list.optionId(list.active) : undefined,
      className: "!w-auto min-w-[80px]",
      value: query,
      onChange: (e) => {
        if (!list.open) list.show();
        setQuery(e.target.value);
        list.setActive(matches(e.target.value).length ? 0 : -1);
      },
      onClick: () => !list.open && list.show(),
      onBlur: list.close,
      onKeyDown: (e) => {
        if (e.key === "Backspace" && !query && value.length) remove(value[value.length - 1]);
        else list.onKeyDown(e);
      },
    },
    InputProps: {
      ref: boxRef,
      className: "flex-wrap",
      startAdornment: value.length > 0 && (
        <span className="flex max-w-full flex-wrap gap-1 py-1 pl-2">
          {value.map((v, i) => (
            <Chip key={i} label={getOptionLabel(v)} onRemove={() => remove(v)} />
          ))}
        </span>
      ),
      endAdornment: (
        <span
          className="flex min-h-[40px] flex-1 cursor-pointer items-stretch justify-end"
          onMouseDown={(e) => e.preventDefault()}
          onClick={list.toggle}
        >
          <FieldIcons open={list.open} onClear={value.length > 0 ? () => onChange(null, []) : undefined} />
        </span>
      ),
    },
  };

  return (
    <>
      {renderInput(params)}
      <Popover open={list.open} onClose={list.close} anchorRef={boxRef} matchWidth>
        <OptionList
          key={query}
          id={list.listId}
          options={visible}
          optionId={list.optionId}
          active={list.active}
          onActive={list.setActive}
          onPick={pick}
          isSelected={(o: { option: T }) => value.includes(o.option)}
          isDisabled={neverDisabled}
          label={(o: { label: string }) => o.label}
          emptyMessage="No options"
          multiple
        />
      </Popover>
    </>
  );
}
