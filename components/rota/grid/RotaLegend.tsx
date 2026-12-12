type Props = {
  /** Managers also see drafts and non-working days. */
  canEdit: boolean;
  /** Show the keyboard-move hint (week view, editable). */
  showMoveTip: boolean;
};

const swatch = "inline-block h-3.5 w-5 shrink-0 rounded";
const kbd =
  "rounded-md border border-line-strong bg-surface px-1.5 py-0.5 font-sans text-[11px] font-semibold text-fg";

/** Key to the grid's visual states, plus the keyboard hint for managers. */
export default function RotaLegend({ canEdit, showMoveTip }: Props) {
  return (
    <footer className="flex flex-col gap-2 border-t border-line px-4 py-3 text-xs text-fg-muted sm:px-5 lg:flex-row lg:items-center lg:justify-between">
      <ul className="m-0 flex list-none flex-wrap items-center gap-x-4 gap-y-2 p-0">
        <li className="flex items-center gap-1.5">
          <span aria-hidden="true" className={`${swatch} border border-l-4 border-main-color/60 bg-main-color/15`} />
          {canEdit ? "Published" : "Shift"}
        </li>
        {canEdit && (
          <li className="flex items-center gap-1.5">
            <span aria-hidden="true" className={`${swatch} border border-dashed border-line-strong`} />
            Draft
          </li>
        )}
        <li className="flex items-center gap-1.5">
          <span aria-hidden="true" className={`${swatch} border border-sky-500/30 bg-sky-500/10`} />
          Leave
        </li>
        {canEdit && (
          <li className="flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className={`${swatch} border border-line text-fg-muted bg-[repeating-linear-gradient(135deg,currentColor_0,currentColor_1px,transparent_1px,transparent_5px)] opacity-50`}
            />
            Non-working day
          </li>
        )}
      </ul>
      {showMoveTip && (
        <p className="m-0 hidden md:block">
          Drag a shift to move it, or focus it and press <kbd className={kbd}>M</kbd> then the{" "}
          <kbd className={kbd}>arrow keys</kbd>.
        </p>
      )}
    </footer>
  );
}
