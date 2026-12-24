import { DAY_LABELS } from "./staffForm.logic";

type Props = {
  value: boolean[]; // index 0 = Monday
  onToggle: (index: number) => void;
  disabled?: boolean;
};

/** Seven toggles, Monday first. */
export default function WorkingDaysPicker({ value, onToggle, disabled }: Props) {
  return (
    <div className="flex flex-wrap gap-1.5" role="group" aria-label="Working days">
      {DAY_LABELS.map((day, i) => {
        const on = !!value[i];
        return (
          <button
            key={day}
            type="button"
            aria-label={day}
            aria-pressed={on}
            disabled={disabled}
            onClick={() => onToggle(i)}
            className={`h-10 w-11 rounded-lg border text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-60 ${
              on
                ? "border-main-color bg-main-color/15 text-main-color"
                : "border-line text-fg-subtle hover:bg-hover"
            }`}
          >
            {day.slice(0, 3)}
          </button>
        );
      })}
    </div>
  );
}
