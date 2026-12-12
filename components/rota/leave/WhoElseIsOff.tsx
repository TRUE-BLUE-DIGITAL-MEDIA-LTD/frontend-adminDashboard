import type { DateStr } from "../../../models";
import { formatDate } from "./leave.logic";

type Props = {
  othersOff: { name: string; date: DateStr }[];
  loading: boolean;
  /** Set once a preview has run, so an empty list can say "nobody". */
  ready: boolean;
  note?: string;
};

export default function WhoElseIsOff({ othersOff, loading, ready, note }: Props) {
  return (
    <aside
      aria-label="Who else is off"
      className="flex flex-col gap-2 rounded-xl border border-line bg-panel-raised p-4 text-sm"
    >
      <h3 className="text-xs font-semibold uppercase tracking-wider text-fg-subtle">Who else is off</h3>
      {loading && <p className="text-fg-subtle">Checking…</p>}
      {!loading && !ready && <p className="text-fg-subtle">Pick people and dates to see who else is off.</p>}
      {!loading && ready && othersOff.length === 0 && (
        <p className="text-fg-subtle">Nobody else is off in this period.</p>
      )}
      {!loading && othersOff.length > 0 && (
        <ul className="flex max-h-56 flex-col gap-1 overflow-y-auto">
          {othersOff.map((o, i) => (
            <li key={`${o.name}-${o.date}-${i}`} className="flex justify-between gap-3 text-fg-muted">
              <span className="font-medium text-fg">{o.name}</span>
              <span>{formatDate(o.date)}</span>
            </li>
          ))}
        </ul>
      )}
      {note && <p className="text-xs text-fg-subtle">{note}</p>}
    </aside>
  );
}
