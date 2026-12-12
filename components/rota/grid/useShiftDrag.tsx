import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  pointerWithin,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type Announcements,
  type CollisionDetection,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { useQueryClient } from "@tanstack/react-query";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type TdHTMLAttributes,
} from "react";
import type { RotaJobRole, RotaShift } from "../../../models/rota.model";
import { useCreateRotaShift, useUpdateRotaShift } from "../../../react-query/rota";
import { canDropOn } from "../../../utils/rota/drag";
import { toastError, toastWarnings } from "./gridToast";
import { performShiftDrop, type DropContext, type ShiftDrop } from "./shiftDrop";
import ShiftCard from "./ShiftCard";

export type { ShiftDrop };

type DragData = { shift: RotaShift; fromDate: string };
type CellData = { staffId: string; date: string; label: string; jobRoleIds?: string[] };

// ---------- the drop (logic in shiftDrop.ts) ----------

/** Returns a stable `drop` function bound to the current range and mutations. */
export function useShiftDrop(args: DropContext) {
  const queryClient = useQueryClient();
  const update = useUpdateRotaShift();
  const create = useCreateRotaShift();
  const latest = useRef({ args, queryClient, update, create });
  latest.current = { args, queryClient, update, create };

  return useCallback(
    (drop: ShiftDrop) =>
      performShiftDrop(
        {
          queryClient: latest.current.queryClient,
          update: latest.current.update.mutateAsync,
          create: latest.current.create.mutateAsync,
          toastError,
          toastWarnings,
        },
        latest.current.args,
        drop,
      ),
    [],
  );
}

// ---------- modifier key at drop time ----------

/** `event.shiftKey` of the latest keyboard/pointer event while `enabled`. */
function useShiftHeldRef(enabled: boolean) {
  const held = useRef(false);
  useEffect(() => {
    if (!enabled) return;
    const sync = (e: KeyboardEvent | PointerEvent) => {
      held.current = e.shiftKey;
    };
    const events = ["keydown", "keyup", "pointermove", "pointerdown", "pointerup"] as const;
    events.forEach((n) => window.addEventListener(n, sync as EventListener, true));
    return () => {
      events.forEach((n) => window.removeEventListener(n, sync as EventListener, true));
      held.current = false;
    };
  }, [enabled]);
  return held;
}

/** Overlay-only badge; owns its state so nothing else re-renders when Shift toggles. */
function CopyBadge() {
  const [held, setHeld] = useState(false);
  useEffect(() => {
    const sync = (e: KeyboardEvent | PointerEvent) => setHeld(e.shiftKey);
    const events = ["keydown", "keyup", "pointermove"] as const;
    events.forEach((n) => window.addEventListener(n, sync as EventListener, true));
    return () => events.forEach((n) => window.removeEventListener(n, sync as EventListener, true));
  }, []);
  return (
    <span className="absolute -top-2 right-1 rounded-full border border-line bg-panel px-1.5 text-[10px] font-semibold text-main-color">
      {held ? "Copy" : "Move"}
    </span>
  );
}

// ---------- provider ----------

const isKeyboardEvent = (e: Event | null | undefined) => !!e && e.type.startsWith("key");

/** Focus the card of `shiftId` once it has rendered in the cell it was dropped on (a few frames at most). */
export function refocusShift(shiftId: string, staffId: string, date: string, tries = 20) {
  if (typeof document === "undefined") return;
  const attempt = (left: number) => {
    const card = Array.from(document.querySelectorAll<HTMLElement>("[data-shift-id]")).find(
      (el) => {
        const td = el.closest<HTMLElement>("td[data-date]");
        return el.dataset.shiftId === shiftId && td?.dataset.staff === staffId && td?.dataset.date === date;
      },
    );
    if (card) card.focus();
    else if (left > 0) requestAnimationFrame(() => attempt(left - 1));
  };
  requestAnimationFrame(() => attempt(tries));
}

// Pointer position when there is one, otherwise (keyboard) nearest cell centre.
const collision: CollisionDetection = (a) => {
  if (a.pointerCoordinates) {
    const hit = pointerWithin(a);
    if (hit.length) return hit;
  }
  return closestCenter(a);
};

const announcements: Announcements = {
  onDragStart: () => "Picked up shift.",
  onDragOver: ({ over }) => (over ? `Over ${(over.data.current as CellData).label}.` : "Not over a day."),
  onDragEnd: ({ over }) => (over ? `Dropped on ${(over.data.current as CellData).label}.` : "Dropped outside the grid; nothing changed."),
  onDragCancel: () => "Move cancelled.",
};

const instructions = {
  draggable:
    "Press M to pick up this shift, the arrow keys to choose a day, Enter to drop it (hold Shift to copy instead of move) and Escape to cancel. Press Enter without M to edit it.",
};

