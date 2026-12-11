import { useQueryClient } from "@tanstack/react-query";
import { useMemo } from "react";
import Swal from "sweetalert2";
import type { RotaShift } from "../../../models/rota.model";
import { usePublishRotaShifts } from "../../../react-query/rota";
import { rotaErrorMessage } from "../../../utils/rota/format";
import { draftSummary, publishPrompt } from "../../../utils/rota/publish";
import { primaryBtn } from "../staff/notify";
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
      className={primaryBtn}
      disabled={drafts.shifts === 0 || !!busy || publish.isPending}
      onClick={run}
    >
      {drafts.shifts > 0 ? `Publish (${drafts.shifts})` : "Publish"}
    </button>
  );
}
