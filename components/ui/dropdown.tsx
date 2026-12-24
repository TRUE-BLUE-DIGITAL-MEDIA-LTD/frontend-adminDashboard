"use client";

import React, { useMemo, useRef, useState } from "react";
import { dropdownValue, filterOptions, optionText, sameValue } from "./listbox.logic";
import { cx, FieldIcons, fieldClass, FilterBox, OptionList, useListbox } from "./listbox";
import { Popover } from "./popover";

export interface DropdownChangeEvent {
  /** The option's value, or `undefined` after a clear. */
  value: any;
}

type PartClass = { className?: string };

export interface DropdownProps {
  value?: any;
  /** Strings, `{ label, value }` pairs or any objects (then set `optionLabel`). */
  options?: readonly any[] | null;
  onChange?: (event: DropdownChangeEvent) => void;
  optionLabel?: string;
  optionValue?: string;
  /** Field that identifies an object value; without it objects are compared deeply. */
  dataKey?: string;
  placeholder?: string;
  filter?: boolean;
  /** Comma-separated fields to search, `optionLabel` by default. */
  filterBy?: string;
  /** Only "contains" exists. */
  filterMatchMode?: "contains";
  showClear?: boolean;
  disabled?: boolean;
  loading?: boolean;
  hidden?: boolean;
  itemTemplate?: (option: any) => React.ReactNode;
  /** Called with null when nothing is selected. */
  valueTemplate?: (option: any, props: DropdownProps) => React.ReactNode;
  panelFooterTemplate?: () => React.ReactNode;
  emptyMessage?: string;
  className?: string;
  panelClassName?: string;
  /** Extra classes per part. */
  pt?: { root?: PartClass; input?: PartClass; trigger?: PartClass; panel?: PartClass; item?: PartClass };
  "aria-label"?: string;
}

const NONE: readonly any[] = [];
const isDisabled = (option: any) => !!option?.disabled;

export function Dropdown(props: DropdownProps) {
  const { value, onChange, optionLabel, optionValue, placeholder, filter, disabled, loading, hidden, pt } = props;
  const options = props.options ?? NONE;
  const dataKey = optionValue ? undefined : props.dataKey;
  const rootRef = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState("");

  const label = (option: any) => optionText(option, optionLabel);
  const isSelected = (option: any) => sameValue(value, dropdownValue(option, optionValue), dataKey);
  const selected = useMemo(
    () => options.find((o) => sameValue(value, dropdownValue(o, optionValue), dataKey)) ?? null,
    [options, value, optionValue, dataKey],
  );
  const filterBy = props.filterBy ?? optionLabel ?? "label";
  const visible = useMemo(() => filterOptions(options, query, filterBy), [options, query, filterBy]);

  const list = useListbox<HTMLButtonElement>({
    count: visible.length,
    label: (i) => label(visible[i]),
    isDisabled: (i) => isDisabled(visible[i]),
    startIndex: () => visible.findIndex(isSelected),
    blocked: disabled || loading,
    onClosed: () => setQuery(""),
  });
  const activeId = list.open && list.active >= 0 ? list.optionId(list.active) : undefined;

  const search = (text: string) => {
    setQuery(text);
    const next = filterOptions(options, text, filterBy);
    list.setActive(text.trim() ? next.findIndex((o) => !isDisabled(o)) : next.findIndex(isSelected));
  };
  const pick = (option: any) => {
    list.hide();
    if (option !== selected) onChange?.({ value: dropdownValue(option, optionValue) });
  };
  const clear = () => {
    list.hide();
    onChange?.({ value: undefined });
  };

  const text = selected === null ? "" : label(selected);
  const content = props.valueTemplate ? (
    props.valueTemplate(selected, props)
  ) : text ? (
    <span className="block truncate">{text}</span>
  ) : (
    <span className="block truncate text-fg-subtle">{placeholder || "\u00a0"}</span>
  );

  return (
    <>
      <div
        ref={rootRef}
        onClick={list.toggle}
        className={cx(
          hidden ? "hidden" : "flex items-stretch",
          disabled && "pointer-events-none opacity-60",
          fieldClass(props.className, pt?.root?.className),
        )}
      >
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
          disabled={disabled}
          onKeyDown={list.onKeyDown}
          // Firefox still clicks on Space key-up, which would toggle a second time.
          onKeyUp={(e) => e.key === " " && e.preventDefault()}
          className={cx("min-w-0 flex-1 text-left outline-none", pt?.input?.className ?? "px-3")}
        >
          {content}
        </button>
        <FieldIcons
          open={list.open}
          loading={loading}
          onClear={
            props.showClear && !disabled && value !== null && value !== undefined && options.length > 0
              ? clear
              : undefined
          }
          className={pt?.trigger?.className}
        />
      </div>
      <Popover
        open={list.open && !hidden}
        onClose={list.close}
        anchorRef={rootRef}
        matchWidth
        className={cx(props.panelClassName, pt?.panel?.className)}
      >
        {filter && (
          <div className="flex shrink-0 border-b border-line p-2">
            <FilterBox
              value={query}
              onChange={search}
              onKeyDown={list.onKeyDown}
              listId={list.listId}
              activeId={activeId}
            />
          </div>
        )}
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
          emptyMessage={query.trim() ? "No results found" : props.emptyMessage ?? "No available options"}
          itemClassName={pt?.item?.className}
        />
        {props.panelFooterTemplate && (
          <div className="shrink-0 border-t border-line text-sm">{props.panelFooterTemplate()}</div>
        )}
      </Popover>
    </>
  );
}
