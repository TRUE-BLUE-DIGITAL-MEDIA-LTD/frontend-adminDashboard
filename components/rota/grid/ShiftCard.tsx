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
  /** Drag wiring from useDraggable (node ref + attributes/listeners); absent when dragging is off. */
  dragRef?: (el: HTMLElement | null) => void;
  dragProps?: Record<string, unknown>;
  /** This card is the one being dragged: dim it and ignore activation keys/clicks. */
  dragging?: boolean;
};

export default function ShiftCard({
  shift, timezone, jobRole, compact, canEdit, onClick, dragRef, dragProps, dragging,
}: ShiftCardProps) {
  const draft = canEdit && !shift.published;
  const hasBreak = shift.breakMinutes > 0;
  const breakIcon = (
    <FiCoffee
      data-testid="break-icon"
      aria-label={`${shift.breakMinutes} minute break`}
      className="shrink-0 text-fg-muted"
      size={compact ? 10 : 11}
    />
  );
  const body = (
    <>
      <span className="flex w-full items-center gap-1 font-semibold text-fg">
        <span className="truncate tabular-nums">{shiftLabel(shift.startAt, shift.endAt, timezone)}</span>
        {compact && hasBreak && breakIcon}
        {draft && (
          <span
            className={
              compact
                ? "sr-only"
                : "ml-auto shrink-0 rounded-full bg-amber-500/15 px-1.5 text-[10px] font-semibold uppercase tracking-wide text-amber-800 dark:text-amber-500"
            }
          >
            Draft
          </span>
        )}
      </span>
      {!compact && (jobRole || hasBreak) && (
        <span className="mt-0.5 flex w-full items-center gap-1.5 text-fg-muted">
          {jobRole && <span className="truncate">{jobRole.name}</span>}
          {hasBreak && (
            <span className="ml-auto inline-flex shrink-0 items-center gap-0.5 tabular-nums">
              {breakIcon}
              {shift.breakMinutes}m
            </span>
          )}
        </span>
      )}
    </>
  );
  // Published = solid card tinted with the role colour; draft = dashed outline, no fill.
  const className = `flex w-full flex-col items-start rounded-lg border border-l-4 text-left transition ${
    compact ? "px-1.5 py-0.5 text-[10px]" : "px-2 py-1.5 text-xs"
  } ${draft ? "border-dashed border-line-strong bg-panel" : "border-line bg-panel-raised"} ${
    dragging ? "opacity-30" : ""
  } ${dragProps ? "select-none" : ""} ${
    onClick
      ? "cursor-pointer hover:shadow-md hover:brightness-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-main-color"
      : ""
  }`;
  // The role colour comes from data, so it is the one allowed inline colour.
  const style = jobRole
    ? {
        borderLeftColor: jobRole.colour,
        ...(draft ? {} : { backgroundColor: `color-mix(in srgb, ${jobRole.colour} 13%, transparent)` }),
      }
    : undefined;

  const dragKeyDown = dragProps?.onKeyDown as ((e: KeyboardEvent<HTMLDivElement>) => void) | undefined;
  const interactive = onClick
    ? {
        role: "button" as const,
        tabIndex: 0,
        onClick: (e: MouseEvent<HTMLDivElement>) => {
          e.stopPropagation();
          if (!dragging) onClick(shift);
        },
      }
    : {};
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    // While a keyboard drag runs Enter / Space must reach dnd-kit's document listener to drop:
    // no preventDefault, no stopPropagation, no editor.
    if (dragging) return;
    if (onClick && (e.key === "Enter" || e.key === " ")) {
      e.preventDefault();
      e.stopPropagation();
      onClick(shift);
      return;
    }
    dragKeyDown?.(e);
  };

  // Same element type either way so a later drag handle / state change never remounts the card.
  return (
    <div
      data-testid={`shift-${shift.id}`}
      data-shift-id={shift.id}
      data-staff={shift.staffId}
      className={className}
      style={style}
      ref={dragRef}
      {...dragProps}
      {...interactive}
      onKeyDown={onClick || dragKeyDown ? onKeyDown : undefined}
    >
      {body}
    </div>
  );
}
