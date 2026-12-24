"use client";

import React from "react";

export interface TabProps<V = string> {
  value: V;
  label: React.ReactNode;
}

/** Read by <Tabs>; renders nothing on its own. */
export function Tab<V = string>(_props: TabProps<V>): null {
  return null;
}

export interface TabsProps<V> {
  value: V;
  onChange?: (event: React.SyntheticEvent, value: V) => void;
  variant?: "scrollable";
  children?: React.ReactNode;
}

export function Tabs<V>({ value, onChange, variant, children }: TabsProps<V>) {
  const tabs = React.Children.toArray(children).filter(React.isValidElement) as React.ReactElement<TabProps<V>>[];
  const hasSelected = tabs.some((t) => t.props.value === value);

  function onKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    const buttons = Array.from(e.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]'));
    const at = buttons.indexOf(e.target as HTMLButtonElement);
    const last = buttons.length - 1;
    const next = {
      ArrowRight: at === last ? 0 : at + 1,
      ArrowLeft: at <= 0 ? last : at - 1,
      Home: 0,
      End: last,
    }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    buttons[next]?.focus();
  }

  return (
    <div
      role="tablist"
      onKeyDown={onKeyDown}
      className={`flex max-w-full border-b border-line ${variant === "scrollable" ? "overflow-x-auto" : ""}`}
    >
      {tabs.map((t, i) => {
        const selected = t.props.value === value;
        return (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={selected}
            tabIndex={selected || (!hasSelected && i === 0) ? 0 : -1}
            onClick={(e) => onChange?.(e, t.props.value)}
            className={`min-h-12 shrink-0 whitespace-nowrap border-b-2 px-4 text-sm font-medium uppercase transition focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-main-color ${
              selected ? "border-main-color text-main-color" : "border-transparent text-fg-muted hover:bg-hover"
            }`}
          >
            {t.props.label}
          </button>
        );
      })}
    </div>
  );
}
