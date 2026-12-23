"use client";

import React, { useMemo, useRef, useState } from "react";
import { deepEquals, filterOptions, multiSelectValue, optionText } from "./listbox.logic";
import { CheckMark, Chip, cx, FieldIcons, fieldClass, FilterBox, OptionList, useListbox } from "./listbox";
import { Popover } from "./popover";

export interface MultiSelectChangeEvent {
  /** Selected values in the order they were picked; `[]` after a clear. */
  value: any;
}

export interface MultiSelectProps {
  value?: any[] | null;
  options?: readonly any[] | null;
  onChange?: (event: MultiSelectChangeEvent) => void;
  optionLabel?: string;
  placeholder?: string;
  filter?: boolean;
  showClear?: boolean;
  /** "chip" shows each value with its own remove button instead of a comma-separated text. */
  display?: "comma" | "chip";
  /** Above this many the field shows "N items selected". */
  maxSelectedLabels?: number;
  loading?: boolean;
  itemTemplate?: (option: any) => React.ReactNode;
  className?: string;
  panelClassName?: string;
  "aria-label"?: string;
}

const NONE: readonly any[] = [];
const isDisabled = (option: any) => !!option?.disabled;

/** Same object first (fast), deep comparison second (values restored from elsewhere). */
function matcher(values: readonly any[]) {
  const known = new Set(values);
  return (value: any) => known.has(value) || values.some((v) => deepEquals(v, value));
}

export function MultiSelect(props: MultiSelectProps) {
  const { onChange, optionLabel, placeholder, filter, loading, maxSelectedLabels } = props;
  const options = props.options ?? NONE;
  const values = props.value ?? NONE;
  const rootRef = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState("");

  const label = (option: any) => optionText(option, optionLabel);
  const hasValue = useMemo(() => matcher(values), [values]);
  const isSelected = (option: any) => hasValue(multiSelectValue(option));
  const labels = useMemo(() => {
    const byValue = new Map(options.map((o) => [multiSelectValue(o), o]));
    return values.map((v) =>
      optionText(byValue.get(v) ?? options.find((o) => deepEquals(multiSelectValue(o), v)) ?? v, optionLabel),
    );
  }, [options, values, optionLabel]);
  const filterBy = optionLabel ?? "label";
  const visible = useMemo(() => filterOptions(options, query, filterBy), [options, query, filterBy]);

  const list = useListbox<HTMLButtonElement>({
    count: visible.length,
    label: (i) => label(visible[i]),
    isDisabled: (i) => isDisabled(visible[i]),
    startIndex: () => visible.findIndex(isSelected),
    blocked: loading,
    onClosed: () => setQuery(""),
  });
  const activeId = list.open && list.active >= 0 ? list.optionId(list.active) : undefined;
  const allSelected = useMemo(() => {
    const enabled = list.open ? visible.filter((o) => !isDisabled(o)) : NONE;
    return enabled.length > 0 && enabled.every((o) => hasValue(multiSelectValue(o)));
  }, [list.open, visible, hasValue]);

  const search = (text: string) => {
    setQuery(text);
    list.setActive(filterOptions(options, text, filterBy).findIndex((o) => !isDisabled(o)));
  };
  const without = (value: any) => values.filter((v) => !deepEquals(v, value));
  const pick = (option: any) => {
    const value = multiSelectValue(option);
    onChange?.({ value: hasValue(value) ? without(value) : [...values, value] });
  };
  const toggleAll = () =>
    onChange?.({ value: allSelected ? [] : visible.filter((o) => !isDisabled(o)).map(multiSelectValue) });
  const clear = () => onChange?.({ value: [] });
  const onKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
    const inText = e.target instanceof HTMLInputElement;
    if (list.open && !inText && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "a") {
      e.preventDefault();
      toggleAll();
    } else {
      list.onKeyDown(e);
    }
  };

  const tooMany = maxSelectedLabels !== undefined && values.length > maxSelectedLabels;
  const summary = tooMany ? `${values.length} items selected` : labels.join(", ");
  const chips = props.display === "chip" && values.length > 0 && !tooMany;

  return (
    <>
      <div
        ref={rootRef}
        onClick={list.toggle}
        className={cx("flex items-stretch", fieldClass(props.className))}
      >
        {chips && (
          <div className="flex min-w-0 flex-wrap items-center gap-1 py-1 pl-2">
            {values.map((v, i) => (
              <Chip key={i} label={labels[i]} onRemove={() => onChange?.({ value: without(v) })} />
            ))}
          </div>
        )}
        <button
          ref={list.triggerRef}
          type="button"
          role="combobox"
          aria-label={props["aria-label"] ?? placeholder}
          aria-haspopup="listbox"
          aria-expanded={list.open}
          aria-controls={list.open ? list.listId : undefined}
          aria-activedescendant={filter ? undefined : activeId}
          aria-busy={loading || undefined}
          onKeyDown={onKeyDown}
          // Firefox still clicks on Space key-up, which would toggle a second time.
          onKeyUp={(e) => e.key === " " && e.preventDefault()}
          className="min-w-0 flex-1 px-3 text-left outline-none"
        >
          {chips ? (
            <span className="sr-only">{summary}</span>
          ) : (
            <span className={cx("block truncate", !summary && "text-fg-subtle")}>
              {summary || placeholder || "\u00a0"}
            </span>
          )}
        </button>
        <FieldIcons
          open={list.open}
          loading={loading}
          onClear={props.showClear && values.length > 0 ? clear : undefined}
        />
      </div>
      <Popover
        open={list.open}
        onClose={list.close}
        anchorRef={rootRef}
        matchWidth
        className={props.panelClassName}
      >
        <div className="flex shrink-0 items-center gap-2 border-b border-line p-2">
          <button
            type="button"
            role="checkbox"
            aria-checked={allSelected}
            aria-label="Select all"
            onMouseDown={(e) => e.preventDefault()}
            onClick={toggleAll}
            className="flex h-10 shrink-0 items-center gap-3 rounded-lg px-2 text-sm hover:bg-hover"
          >
            <CheckMark checked={allSelected} />
            {!filter && "Select all"}
          </button>
          {filter && (
            <FilterBox
              value={query}
              onChange={search}
              onKeyDown={list.onKeyDown}
              listId={list.listId}
              activeId={activeId}
            />
          )}
        </div>
        <OptionList
          key={query}
          id={list.listId}
          options={visible}
          optionId={list.optionId}
          active={list.active}
          onActive={list.setActive}
          onPick={pick}
          isSelected={isSelected}
          isDisabled={isDisabled}
          label={label}
          template={props.itemTemplate}
          emptyMessage={query.trim() ? "No results found" : "No available options"}
          multiple
        />
      </Popover>
    </>
  );
}
