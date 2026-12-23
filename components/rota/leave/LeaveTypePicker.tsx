import { useState } from "react";
import type { LeaveType } from "../../../models";
import { leaveTypeLabel } from "../../../utils/rota/format";
import { labelClass } from "../staff/notify";
import { MORE_TYPES, VISIBLE_TYPES } from "./leave.logic";

export const pill = (active: boolean) =>
  `min-h-10 rounded-full border px-3 py-1.5 text-sm font-semibold transition ${
    active
      ? "border-main-color bg-main-color/15 text-main-color"
      : "border-line text-fg-muted hover:bg-hover hover:text-fg"
  }`;

type Props = { value: LeaveType; onChange: (type: LeaveType) => void };

/** Leave type pills shared by the manager's Add leave and the employee's Request leave. */
export default function LeaveTypePicker({ value, onChange }: Props) {
  const [showMore, setShowMore] = useState(false);
  const moreActive = MORE_TYPES.includes(value);
  const typeButton = (t: LeaveType) => (
    <button key={t} type="button" aria-pressed={value === t} className={pill(value === t)} onClick={() => onChange(t)}>
      {leaveTypeLabel(t)}
    </button>
  );
  return (
    <div role="group" aria-label="Leave type" className="flex flex-col gap-1.5">
      <span className={labelClass}>Type</span>
      <div className="flex flex-wrap items-center gap-2">
        {VISIBLE_TYPES.map(typeButton)}
        <button
          type="button"
          aria-expanded={showMore || moreActive}
          className={pill(moreActive)}
          onClick={() => setShowMore((s) => !s)}
        >
          {showMore || moreActive ? "Less ▴" : "More ▾"}
        </button>
      </div>
      {(showMore || moreActive) && <div className="flex flex-wrap gap-2">{MORE_TYPES.map(typeButton)}</div>}
    </div>
  );
}
