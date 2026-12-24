"use client";

import { MenuItem, Select } from "../../components/ui/textField";
import { Pagination } from "../../components/ui/pagination";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { Input, SearchField } from "react-aria-components";
import { FiSearch, FiX } from "react-icons/fi";
import CompareTable from "../../components/analytics/CompareTable";
import DomainTable from "../../components/analytics/DomainTable";
import {
  RangePreset,
  rangeForCustom,
  rangeForPreset,
} from "../../components/analytics/date-range";
import { SortKey, sortRows } from "../../components/analytics/format";
import LanderDetailPanel from "../../components/analytics/LanderDetailPanel";
import LanderTable from "../../components/analytics/LanderTable";
import withAuth from "../../components/auth/withAuth";
import DashboardLayout from "../../layouts/dashboardLayout";
import { ModalOverlay } from "../../components/ui/modalOverlay";
import { User } from "../../models";
import { ListLanderAnalyticsService } from "../../services/admin/analytics";

const PRESET_OPTIONS: { label: string; value: RangePreset | "custom" }[] = [
  { label: "Today", value: "today" },
  { label: "Yesterday", value: "yesterday" },
  { label: "Last 7 days", value: "7d" },
  { label: "Last 30 days", value: "30d" },
  { label: "Last 90 days", value: "90d" },
  { label: "Custom", value: "custom" },
];

const PAGE_SIZE = 50;

const dateInputClass =
  "min-h-10 min-w-0 flex-1 rounded-full border border-line bg-surface/40 px-3 py-1.5 text-sm text-fg outline-none focus:border-main-color sm:flex-none";

