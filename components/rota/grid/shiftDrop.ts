import type { QueryClient } from "@tanstack/react-query";
import type { CreateShiftBody, RotaShift, ShiftWriteResult, UpdateShiftBody } from "../../../models/rota.model";
import { applyMove, canDropOn, movedShiftTimes, revertMove, type ShiftMovePatch } from "../../../utils/rota/drag";
import { rotaErrorMessage } from "../../../utils/rota/format";
import { shiftLocalDate } from "../../../utils/rota/grid";

export type ShiftDrop = {
  shift: RotaShift;
  staffId: string;
  date: string;
  /** Shift held at drop: create a draft copy instead of moving. */
  copy: boolean;
  /** Roles of the target person when known; a mismatch is refused without calling the server. */
  targetJobRoleIds?: string[];
};

export type DropContext = { locationId: string; from: string; to: string; timezone: string };

/** Everything the drop touches, injected so it runs without React or a DOM. */
export type DropDeps = {
  queryClient: QueryClient;
  update: (input: { id: string; body: UpdateShiftBody }) => Promise<ShiftWriteResult>;
  create: (body: CreateShiftBody) => Promise<ShiftWriteResult>;
  toastError: (text: string) => void;
  toastWarnings: (warnings: string[]) => void;
};

/**
 * A move updates the cached shifts of the displayed range at once and, on error,
 * reverts only that shift. A copy creates a draft and relies on the refetch.
 */
export async function performShiftDrop(deps: DropDeps, ctx: DropContext, drop: ShiftDrop): Promise<void> {
  const { queryClient, update, create, toastError, toastWarnings } = deps;
  const { shift, staffId, date, copy } = drop;
  const { locationId, from, to, timezone } = ctx;

  if (!canDropOn(shift, { jobRoleIds: drop.targetJobRoleIds })) return;
  const fromDate = shiftLocalDate(shift.startAt, timezone);
  if (staffId === shift.staffId && date === fromDate) return;
  const times = movedShiftTimes(shift, fromDate, date, timezone);

  if (copy) {
    try {
      const res = await create({
        locationId,
        staffId,
        jobRoleId: shift.jobRoleId,
        ...times,
        breakMinutes: shift.breakMinutes,
        note: shift.note,
        published: false,
      });
      toastWarnings(res.warnings ?? []);
    } catch (err) {
      toastError(rotaErrorMessage(err));
    } finally {
      queryClient.invalidateQueries({ queryKey: ["rota"] });
    }
    return;
  }

  const key = ["rota", "shifts", { locationId, from, to }];
  const patch: ShiftMovePatch = { ...(staffId !== shift.staffId ? { staffId } : {}), ...times };
  // Nothing cached for this range yet (previous week's placeholder on screen): no optimistic step,
  // and the initial fetch must not be cancelled.
  let optimistic = false;
  if (queryClient.getQueryData<RotaShift[]>(key)) {
    await queryClient.cancelQueries({ queryKey: key });
    optimistic = !!queryClient.getQueryData<RotaShift[]>(key);
    queryClient.setQueryData<RotaShift[]>(key, (old: RotaShift[] | undefined) => (old ? applyMove(old, shift.id, patch) : old));
  }
  try {
    const res = await update({ id: shift.id, body: patch });
    toastWarnings(res.warnings ?? []);
  } catch (err) {
    if (optimistic) {
      const original = { id: shift.id, staffId: shift.staffId, startAt: shift.startAt, endAt: shift.endAt };
      queryClient.setQueryData<RotaShift[]>(key, (old: RotaShift[] | undefined) => (old ? revertMove(old, original) : old));
    }
    toastError(rotaErrorMessage(err));
  } finally {
    queryClient.invalidateQueries({ queryKey: ["rota"] });
  }
}
