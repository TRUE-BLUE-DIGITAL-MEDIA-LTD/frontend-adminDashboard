"use client";

import React, { useState } from "react";
import { Pagination } from "./pagination";

export interface ColumnProps {
  field?: string;
  header?: React.ReactNode;
  // Row type is the caller's choice, as each column annotates its own.
  body?: (rowData: any) => React.ReactNode;
  /** Only columns with a `field` can be sorted. */
  sortable?: boolean;
}

/** Read by <DataTable>; renders nothing on its own. */
export function Column(_props: ColumnProps): null {
  return null;
}

export interface DataTableProps<T> {
  value?: T[];
  paginator?: boolean;
  rows?: number;
  className?: string;
  children?: React.ReactNode;
}

const cell = (row: unknown, field?: string) =>
  field ? (row as Record<string, unknown>)[field] : undefined;

/** Empty values first; numbers (and numeric strings) by size, other text by locale. */
function compare(a: unknown, b: unknown): number {
  const emptyA = a === undefined || a === null || a === "";
  const emptyB = b === undefined || b === null || b === "";
  if (emptyA || emptyB) return Number(emptyB) - Number(emptyA);
  return String(a).localeCompare(String(b), undefined, { numeric: true });
}

export function DataTable<T>({ value, paginator, rows = 10, className, children }: DataTableProps<T>) {
  const [sort, setSort] = useState<{ field: string; order: 1 | -1 } | null>(null);
  const [page, setPage] = useState(1);

  const columns = (React.Children.toArray(children).filter(React.isValidElement) as React.ReactElement<ColumnProps>[])
    .map((c) => c.props);
  const data = value ?? [];
  const sorted = sort
    ? [...data].sort((a, b) => sort.order * compare(cell(a, sort.field), cell(b, sort.field)))
    : data;
  const pages = paginator ? Math.max(1, Math.ceil(sorted.length / rows)) : 1;
  const current = Math.min(page, pages);
  const visible = paginator ? sorted.slice((current - 1) * rows, current * rows) : sorted;

  function toggle(field: string) {
    setSort((s) => ({ field, order: s?.field === field && s.order === 1 ? -1 : 1 }));
    setPage(1);
  }

  return (
    <div className={`min-w-0 ${className ?? ""}`}>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-line">
            <tr>
              {columns.map((c, i) => {
                const active = c.field !== undefined && sort?.field === c.field;
                return (
                  <th
                    key={i}
                    scope="col"
                    aria-sort={active ? (sort!.order === 1 ? "ascending" : "descending") : undefined}
                    className="whitespace-nowrap px-3 text-xs font-medium text-fg-muted"
                  >
                    {c.sortable && c.field ? (
                      <button type="button" className="flex min-h-10 items-center gap-1" onClick={() => toggle(c.field!)}>
                        {c.header}
                        <span aria-hidden="true">{active ? (sort!.order === 1 ? "↑" : "↓") : "↕"}</span>
                      </button>
                    ) : (
                      <span className="flex min-h-10 items-center">{c.header}</span>
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {visible.map((row, r) => (
              <tr key={r} className="hover:bg-hover">
                {columns.map((c, i) => (
                  <td key={i} className="px-3 py-3 text-fg">
                    {c.body ? c.body(row) : (cell(row, c.field) as React.ReactNode)}
                  </td>
                ))}
              </tr>
            ))}
            {visible.length === 0 && (
              <tr>
                <td colSpan={columns.length} className="px-3 py-6 text-center text-fg-muted">
                  No records found
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {paginator && (
        <Pagination
          className="mt-3"
          count={pages}
          page={current}
          onChange={(_, p) => setPage(p)}
          showFirstButton
          showLastButton
        />
      )}
    </div>
  );
}
