import type { KeyboardEvent, MouseEvent } from "react";
import { FiCoffee } from "react-icons/fi";
import type { RotaJobRole, RotaShift } from "../../../models/rota.model";
import { shiftLabel } from "../../../utils/rota/grid";

export type ShiftCardProps = {
  shift: RotaShift;
  timezone: string;
  jobRole?: RotaJobRole;
  /** Time only (month view). */
  compact?: boolean;
  /** Managers may see drafts; only they get the "Draft" tag. */
  canEdit: boolean;
  onClick?: (shift: RotaShift) => void;
};

export default function ShiftCard({ shift, timezone, jobRole, compact, canEdit, onClick }: ShiftCardProps) {
  const draft = canEdit && !shift.published;
  const body = (
    <>
      <span className="flex items-center gap-1 font-semibold text-fg">
        <span className="truncate">{shiftLabel(shift.startAt, shift.endAt, timezone)}</span>
        {shift.breakMinutes > 0 && (
          <FiCoffee
            data-testid="break-icon"
            aria-label={`${shift.breakMinutes} minute break`}
            className="shrink-0 text-fg-muted"
            size={compact ? 10 : 12}
          />
        )}
      </span>
      {!compact && jobRole && <span className="truncate text-fg-muted">{jobRole.name}</span>}
      {draft && (
        <span className="mt-0.5 inline-flex w-fit rounded-full border border-amber-500/30 bg-amber-500/10 px-1.5 text-[10px] font-semibold text-amber-500">
          Draft
        </span>
      )}
    </>
  );
  const className = `flex w-full flex-col items-start rounded-md border border-line border-l-4 bg-panel-raised px-1.5 py-1 text-left ${
    compact ? "text-[10px]" : "text-xs"
  } ${draft ? "opacity-60" : ""} ${
    onClick
      ? "cursor-pointer hover:bg-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-main-color"
      : ""
  }`;
  // The role colour comes from data, so it is the one allowed inline colour.
  const style = jobRole ? { borderLeftColor: jobRole.colour } : undefined;

  // Same element type either way so a later drag handle / state change never remounts the card.
  const interactive = onClick
    ? {
        role: "button" as const,
        tabIndex: 0,
        onClick: (e: MouseEvent<HTMLDivElement>) => {
          e.stopPropagation();
          onClick(shift);
        },
        onKeyDown: (e: KeyboardEvent<HTMLDivElement>) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            e.stopPropagation();
            onClick(shift);
          }
        },
      }
    : {};
  return (
    <div
      data-testid={`shift-${shift.id}`}
      data-shift-id={shift.id}
      data-staff={shift.staffId}
      className={className}
      style={style}
      {...interactive}
    >
      {body}
    </div>
  );
}
