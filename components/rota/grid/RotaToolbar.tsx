import type { ReactNode } from "react";
import { FiChevronDown, FiChevronLeft, FiChevronRight, FiMapPin } from "react-icons/fi";
import type { RotaLocation } from "../../../models/rota.model";
import { rangeLabel, type GridView } from "./gridState";

export type RotaToolbarProps = {
  locations: RotaLocation[];
  locationId: string | null;
  view: GridView;
  from: string;
  to: string;
  onToday: () => void;
  /** The displayed period contains today, so "Today" has nothing to do. */
  isCurrent?: boolean;
  onLocation: (id: string) => void;
  onView: (view: GridView) => void;
  onPrev: () => void;
  onNext: () => void;
  /** Manager actions (copy week, publish); shown at the end. */
  actions?: ReactNode;
};

const control =
  "h-10 border border-line bg-panel text-sm font-semibold text-fg transition hover:bg-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-main-color disabled:cursor-default disabled:text-fg-subtle disabled:hover:bg-panel";

export default function RotaToolbar(p: RotaToolbarProps) {
  return (
    <header className="flex flex-col gap-3 border-b border-line px-4 py-3 sm:px-5 lg:flex-row lg:items-center lg:justify-between">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative w-full sm:w-auto">
          <label className="sr-only" htmlFor="rota-location">Location</label>
          <FiMapPin aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-fg-muted" size={15} />
          <select
            id="rota-location"
            value={p.locationId ?? ""}
            onChange={(e) => p.onLocation(e.target.value)}
            className={`${control} w-full cursor-pointer appearance-none rounded-xl pl-9 pr-9 sm:w-auto sm:max-w-[16rem]`}
          >
            {p.locations.map((l) => (
              <option key={l.id} value={l.id}>{l.name}</option>
            ))}
          </select>
          <FiChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-fg-muted" size={15} />
        </div>

        <div className="flex items-center" role="group" aria-label="Period">
          <button type="button" className={`${control} w-10 rounded-l-xl`} onClick={p.onPrev} aria-label="Previous">
            <FiChevronLeft aria-hidden="true" className="mx-auto" size={16} />
          </button>
          <span
            aria-live="polite"
            className="flex h-10 min-w-[9.5rem] items-center justify-center border-y border-line bg-panel px-3 text-sm font-semibold tabular-nums text-fg"
          >
            {rangeLabel(p.view, p.from, p.to)}
          </span>
          <button type="button" className={`${control} w-10 rounded-r-xl`} onClick={p.onNext} aria-label="Next">
            <FiChevronRight aria-hidden="true" className="mx-auto" size={16} />
          </button>
        </div>
        <button type="button" className={`${control} rounded-xl px-3`} onClick={p.onToday} disabled={p.isCurrent}>
          Today
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div role="tablist" aria-label="View" className="flex h-10 items-center gap-1 rounded-xl max-lg:h-12 border border-line bg-surface/60 p-1">
          {(["week", "month"] as const).map((v) => (
            <button
              key={v}
              type="button"
              role="tab"
              aria-selected={p.view === v}
              onClick={() => p.onView(v)}
              className={`h-8 max-lg:h-10 rounded-lg px-3 text-sm font-semibold capitalize transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-main-color ${
                p.view === v ? "bg-panel text-fg shadow-sm" : "text-fg-muted hover:text-fg"
              }`}
            >
              {v}
            </button>
          ))}
        </div>
        {p.actions}
      </div>
    </header>
  );
}