function Index({ user }: { user: User }) {
  const [preset, setPreset] = useState<RangePreset | "custom">("today");
  const [customFrom, setCustomFrom] = useState<string>("");
  const [customTo, setCustomTo] = useState<string>("");
  const [search, setSearch] = useState<string>("");
  const [sortKey, setSortKey] = useState<SortKey>("views");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [page, setPage] = useState<number>(1);
  const [selected, setSelected] = useState<string | null>(null);
  const [view, setView] = useState<"landers" | "domains">("landers");
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [selectedDomainId, setSelectedDomainId] = useState<string | null>(null);

  const range = useMemo(() => {
    if (preset === "custom") return rangeForCustom(customFrom, customTo);
    return rangeForPreset(preset);
  }, [preset, customFrom, customTo]);

  // "Today" is live: refetch every 5s and leave `to` open so the server uses
  // its own "now" — a pinned `to` would exclude sessions newer than the moment
  // the preset was picked.
  const isLive = preset === "today";

  // Modal behavior for the detail popup: Esc closes, and the page behind
  // must not scroll while it is open.
  useEffect(() => {
    if (!selected) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelected(null);
    };
    window.addEventListener("keydown", onKeyDown);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = "";
    };
  }, [selected]);

  const analytics = useQuery({
    queryKey: ["lander-analytics", preset, range?.from, range?.to],
    queryFn: () =>
      ListLanderAnalyticsService(
        isLive ? { from: range!.from } : { from: range!.from, to: range!.to },
      ),
    enabled: !!range,
    refetchInterval: isLive ? 5000 : false,
  });

  const rows = useMemo(() => {
    const allRows = analytics.data?.rows ?? [];
    const term = search.trim().toLowerCase();
    const filtered = term
      ? allRows.filter(
          (row) =>
            (row.landingPageName ?? "").toLowerCase().includes(term) ||
            (row.domainName ?? "").toLowerCase().includes(term),
        )
      : allRows;
    return sortRows(filtered, sortKey, sortDir);
  }, [analytics.data, search, sortKey, sortDir]);
  const totalPages = Math.ceil(rows.length / PAGE_SIZE) || 1;
  const pageRows = rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const allRows = analytics.data?.rows ?? [];
  const compareRows = allRows.filter((r) =>
    compareIds.includes(r.landingPageId),
  );
  const compareCrossDomain =
    new Set(compareRows.map((r) => r.domainId ?? r.landingPageId)).size > 1;

  const toggleCompare = (id: string) =>
    setCompareIds((ids) =>
      ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id],
    );

  const onSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((d) => (d === "desc" ? "asc" : "desc"));
    } else {
      setSortKey(key);
      setSortDir("desc");
    }
    setPage(1);
  };

  return (
    <DashboardLayout user={user}>
      <main className="flex min-h-screen w-full flex-col items-center bg-surface p-3 font-Poppins text-fg sm:p-5">
        <section className="w-full max-w-7xl overflow-hidden rounded-2xl border border-line bg-panel text-fg">
          {/* Toolbar */}
          <header className="flex flex-col gap-4 border-b border-line px-4 py-4 sm:px-5 sm:py-5 md:flex-row md:items-end md:justify-between">
            <div className="flex flex-col gap-1">
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-main-color">
                Analytics
              </p>
              <h1 className="text-2xl font-semibold tracking-tight text-fg">
                Lander Analytics
              </h1>
              <p className="text-sm text-fg-subtle">
                Views, clicks, and bounce rate per landing page. Bounce =
                visitors who never clicked the main button.
              </p>
            </div>
          </header>

          {/* Filters */}
          <div className="flex flex-col gap-3 border-b border-line px-4 py-3 sm:flex-row sm:flex-wrap sm:items-center sm:px-5">
            <Select
              size="small"
              value={preset}
              onChange={(e) => {
                setPreset(e.target.value as RangePreset | "custom");
                setPage(1);
              }}
              className="min-w-[140px] [&>div]:rounded-full [&>div]:border-line [&>div]:bg-surface/40 [&_select]:rounded-full"
            >
              {PRESET_OPTIONS.map((o) => (
                <MenuItem key={o.value} value={o.value}>
                  {o.label}
                </MenuItem>
              ))}
            </Select>

            {preset === "custom" && (
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="date"
                  value={customFrom}
                  onChange={(e) => {
                    setCustomFrom(e.target.value);
                    setPage(1);
                  }}
                  className={dateInputClass}
                />
                <span className="text-sm text-fg-subtle">to</span>
                <input
                  type="date"
                  value={customTo}
                  onChange={(e) => {
                    setCustomTo(e.target.value);
                    setPage(1);
                  }}
                  className={dateInputClass}
                />
              </div>
            )}

            <div className="inline-flex rounded-full border border-line bg-surface/40 p-1">
              <button
                type="button"
                onClick={() => setView("landers")}
                className={`min-h-10 flex-1 rounded-full px-3.5 py-1.5 text-xs font-semibold transition sm:flex-none lg:min-h-8 ${
                  view === "landers"
                    ? "bg-main-color/20 text-main-color"
                    : "text-fg-muted hover:text-fg"
                }`}
              >
                Landers
              </button>
              <button
                type="button"
                onClick={() => setView("domains")}
                className={`min-h-10 flex-1 rounded-full px-3.5 py-1.5 text-xs font-semibold transition sm:flex-none lg:min-h-8 ${
                  view === "domains"
                    ? "bg-main-color/20 text-main-color"
                    : "text-fg-muted hover:text-fg"
                }`}
              >
                By domain
              </button>
            </div>

            <SearchField
              aria-label="Search lander or domain"
              value={search}
              onChange={(v) => {
                setSearch(v);
                setPage(1);
              }}
              className="flex min-h-10 min-w-0 items-center gap-2 rounded-full border border-line bg-surface/40 px-3 py-1.5 text-fg sm:max-w-xs sm:flex-1"
            >
              <FiSearch className="shrink-0 text-fg-subtle" size={16} />
              <Input
                placeholder="Search lander or domain"
                className="w-full bg-transparent py-0.5 text-sm text-fg outline-none placeholder:text-fg-subtle"
              />
            </SearchField>
          </div>

          {preset === "custom" && !range && (
            <p className="px-4 py-2 text-sm text-amber-800 dark:text-amber-300 sm:px-5">
              Pick a valid from/to date to load data.
            </p>
          )}

          {view === "domains" ? (
            <DomainTable
              rows={allRows}
              isLoading={analytics.isLoading}
              selectedDomainId={selectedDomainId}
              onSelectDomain={setSelectedDomainId}
            />
          ) : (
            <>
              {compareRows.length >= 2 && (
                <div className="border-b border-line px-4 py-4 sm:px-5">
                  <CompareTable
                    rows={compareRows}
                    crossDomain={compareCrossDomain}
                  />
                </div>
              )}

              {compareIds.length > 0 && (
                <div className="flex items-center border-b border-line px-4 py-2 sm:px-5">
                  <button
                    type="button"
                    onClick={() => setCompareIds([])}
                    className="min-h-10 rounded-full border border-line bg-panel-raised px-3 py-1 text-xs font-semibold text-fg-muted transition hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-900 dark:hover:text-rose-200"
                  >
                    Clear selection ({compareIds.length})
                  </button>
                </div>
              )}

              <LanderTable
                rows={pageRows}
                isLoading={analytics.isLoading}
                sortKey={sortKey}
                sortDir={sortDir}
                onSort={onSort}
                selected={selected}
                onSelect={setSelected}
                compareIds={compareIds}
                onToggleCompare={toggleCompare}
              />

              {totalPages > 1 && (
                <div className="flex justify-center border-t border-line px-2 py-4 sm:px-5">
                  <div className="rounded-3xl border border-line-strong bg-panel-raised px-2 py-2 sm:rounded-full sm:px-3">
                    <Pagination
                      count={totalPages}
                      page={page}
                      onChange={(_, p) => setPage(p)}
                      color="primary"
                    />
                  </div>
                </div>
              )}

              {selected && range && (
                <ModalOverlay
                  label="Landing page details"
                  onClose={() => setSelected(null)}
                  className="z-50 flex items-center justify-center bg-scrim p-3 sm:p-4"
                  onClick={() => setSelected(null)}
                >
                  <div
                    className="relative max-h-[85dvh] w-full max-w-5xl overflow-y-auto rounded-2xl border border-line bg-panel p-4 text-fg shadow-2xl sm:p-6"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="mb-2 flex items-start justify-end">
                      <button
                        type="button"
                        aria-label="Close"
                        className="flex h-10 w-10 items-center justify-center rounded-lg text-fg-muted transition hover:bg-hover hover:text-fg"
                        onClick={() => setSelected(null)}
                      >
                        <FiX className="text-xl" />
                      </button>
                    </div>
                    <LanderDetailPanel
                      landingPageId={selected}
                      from={range.from}
                      to={isLive ? undefined : range.to}
                      live={isLive}
                    />
                  </div>
                </ModalOverlay>
              )}
            </>
          )}
        </section>
      </main>
    </DashboardLayout>
  );
}

export default withAuth(Index);
