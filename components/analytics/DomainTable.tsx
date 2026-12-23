import { useMemo } from "react";
import { LanderAnalyticsRow } from "../../models";
import CompareTable from "./CompareTable";

/** The "By domain" view: totals per domain, and the landers of the picked one. */
export default function DomainTable({
  rows: allRows,
  isLoading,
  selectedDomainId,
  onSelectDomain,
}: {
  rows: LanderAnalyticsRow[];
  isLoading: boolean;
  selectedDomainId: string | null;
  onSelectDomain: (update: (current: string | null) => string | null) => void;
}) {
  const domainGroups = useMemo(() => {
    const groups = new Map<
      string,
      { domainId: string; domainName: string; rows: LanderAnalyticsRow[] }
    >();
    for (const row of allRows) {
      if (!row.domainId) continue;
      const g = groups.get(row.domainId) ?? {
        domainId: row.domainId,
        domainName: row.domainName ?? row.domainId,
        rows: [],
      };
      g.rows.push(row);
      groups.set(row.domainId, g);
    }
    return [...groups.values()].sort(
      (a, b) =>
        b.rows.reduce((s, r) => s + r.views, 0) -
        a.rows.reduce((s, r) => s + r.views, 0),
    );
  }, [allRows]);
  const selectedDomain =
    domainGroups.find((g) => g.domainId === selectedDomainId) ?? null;

  return (
    <>
      <div className="overflow-x-auto">
        <table className="w-full table-fixed text-left text-sm">
          <thead className="sticky top-0 z-20 border-b border-line bg-panel/95 backdrop-blur">
            <tr className="text-[11px] font-semibold uppercase tracking-wider text-fg-subtle">
              <th className="w-1/2 px-4 py-3 font-semibold sm:w-auto sm:px-5">
                Domain
              </th>
              <th className="px-3 py-3 text-right font-semibold">
                Landers
              </th>
              <th className="px-4 py-3 text-right font-semibold sm:px-5">
                Views
              </th>
            </tr>
          </thead>
          <tbody>
            {isLoading &&
              Array.from({ length: 6 }).map((_, i) => (
                <tr
                  key={i}
                  className="animate-pulse border-b border-line"
                >
                  <td className="px-4 py-4 sm:px-5">
                    <div className="h-3 w-40 rounded bg-panel-raised" />
                  </td>
                  <td className="px-3 py-4">
                    <div className="ml-auto h-3 w-8 rounded bg-panel-raised" />
                  </td>
                  <td className="px-4 py-4 sm:px-5">
                    <div className="ml-auto h-3 w-12 rounded bg-panel-raised" />
                  </td>
                </tr>
              ))}

            {!isLoading && domainGroups.length === 0 && (
              <tr>
                <td
                  colSpan={3}
                  className="px-5 py-16 text-center text-sm text-fg-subtle"
                >
                  No visits recorded in this period.
                </td>
              </tr>
            )}

            {!isLoading &&
              domainGroups.map((g) => (
                <tr
                  key={g.domainId}
                  className={`cursor-pointer border-b border-line transition hover:bg-hover ${
                    selectedDomainId === g.domainId
                      ? "bg-main-color/10"
                      : ""
                  }`}
                  onClick={() =>
                    onSelectDomain((s) =>
                      s === g.domainId ? null : g.domainId,
                    )
                  }
                >
                  <td className="px-4 py-3.5 sm:px-5">
                    <p
                      className="truncate font-medium text-fg"
                      title={g.domainName}
                    >
                      {g.domainName}
                    </p>
                  </td>
                  <td className="px-3 py-3.5 text-right tabular-nums text-fg-muted">
                    {g.rows.length}
                  </td>
                  <td className="px-4 py-3.5 text-right tabular-nums text-fg-muted sm:px-5">
                    {g.rows.reduce((s, r) => s + r.views, 0)}
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
      {selectedDomain && (
        <div className="border-t border-line px-4 py-4 sm:px-5">
          <CompareTable
            rows={selectedDomain.rows}
            crossDomain={false}
          />
        </div>
      )}
    </>
  );
}
