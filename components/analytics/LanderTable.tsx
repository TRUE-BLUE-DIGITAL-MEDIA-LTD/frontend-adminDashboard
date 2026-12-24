import { LanderAnalyticsRow } from "../../models";
import { Checkbox } from "../ui/misc";
import {
  formatDurationMs,
  formatPct,
  formatReturningPct,
  SortKey,
} from "./format";

/** The "Landers" view: one sortable row per landing page, with compare checkboxes. */
export default function LanderTable({
  rows: pageRows,
  isLoading,
  sortKey,
  sortDir,
  onSort,
  selected,
  onSelect,
  compareIds,
  onToggleCompare,
}: {
  rows: LanderAnalyticsRow[];
  isLoading: boolean;
  sortKey: SortKey;
  sortDir: "asc" | "desc";
  onSort: (key: SortKey) => void;
  selected: string | null;
  onSelect: (update: (current: string | null) => string | null) => void;
  compareIds: string[];
  onToggleCompare: (id: string) => void;
}) {
  const sortCaret = (key: SortKey) =>
    sortKey === key ? (
      <span className="ml-1 text-main-color">
        {sortDir === "desc" ? "▼" : "▲"}
      </span>
    ) : null;

  const thSort = (key: SortKey, label: string, extraClass = "") => (
    <th
      key={key}
      onClick={() => onSort(key)}
      className={`cursor-pointer select-none px-3 py-3 font-semibold ${extraClass}`}
    >
      {label}
      {sortCaret(key)}
    </th>
  );

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[720px] table-fixed text-left text-sm">
        <thead className="sticky top-0 z-20 border-b border-line bg-panel/95 backdrop-blur">
          <tr className="text-[11px] font-semibold uppercase tracking-wider text-fg-subtle">
            <th className="w-12 px-3 py-3 sm:px-4" />
            <th className="px-3 py-3 font-semibold">Lander</th>
            <th className="px-3 py-3 font-semibold">Domain</th>
            {thSort("views", "Views", "text-right")}
            {thSort("clicks", "Clicks", "text-right")}
            {thSort("ctr", "CR", "text-right")}
            {thSort("bounceRate", "Bounce", "text-right")}
            <th className="hidden px-3 py-3 text-right font-semibold lg:table-cell">
              Returning
            </th>
            {thSort(
              "avgTimeOnPageMs",
              "Avg time",
              "hidden text-right lg:table-cell",
            )}
            {thSort(
              "avgMaxScrollPct",
              "Avg scroll",
              "hidden text-right lg:table-cell",
            )}
          </tr>
        </thead>
        <tbody>
          {isLoading &&
            Array.from({ length: 8 }).map((_, i) => (
              <tr
                key={i}
                className="animate-pulse border-b border-line"
              >
                <td className="px-3 py-4 sm:px-4">
                  <div className="h-4 w-4 rounded bg-panel-raised" />
                </td>
                <td className="px-3 py-4">
                  <div className="h-3 w-36 rounded bg-panel-raised" />
                </td>
                <td className="px-3 py-4">
                  <div className="h-5 w-24 rounded-full bg-panel-raised" />
                </td>
                <td className="px-3 py-4">
                  <div className="ml-auto h-3 w-10 rounded bg-panel-raised" />
                </td>
                <td className="px-3 py-4">
                  <div className="ml-auto h-3 w-10 rounded bg-panel-raised" />
                </td>
                <td className="px-3 py-4">
                  <div className="ml-auto h-3 w-10 rounded bg-panel-raised" />
                </td>
                <td className="px-3 py-4">
                  <div className="ml-auto h-3 w-10 rounded bg-panel-raised" />
                </td>
                <td className="hidden px-3 py-4 lg:table-cell">
                  <div className="ml-auto h-3 w-10 rounded bg-panel-raised" />
                </td>
                <td className="hidden px-3 py-4 lg:table-cell">
                  <div className="ml-auto h-3 w-12 rounded bg-panel-raised" />
                </td>
                <td className="hidden px-3 py-4 lg:table-cell">
                  <div className="ml-auto h-3 w-10 rounded bg-panel-raised" />
                </td>
              </tr>
            ))}

          {!isLoading && pageRows.length === 0 && (
            <tr>
              <td
                colSpan={10}
                className="px-5 py-16 text-center text-sm text-fg-subtle"
              >
                No visits recorded in this period.
              </td>
            </tr>
          )}

          {!isLoading &&
            pageRows.map((row) => (
              <tr
                key={row.landingPageId}
                className={`cursor-pointer border-b border-line transition hover:bg-hover ${
                  selected === row.landingPageId
                    ? "bg-main-color/10"
                    : ""
                }`}
                onClick={() =>
                  onSelect((s) =>
                    s === row.landingPageId
                      ? null
                      : row.landingPageId,
                  )
                }
              >
                <td
                  className="px-3 py-2 sm:px-4"
                  onClick={(e) => e.stopPropagation()}
                >
                  <Checkbox
                    size="small"
                    checked={compareIds.includes(row.landingPageId)}
                    onChange={() =>
                      onToggleCompare(row.landingPageId)
                    }
                    inputProps={{
                      "aria-label": `Compare ${
                        row.landingPageName ?? row.landingPageId
                      }`,
                    }}
                  />
                </td>
                <td className="px-3 py-3.5">
                  {row.landingPageName ? (
                    <p className="truncate font-medium text-fg">
                      {row.landingPageName}
                    </p>
                  ) : (
                    <p
                      className="truncate text-fg-subtle"
                      title={row.landingPageId}
                    >
                      {row.landingPageId}
                    </p>
                  )}
                </td>
                <td className="px-3 py-3.5">
                  <span className="inline-flex max-w-[10rem] truncate rounded-full border border-line bg-panel-raised px-2.5 py-0.5 text-[11px] font-medium text-fg-muted">
                    {row.domainName ?? "—"}
                  </span>
                </td>
                <td className="px-3 py-3.5 text-right tabular-nums text-fg-muted">
                  {row.views}
                </td>
                <td className="px-3 py-3.5 text-right tabular-nums text-fg-muted">
                  {row.clicks}
                </td>
                <td className="px-3 py-3.5 text-right tabular-nums text-fg-muted">
                  {formatPct(row.ctr)}
                </td>
                <td className="px-3 py-3.5 text-right tabular-nums text-fg-muted">
                  {formatPct(row.bounceRate)}
                </td>
                <td className="hidden px-3 py-3.5 text-right tabular-nums text-fg-muted lg:table-cell">
                  {formatReturningPct(
                    row.returningViews,
                    row.identifiedViews,
                  )}
                </td>
                <td className="hidden px-3 py-3.5 text-right tabular-nums text-fg-muted lg:table-cell">
                  {formatDurationMs(row.avgTimeOnPageMs)}
                </td>
                <td className="hidden px-3 py-3.5 text-right tabular-nums text-fg-muted lg:table-cell">
                  {row.avgMaxScrollPct === null
                    ? "—"
                    : `${row.avgMaxScrollPct}%`}
                </td>
              </tr>
            ))}
        </tbody>
      </table>
    </div>
  );
}
