import type { RotaLocation, RotaShift, ShiftAction } from "../../../models";
import { describeShiftLabelled } from "./leave.logic";

type Props = {
  shifts: RotaShift[];
  locations: RotaLocation[];
  value: ShiftAction | null;
  onChange: (a: ShiftAction) => void;
  name: string;
  /** Delete cannot be chosen (clashes were not fully checked). */
  deleteDisabled?: boolean;
};

/** Lists shifts that fall on leave days and asks what to do with them. */
export default function ClashingShifts({ shifts, locations, value, onChange, name, deleteDisabled }: Props) {
  const tz = new Map(locations.map((l) => [l.id, l.timezone]));
  return (
    <fieldset className="flex flex-col gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-sm">
      <legend className="px-1 text-xs font-semibold text-amber-800 dark:text-amber-500">
        {shifts.length} {shifts.length === 1 ? "shift clashes" : "shifts clash"} with this leave
      </legend>
      <ul className="max-h-32 overflow-y-auto text-fg-muted">
        {shifts.map((s) => (
          <li key={s.id}>{describeShiftLabelled(s, tz.get(s.locationId))}</li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-4">
        {(
          [
            ["keep", "Keep shifts"],
            ["delete", "Delete these shifts"],
          ] as [ShiftAction, string][]
        ).map(([v, label]) => (
          <label key={v} className="inline-flex min-h-10 cursor-pointer items-center gap-2 text-fg">
            <input
              type="radio"
              name={name}
              value={v}
              className="accent-main-color"
              checked={value === v}
              disabled={v === "delete" && deleteDisabled}
              onChange={() => onChange(v)}
            />
            {label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
