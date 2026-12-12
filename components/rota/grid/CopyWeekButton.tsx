import Swal from "sweetalert2";
import { useCopyRotaWeek } from "../../../react-query/rota";
import { rotaErrorMessage } from "../../../utils/rota/format";
import { copyWeekPrompt } from "../../../utils/rota/publish";
import { ghostBtn } from "../staff/notify";
import { toastError, toastSuccess } from "./gridToast";

export type CopyWeekButtonProps = {
  locationId: string;
  /** Monday of the displayed (target) week. */
  weekStart: string;
};

export default function CopyWeekButton({ locationId, weekStart }: CopyWeekButtonProps) {
  const copy = useCopyRotaWeek();

  const run = async () => {
    const answer = await Swal.fire({
      title: "Copy previous week",
      text: copyWeekPrompt(weekStart),
      footer: "Copies are created as drafts; shifts that would overlap an existing one are skipped.",
      icon: "question",
      showCancelButton: true,
      confirmButtonText: "Copy",
    });
    if (!answer?.isConfirmed) return;
    try {
      const res = await copy.mutateAsync({ locationId, weekStart });
      toastSuccess(`Copied ${res.created}, skipped ${res.skipped}`);
    } catch (err) {
      toastError(rotaErrorMessage(err));
    }
  };

  return (
    <button type="button" className={ghostBtn} disabled={copy.isPending} onClick={run}>
      Copy previous week
    </button>
  );
}
