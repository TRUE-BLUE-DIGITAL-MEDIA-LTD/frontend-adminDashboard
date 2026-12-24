"use client";

import React, { useEffect, useRef } from "react";

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

export function Avatar({ className, children }: { className?: string; children?: React.ReactNode }) {
  return (
    <div
      className={cx(
        "flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full",
        className ?? "bg-main-color text-white",
      )}
    >
      {children}
    </div>
  );
}

export interface TypographyProps {
  component?: "h1" | "h2" | "p";
  variant?: "h5";
  className?: string;
  children?: React.ReactNode;
}

export function Typography({ component: Tag = "p", variant, className, children }: TypographyProps) {
  return <Tag className={cx(variant === "h5" && "text-2xl", "text-fg", className)}>{children}</Tag>;
}

export interface CheckboxProps {
  checked?: boolean;
  indeterminate?: boolean;
  disabled?: boolean;
  onChange?: (event: React.ChangeEvent<HTMLInputElement>, checked: boolean) => void;
  inputProps?: React.InputHTMLAttributes<HTMLInputElement>;
  size?: "small";
  className?: string;
}

export function Checkbox({ checked, indeterminate, disabled, onChange, inputProps, size, className }: CheckboxProps) {
  const ref = useRef<HTMLInputElement>(null);
  // No HTML attribute exists for this state; clicking clears it, so set it after every render.
  useEffect(() => {
    if (ref.current) ref.current.indeterminate = !!indeterminate;
  });
  return (
    <label className={cx("inline-flex h-10 w-10 cursor-pointer items-center justify-center", className)}>
      <input
        {...inputProps}
        ref={ref}
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange?.(e, e.target.checked)}
        className={cx("accent-main-color disabled:cursor-not-allowed", size === "small" ? "h-4 w-4" : "h-5 w-5")}
      />
    </label>
  );
}

export function CircularProgress({ size = 40, className }: { size?: number; className?: string }) {
  return (
    <span
      role="progressbar"
      className={cx(
        "inline-block shrink-0 animate-spin rounded-full border-2 border-current border-r-transparent",
        className ?? "text-main-color",
      )}
      style={{ width: size, height: size }}
    />
  );
}

export const IconButton = React.forwardRef<
  HTMLButtonElement,
  React.ButtonHTMLAttributes<HTMLButtonElement> & { edge?: "end" }
>(function IconButton({ edge, className, type = "button", ...rest }, ref) {
  return (
    <button
      {...rest}
      ref={ref}
      type={type}
      className={cx(
        "inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-fg-muted hover:bg-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-main-color",
        edge === "end" && "mr-1",
        className,
      )}
    />
  );
});

export function InputAdornment({ position, children }: { position: "start" | "end"; children?: React.ReactNode }) {
  return <span className={cx("flex shrink-0 items-center text-fg-muted", position === "start" ? "pl-2" : "pr-1")}>{children}</span>;
}
