import Swal from "../../ui/swal";

const base = { toast: true, position: "top-end" as const, showConfirmButton: false };

/** Non-blocking error toast (server message). */
export function toastError(text: string) {
  Swal.fire({ ...base, icon: "error", titleText: text, timer: 5000, timerProgressBar: true });
}

/** Non-blocking info toast, e.g. "Copied 5, skipped 1". */
export function toastSuccess(text: string) {
  Swal.fire({ ...base, icon: "success", titleText: text, timer: 3500, timerProgressBar: true });
}

/** Server warnings after a save: listed, never blocking. */
export function toastWarnings(warnings: string[]) {
  if (warnings.length === 0) return;
  Swal.fire({
    ...base,
    icon: "warning",
    title: warnings.length === 1 ? "Saved with a warning" : "Saved with warnings",
    html: `<ul style="text-align:left;margin:0;padding-left:1rem">${warnings
      .map((w) => `<li>${w.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)}</li>`)
      .join("")}</ul>`,
    timer: 7000,
    timerProgressBar: true,
  });
}
