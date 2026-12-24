"use client";

import React from "react";

export type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "contained" | "outlined" | "text";
  color?: "primary" | "success" | "warning";
  size?: "small" | "medium";
  startIcon?: React.ReactNode;
  /** Text shorthand. A `label` button with no variant takes its colours from `className`. */
  label?: string;
};

const colors = {
  primary: {
    contained: "bg-main-color text-white hover:brightness-90",
    outlined: "border border-main-color text-main-color hover:bg-hover",
    text: "text-main-color hover:bg-hover",
  },
  success: {
    contained: "bg-green-700 text-white hover:bg-green-800",
    outlined: "border border-green-600 text-green-600 hover:bg-hover",
    text: "text-green-600 hover:bg-hover",
  },
  warning: {
    contained: "bg-amber-700 text-white hover:bg-amber-800",
    outlined: "border border-amber-600 text-amber-600 hover:bg-hover",
    text: "text-amber-600 hover:bg-hover",
  },
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant, color = "primary", size = "medium", startIcon, label, className, children, type = "button", ...rest },
  ref,
) {
  const tone = label !== undefined && !variant ? "border" : colors[color][variant ?? "text"];
  return (
    <button
      {...rest}
      ref={ref}
      type={type}
      className={[
        "inline-flex min-h-10 min-w-10 items-center justify-center gap-2 rounded-lg font-medium transition",
        "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-main-color",
        "disabled:pointer-events-none disabled:opacity-50",
        size === "small" ? "px-3 text-xs" : "px-4 text-sm",
        tone,
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {startIcon}
      {label}
      {children}
    </button>
  );
});
