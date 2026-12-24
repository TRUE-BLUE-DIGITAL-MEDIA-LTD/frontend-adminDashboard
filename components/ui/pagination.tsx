"use client";

import React, { useState } from "react";
import { MdChevronLeft, MdChevronRight, MdFirstPage, MdLastPage } from "react-icons/md";

export interface PaginationProps {
  count?: number;
  /** Omit to let the component keep the page itself. */
  page?: number;
  onChange?: (event: React.ChangeEvent<unknown>, page: number) => void;
  showFirstButton?: boolean;
  showLastButton?: boolean;
  color?: "primary";
  className?: string;
}

const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);

/** At most seven slots: first, last, the current page with its neighbours, and gaps. */
export function pageItems(page: number, count: number): (number | "start-gap" | "end-gap")[] {
  if (count <= 7) return range(1, count);
  if (page <= 4) return [...range(1, 5), "end-gap", count];
  if (page >= count - 3) return [1, "start-gap", ...range(count - 4, count)];
  return [1, "start-gap", page - 1, page, page + 1, "end-gap", count];
}

const base =
  "inline-flex h-10 min-w-10 items-center justify-center rounded-full px-2 text-sm transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-main-color disabled:pointer-events-none disabled:opacity-40";

export function Pagination({
  count = 1,
  page,
  onChange,
  showFirstButton,
  showLastButton,
  className,
}: PaginationProps) {
  const [own, setOwn] = useState(1);
  const current = page ?? own;

  const nav = (label: string, target: number, disabled: boolean, icon: React.ReactNode) => (
    <li>
      <button
        type="button"
        aria-label={label}
        disabled={disabled}
        className={`${base} text-fg hover:bg-hover`}
        onClick={(e) => go(e, target)}
      >
        {icon}
      </button>
    </li>
  );

  function go(e: React.MouseEvent, next: number) {
    setOwn(next);
    onChange?.(e as unknown as React.ChangeEvent<unknown>, next);
  }

  return (
    <nav aria-label="pagination navigation" className={className}>
      <ul className="flex flex-wrap items-center justify-center gap-1">
        {showFirstButton && nav("Go to first page", 1, current <= 1, <MdFirstPage size={20} />)}
        {nav("Go to previous page", current - 1, current <= 1, <MdChevronLeft size={20} />)}
        {pageItems(current, count).map((item) =>
          typeof item === "number" ? (
            <li key={item}>
              <button
                type="button"
                aria-label={item === current ? `page ${item}` : `Go to page ${item}`}
                aria-current={item === current ? "page" : undefined}
                className={`${base} ${item === current ? "bg-main-color text-white" : "text-fg hover:bg-hover"}`}
                onClick={(e) => go(e, item)}
              >
                {item}
              </button>
            </li>
          ) : (
            <li key={item} aria-hidden="true" className="px-1 text-fg-muted">
              …
            </li>
          ),
        )}
        {nav("Go to next page", current + 1, current >= count, <MdChevronRight size={20} />)}
        {showLastButton && nav("Go to last page", count, current >= count, <MdLastPage size={20} />)}
      </ul>
    </nav>
  );
}
