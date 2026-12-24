import { useQueryClient } from "@tanstack/react-query";
import { useMemo } from "react";
import Swal from "../../ui/swal";
import type { RotaShift } from "../../../models/rota.model";
import { usePublishRotaShifts } from "../../../react-query/rota";
import { rotaErrorMessage } from "../../../utils/rota/format";
import { draftSummary, publishPrompt } from "../../../utils/rota/publish";
import { FiSend } from "react-icons/fi";
import { toastError, toastSuccess } from "./gridToast";

export type PublishButtonProps = {
  locationId: string;
  from: string;
  to: string;
  timezone: string;
  /** The loaded shifts of the displayed range. */
  shifts: RotaShift[];
  /** Data for another period may be on screen while this one loads. */
  busy?: boolean;
};

export default function PublishButton({ locationId, from, to, timezone, shifts, busy }: PublishButtonProps) {
  const publish = usePublishRotaShifts();
  const queryClient = useQueryClient();
  const drafts = useMemo(() => draftSummary(shifts, from, to, timezone), [shifts, from, to, timezone]);

  const run = async () => {
    const answer = await Swal.fire({
      title: "Publish",
      text: publishPrompt(drafts.shifts, drafts.people),
      icon: "question",
      showCancelButton: true,
      confirmButtonText: "Publish",
    });
    if (!answer?.isConfirmed) return;
    // Someone may have changed the rota while the confirm was open: re-count from the current cache.
    const current = queryClient.getQueryData<RotaShift[]>(["rota", "shifts", { locationId, from, to }]) ?? shifts;
    const now = draftSummary(current, from, to, timezone);
    if (now.shifts !== drafts.shifts || now.people !== drafts.people) {
      toastError("The rota changed while you were confirming. Check and publish again.");
      return;
    }
    try {
      const res = await publish.mutateAsync({ locationId, from, to });
      toastSuccess(`Published ${res.published} ${res.published === 1 ? "shift" : "shifts"}`);
    } catch (err) {
      toastError(rotaErrorMessage(err));
    }
  };

  return (
    <button
      type="button"
      className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-fg bg-fg px-4 text-sm font-semibold text-surface transition hover:border-main-color hover:bg-main-color hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-main-color focus-visible:ring-offset-2 active:scale-95 disabled:cursor-default disabled:border-line disabled:bg-transparent disabled:text-fg-subtle disabled:active:scale-100"
      disabled={drafts.shifts === 0 || !!busy || publish.isPending}
      title={drafts.shifts === 0 ? "No draft shifts to publish in this period" : undefined}
      onClick={run}
    >
      <FiSend aria-hidden="true" size={15} />
      {publish.isPending ? "Publishing…" : "Publish"}
      {drafts.shifts > 0 && (
        <span
          aria-label={`${drafts.shifts} draft ${drafts.shifts === 1 ? "shift" : "shifts"}`}
          className="rounded-full bg-amber-500 px-1.5 text-[11px] font-semibold leading-5 text-white"
        >
          {drafts.shifts}
        </span>
      )}
    </button>
  );
}
