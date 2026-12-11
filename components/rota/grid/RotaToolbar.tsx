import type { ReactNode } from "react";
import type { RotaLocation } from "../../../models/rota.model";
import { ghostBtn } from "../staff/notify";
import { rangeLabel, type GridView } from "./gridState";

export type RotaToolbarProps = {
  locations: RotaLocation[];
  locationId: string | null;
  view: GridView;
  from: string;
  to: string;
  onLocation: (id: string) => void;
  onView: (view: GridView) => void;
  onPrev: () => void;
  onNext: () => void;
  onToday: () => void;
  /** Manager actions (copy week, publish); shown after the period label. */
  actions?: ReactNode;
};

export default function RotaToolbar(p: RotaToolbarProps) {
  return (
    <header className="flex flex-col gap-3 border-b border-line px-5 py-4 md:flex-row md:items-center md:justify-between">
      <div className="flex flex-wrap items-center gap-2">
        <label className="sr-only" htmlFor="rota-location">Location</label>
        <select
          id="rota-location"
          value={p.locationId ?? ""}
          onChange={(e) => p.onLocation(e.target.value)}
          className="rounded-lg border border-line bg-surface/40 px-3 py-1.5 text-sm text-fg outline-none focus:border-main-color"
        >
          {p.locations.map((l) => (
            <option key={l.id} value={l.id}>{l.name}</option>
          ))}
        </select>
        <div role="tablist" aria-label="View" className="flex gap-1">
          {(["week", "month"] as const).map((v) => (
            <button
              key={v}
              type="button"
              role="tab"
              aria-selected={p.view === v}
              onClick={() => p.onView(v)}
              className={`rounded-full px-4 py-1.5 text-sm font-semibold capitalize transition ${
                p.view === v ? "bg-main-color/15 text-main-color" : "text-fg-muted hover:bg-hover hover:text-fg"
              }`}
            >
              {v}
            </button>
          ))}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className={ghostBtn} onClick={p.onPrev} aria-label="Previous">‹</button>
        <button type="button" className={ghostBtn} onClick={p.onToday}>Today</button>
        <button type="button" className={ghostBtn} onClick={p.onNext} aria-label="Next">›</button>
        <span className="min-w-[10rem] text-sm font-semibold text-fg" aria-live="polite">
          {rangeLabel(p.view, p.from, p.to)}
        </span>
        {p.actions}
      </div>
    </header>
  );
}
