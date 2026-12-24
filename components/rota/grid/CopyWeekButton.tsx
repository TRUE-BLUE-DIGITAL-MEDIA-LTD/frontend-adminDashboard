import Swal from "../../ui/swal";
import { useCopyRotaWeek } from "../../../react-query/rota";
import { rotaErrorMessage } from "../../../utils/rota/format";
import { copyWeekPrompt } from "../../../utils/rota/publish";
import { FiCopy } from "react-icons/fi";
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
    <button
      type="button"
      className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-line bg-panel px-3 text-sm font-semibold text-fg transition hover:bg-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-main-color disabled:opacity-50"
      disabled={copy.isPending}
      onClick={run}
    >
      <FiCopy aria-hidden="true" size={15} />
      {copy.isPending ? "Copying…" : "Copy previous week"}
    </button>
  );
}
