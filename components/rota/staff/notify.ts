import Swal from "../../ui/swal";
import { rotaErrorMessage } from "../../../utils/rota/format";

export function showRotaError(err: unknown) {
  Swal.fire({ title: "Could not save", text: rotaErrorMessage(err), icon: "error" });
}

export function showRotaSuccess(title: string, text?: string) {
  Swal.fire({
    title,
    text,
    icon: "success",
    timer: 2000,
    showConfirmButton: false,
  });
}

export const fieldClass =
  "min-h-10 w-full min-w-0 rounded-lg border border-line bg-surface/40 px-3 py-2.5 text-sm text-fg placeholder:text-fg-subtle outline-none focus:border-main-color focus:ring-1 focus:ring-main-color/40 disabled:cursor-not-allowed disabled:opacity-60";
export const labelClass = "text-xs font-medium text-fg-muted";
export const primaryBtn =
  "inline-flex min-h-10 items-center justify-center gap-2 rounded-full border border-fg bg-fg px-4 py-2 text-sm font-semibold text-surface transition hover:border-main-color hover:bg-main-color hover:text-white active:scale-95 disabled:opacity-50";
export const ghostBtn =
  "inline-flex min-h-10 items-center justify-center gap-2 rounded-full border border-line px-4 py-2 text-sm font-semibold text-fg-muted transition hover:bg-hover hover:text-fg disabled:opacity-50";
