import Link from "next/link";
import type { AllowanceOverride, LeaveSummaryRow } from "../../../models";
import { buildSummaryRow } from "./leave.logic";

type Props = {
  rows: LeaveSummaryRow[];
  /** allowanceOverrides per staff id, to star an allowance that is overridden for `year`. */
  overrides: Record<string, AllowanceOverride[]>;
  year: number;
  isLoading: boolean;
  onSelect: (row: LeaveSummaryRow) => void;
};

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const num = "px-3 py-3 text-right tabular-nums";

export default function LeaveSummaryTable({ rows, overrides, year, isLoading, onSelect }: Props) {
  if (isLoading) {
    return (
      <div className="animate-pulse space-y-3 p-5" aria-busy="true">
        {[...Array(5)].map((_, i) => (
          <div key={i} className="h-10 rounded bg-panel-raised" />
        ))}
      </div>
    );
  }
  if (rows.length === 0) {
    return <p className="px-5 py-10 text-center text-sm text-fg-subtle">No staff to show.</p>;
  }
  return (
    <div className="w-full overflow-x-auto">
      <table className="w-full min-w-[960px] text-left text-sm">
        <thead className="border-b border-line text-[11px] font-semibold uppercase tracking-wider text-fg-subtle">
          <tr>
            <th className="px-5 py-3">Name</th>
            <th className="px-3 py-3 text-right">Allowance</th>
            <th className="px-3 py-3 text-right">Used</th>
            <th className="px-3 py-3 text-right">Remaining</th>
            {MONTHS.map((m) => (
              <th key={m} className="px-2 py-3 text-right">
                {m}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const vm = buildSummaryRow(row, overrides[row.staffId], year);
            return (
              <tr
                key={row.staffId}
                data-staff={row.staffId}
                onClick={() => onSelect(row)}
                className="cursor-pointer border-b border-line transition hover:bg-hover"
              >
                <td className="px-5 py-3 font-medium text-fg">
                  <button
                    type="button"
                    className="rounded text-left font-medium text-fg hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-main-color"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelect(row);
                    }}
                  >
                    {vm.name}
                  </button>
                </td>
                <td data-col="allowance" className={`${num} text-fg-muted`}>
                  {vm.allowance === null ? (
                    <Link
                      href="/rota/staff"
                      onClick={(e) => e.stopPropagation()}
                      className="font-semibold text-main-color hover:underline"
                    >
                      Set
                    </Link>
                  ) : (
                    <>
                      {vm.allowance}
                      {vm.hasOverride && (
                        <span title={`Allowance overridden for ${year}`} className="ml-0.5 text-main-color">
                          *
                        </span>
                      )}
                    </>
                  )}
                </td>
                <td data-col="used" className={`${num} text-fg-muted`}>
                  {vm.used}
                </td>
                <td data-col="remaining" className={`${num} font-semibold ${vm.remainingClass}`}>
                  {vm.remaining}
                </td>
                {vm.months.map((m, i) => (
                  <td
                    key={MONTHS[i]}
                    data-col="month"
                    className={`px-2 py-3 text-right tabular-nums ${m === "–" ? "text-fg-subtle" : "text-fg"}`}
                  >
                    {m}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
