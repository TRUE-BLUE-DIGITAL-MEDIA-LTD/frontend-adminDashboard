"use client";

import React, { useId } from "react";

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

type FieldEvent = React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>;
type Size = "small" | "medium";

const boxClass = (error?: boolean, color?: "success" | "warning", disabled?: boolean) =>
  cx(
    disabled && "bg-panel-raised",
    "flex w-full min-w-0 items-center gap-1 rounded-lg border focus-within:ring-1",
    error
      ? "border-red-500 focus-within:ring-red-500"
      : color === "success"
        ? "border-green-500 focus-within:ring-green-500"
        : color === "warning"
          ? "border-amber-500 focus-within:ring-amber-500"
          : "border-line-strong focus-within:border-main-color focus-within:ring-main-color",
  );

const controlClass = (size?: Size) =>
  cx(
    "w-full min-w-0 flex-1 rounded-lg bg-transparent px-3 text-fg outline-none disabled:cursor-not-allowed disabled:text-fg-subtle",
    size === "small" ? "h-10 text-sm" : "h-12 text-base",
  );

export interface MenuItemProps {
  value: string | number;
  disabled?: boolean;
  /** Called when this option is chosen; `currentTarget.dataset.value` holds the value. */
  onClick?: (event: React.MouseEvent<HTMLElement>) => void;
  children?: React.ReactNode;
}

/**
 * An <option> is text only, so rich children are flattened. Sibling elements were
 * told apart by layout, so they get a " - " between them; plain text runs do not.
 */
function textOf(node: React.ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) {
    let text = "";
    let afterElement = false;
    for (const child of node) {
      const part = textOf(child);
      if (!part.trim()) {
        text += part;
        continue;
      }
      const isElement = React.isValidElement(child);
      text = afterElement && isElement ? `${text.trimEnd()} - ${part.trimStart()}` : text + part;
      afterElement = isElement;
    }
    return text;
  }
  if (React.isValidElement<{ children?: React.ReactNode }>(node)) return textOf(node.props.children);
  return "";
}

export function MenuItem({ value, disabled, children }: MenuItemProps) {
  return (
    <option value={value} disabled={disabled}>
      {textOf(children).trim()}
    </option>
  );
}

const itemsOf = (children: React.ReactNode) =>
  React.Children.toArray(children).filter(React.isValidElement) as React.ReactElement<MenuItemProps>[];

type NativeSelectProps = Omit<React.SelectHTMLAttributes<HTMLSelectElement>, "children" | "size" | "value"> & {
  value?: unknown;
  children?: React.ReactNode;
};

function NativeSelect({ value, children, onChange, ...rest }: NativeSelectProps) {
  const items = itemsOf(children);
  const current = value === undefined || value === null ? "" : String(value);
  const known = items.some((i) => String(i.props.value) === current);
  return (
    <select
      {...rest}
      value={value === undefined ? undefined : current}
      onChange={(e) => {
        onChange?.(e);
        const chosen = e.target.value;
        const item = items.find((i) => String(i.props.value) === chosen);
        item?.props.onClick?.({
          target: e.target,
          currentTarget: { dataset: { value: chosen } },
        } as unknown as React.MouseEvent<HTMLElement>);
      }}
    >
      {/* Without this a value with no option would show the first option as if chosen. */}
      {value !== undefined && !known && <option value={current} disabled hidden />}
      {items.map((i) => (
        <MenuItem key={i.key} {...i.props} />
      ))}
    </select>
  );
}

export interface SelectProps<V> {
  value: V;
  onChange?: (event: { target: { value: V; name: string } }) => void;
  size?: Size;
  className?: string;
  /** Accepted so existing call sites type-check; the native list needs no menu styling. */
  MenuProps?: object;
  children?: React.ReactNode;
}

export function Select<V extends string | number>({ value, onChange, size, className, children }: SelectProps<V>) {
  return (
    <div className={cx("inline-flex min-w-0", className)}>
      <div className={boxClass()}>
        <NativeSelect
          value={value}
          className={controlClass(size)}
          onChange={(e) => onChange?.(e as unknown as { target: { value: V; name: string } })}
        >
          {children}
        </NativeSelect>
      </div>
    </div>
  );
}