export function ShiftDndProvider({
  children,
  onDrop,
  timezone,
  jobRoles,
}: {
  children: ReactNode;
  onDrop: (drop: ShiftDrop) => void;
  timezone: string;
  jobRoles: Record<string, RotaJobRole>;
}) {
  const sensors = useSensors(
    // A plain click never reaches the 6px threshold, so it still opens the editor.
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, {
      // Enter / Space on a card open the editor, so keyboard dragging starts with M.
      keyboardCodes: { start: ["KeyM"], cancel: ["Escape"], end: ["Enter", "Space"] },
      // When the grid scrolls sideways dnd-kit scrolls it under the card instead of moving the card.
      // A smooth scroll is still running when Enter follows quickly, and the drop lands on the old day.
      scrollBehavior: "auto",
      coordinateGetter: (event, { currentCoordinates, context }) => {
        const w = (context.draggingNodeRect?.width ?? 120) + 8;
        const h = 88;
        switch (event.code) {
          case "ArrowRight": return { ...currentCoordinates, x: currentCoordinates.x + w };
          case "ArrowLeft": return { ...currentCoordinates, x: currentCoordinates.x - w };
          case "ArrowDown": return { ...currentCoordinates, y: currentCoordinates.y + h };
          case "ArrowUp": return { ...currentCoordinates, y: currentCoordinates.y - h };
        }
        return undefined;
      },
    }),
  );
  const [active, setActive] = useState<DragData | null>(null);
  const shiftHeld = useShiftHeldRef(!!active);
  const onDropRef = useRef(onDrop);
  onDropRef.current = onDrop;

  const onDragStart = useCallback((e: DragStartEvent) => {
    setActive((e.active.data.current as DragData) ?? null);
  }, []);
  const onDragEnd = useCallback(
    (e: DragEndEvent) => {
      const data = e.active.data.current as DragData | undefined;
      const cell = e.over?.data.current as CellData | undefined;
      // Shift state comes from the keyboard / pointer events tracked while dragging.
      const copy = shiftHeld.current;
      setActive(null);
      if (!data || !cell) return;
      const sameCell = cell.staffId === data.shift.staffId && cell.date === data.fromDate;
      if (sameCell) return;
      if (!canDropOn(data.shift, { jobRoleIds: cell.jobRoleIds })) return;
      onDropRef.current({ shift: data.shift, staffId: cell.staffId, date: cell.date, copy, targetJobRoleIds: cell.jobRoleIds });
      // A moved card is re-created in its new cell, so dnd-kit cannot give it focus back:
      // after a keyboard move put focus on it again so the next M / Enter still works.
      if (!copy && isKeyboardEvent(e.activatorEvent)) refocusShift(data.shift.id, cell.staffId, cell.date);
    },
    [shiftHeld],
  );
  const onDragCancel = useCallback(() => setActive(null), []);

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={collision}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      onDragCancel={onDragCancel}
      accessibility={{ announcements, screenReaderInstructions: instructions }}
    >
      {children}
      <DragOverlay dropAnimation={null}>
        {active && (
          <div className="relative w-36 shadow-lg">
            <ShiftCard
              shift={active.shift}
              timezone={timezone}
              jobRole={active.shift.jobRoleId ? jobRoles[active.shift.jobRoleId] : undefined}
              canEdit
            />
            <CopyBadge />
          </div>
        )}
      </DragOverlay>
    </DndContext>
  );
}

// ---------- draggable card and droppable cell ----------

export function DraggableShiftCard(props: {
  shift: RotaShift;
  fromDate: string;
  timezone: string;
  jobRole?: RotaJobRole;
  compact: boolean;
  onClick?: (shift: RotaShift) => void;
}) {
  const { shift, fromDate, ...rest } = props;
  const { setNodeRef, attributes, listeners, isDragging } = useDraggable({
    id: `shift-${shift.id}`,
    data: { shift, fromDate } satisfies DragData,
    // Our own role/tabIndex live on the card.
    attributes: { roleDescription: "draggable shift" },
  });
  return (
    <ShiftCard
      shift={shift}
      canEdit
      dragRef={setNodeRef}
      dragProps={{ ...attributes, ...listeners }}
      dragging={isDragging}
      {...rest}
    />
  );
}

type DropTdProps = Omit<TdHTMLAttributes<HTMLTableCellElement>, "children"> & {
  staffId: string;
  date: string;
  label: string;
  jobRoleIds?: string[];
  children: ReactNode;
};

export function DropTd({ staffId, date, label, jobRoleIds, className, children, ...rest }: DropTdProps) {
  const { setNodeRef, isOver, active } = useDroppable({
    id: `${staffId}|${date}`,
    data: { staffId, date, label, jobRoleIds } satisfies CellData,
  });
  const dragged = active?.data.current as DragData | undefined;
  const refuses = !!dragged && !canDropOn(dragged.shift, { jobRoleIds });
  const own = !!dragged && dragged.shift.staffId === staffId && dragged.fromDate === date;
  const state = refuses
    ? "cursor-not-allowed bg-rose-500/10 ring-2 ring-inset ring-rose-500/40"
    : isOver && !own
      ? "bg-main-color/10 ring-2 ring-inset ring-main-color"
      : "";
  return (
    <td
      ref={setNodeRef}
      data-refuse={refuses ? "true" : undefined}
      className={`${className ?? ""} ${state}`}
      {...rest}
    >
      {children}
    </td>
  );
}
