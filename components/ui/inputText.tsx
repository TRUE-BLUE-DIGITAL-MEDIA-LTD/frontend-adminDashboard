"use client";

import React from "react";

const base =
  "min-h-10 rounded-lg border border-line px-3 py-2 text-fg focus:border-main-color focus:outline-none focus:ring-1 focus:ring-main-color";

export const InputText = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  function InputText({ className, type = "text", ...rest }, ref) {
    return <input {...rest} ref={ref} type={type} className={`${base} ${className ?? ""}`} />;
  },
);

export const InputTextarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(
  function InputTextarea({ className, ...rest }, ref) {
    return <textarea {...rest} ref={ref} className={`${base} ${className ?? ""}`} />;
  },
);