export interface TextFieldProps {
  id?: string;
  name?: string;
  label?: React.ReactNode;
  type?: React.HTMLInputTypeAttribute;
  value?: unknown;
  defaultValue?: string | number;
  placeholder?: string;
  autoComplete?: string;
  autoFocus?: boolean;
  required?: boolean;
  disabled?: boolean;
  fullWidth?: boolean;
  multiline?: boolean;
  rows?: number;
  select?: boolean;
  error?: boolean;
  helperText?: React.ReactNode;
  color?: "success" | "warning";
  size?: Size;
  margin?: "normal";
  variant?: "outlined";
  className?: string;
  onChange?: React.ChangeEventHandler<HTMLInputElement | HTMLTextAreaElement>;
  inputProps?: React.InputHTMLAttributes<HTMLInputElement> & { ref?: React.Ref<HTMLInputElement> };
  InputProps?: {
    ref?: React.Ref<HTMLDivElement>;
    className?: string;
    startAdornment?: React.ReactNode;
    endAdornment?: React.ReactNode;
  };
  /** Accepted so existing call sites type-check; the native list needs no menu styling. */
  SelectProps?: object;
  children?: React.ReactNode;
}

export function TextField({
  id,
  label,
  value,
  required,
  fullWidth,
  multiline,
  rows,
  select,
  error,
  helperText,
  color,
  size,
  margin,
  variant: _variant,
  className,
  onChange,
  inputProps,
  InputProps,
  SelectProps: _selectProps,
  children,
  type,
  ...rest
}: TextFieldProps) {
  const autoId = useId();
  const fieldId = id ?? inputProps?.id ?? autoId;
  const helpId = helperText ? `${fieldId}-help` : undefined;
  const shared = {
    ...inputProps,
    ...rest,
    id: fieldId,
    required,
    "aria-invalid": error || undefined,
    "aria-describedby": helpId,
    className: cx(controlClass(size), inputProps?.className),
  };
  // `value` is only passed through when given, so uncontrolled fields stay uncontrolled.
  const controlled = value === undefined ? {} : { value: value as string };
  const change = (e: FieldEvent) => {
    inputProps?.onChange?.(e as React.ChangeEvent<HTMLInputElement>);
    onChange?.(e);
  };

  let control: React.ReactNode;
  if (select) {
    control = (
      <NativeSelect {...(shared as unknown as NativeSelectProps)} value={value} onChange={change as never}>
        {children}
      </NativeSelect>
    );
  } else if (multiline) {
    control = (
      <textarea
        {...(shared as unknown as React.TextareaHTMLAttributes<HTMLTextAreaElement>)}
        {...controlled}
        rows={rows ?? 3}
        onChange={change}
        className={cx(shared.className, "!h-auto py-2")}
      />
    );
  } else {
    control = <input {...shared} {...controlled} type={type} onChange={change} />;
  }

  return (
    <div
      className={cx(
        "inline-flex min-w-0 flex-col text-left",
        fullWidth && "w-full",
        margin === "normal" && "mb-2 mt-4",
        className,
      )}
    >
      {label && (
        <label htmlFor={fieldId} className={cx("mb-1 text-sm", error ? "text-red-500" : "text-fg-muted")}>
          {label}
          {required && <span aria-hidden="true"> *</span>}
        </label>
      )}
      <div ref={InputProps?.ref} className={cx(boxClass(error, color, rest.disabled), InputProps?.className)}>
        {InputProps?.startAdornment}
        {control}
        {InputProps?.endAdornment}
      </div>
      {helperText && (
        <p id={helpId} className={cx("mt-1 px-1 text-xs", error ? "text-red-500" : "text-fg-muted")}>
          {helperText}
        </p>
      )}
    </div>
  );
}

export function InputLabel({ className, children }: { className?: string; children?: React.ReactNode }) {
  return <label className={cx("block text-sm", className ?? "text-fg-muted")}>{children}</label>;
}

export type OutlinedInputProps = Omit<React.InputHTMLAttributes<HTMLInputElement>, "size" | "className"> & {
  fullWidth?: boolean;
  endAdornment?: React.ReactNode;
};

export function OutlinedInput({ fullWidth, endAdornment, ...rest }: OutlinedInputProps) {
  return (
    <div className={cx(boxClass(), fullWidth ? "w-full" : "!w-auto")}>
      <input {...rest} className={controlClass()} />
      {endAdornment}
    </div>
  );
}
