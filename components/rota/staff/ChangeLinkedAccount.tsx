import { useState } from "react";
import Swal from "../../ui/swal";
import type { StaffListItem } from "../../../models";
import { useRelinkRotaStaffUser } from "../../../react-query/rota";
import { fieldClass, ghostBtn, showRotaError, showRotaSuccess } from "./notify";

type Props = { item: StaffListItem; onDone: () => void };

/** Rota admin only: moves the staff profile to another existing Oxyclick account. */
export default function ChangeLinkedAccount({ item, onDone }: Props) {
  const relink = useRelinkRotaStaffUser();
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const clean = email.trim();

  const onLink = async () => {
    if (!clean || busy) return;
    const res = await Swal.fire({
      title: "Change linked account?",
      text: `${item.user.name}'s rota profile will move from ${item.user.email} to ${clean}. Shifts, leave and allowance stay. They will sign in with ${clean}.`,
      icon: "question",
      showCancelButton: true,
      confirmButtonText: "Change account",
    });
    if (!res?.isConfirmed) return;
    try {
      setBusy(true);
      await relink.mutateAsync({ id: item.profile.id, email: clean });
      showRotaSuccess("Linked account changed", clean);
      onDone();
    } catch (err) {
      showRotaError(err);
    } finally {
      setBusy(false);
    }
  };

  if (!open) {
    return (
      <button
        type="button"
        className="min-h-10 self-start text-xs font-medium text-main-color hover:underline"
        onClick={() => setOpen(true)}
      >
        Change linked account
      </button>
    );
  }

  return (
    <div className="flex flex-col gap-2 rounded-lg border border-line p-3">
      <span className="text-xs text-fg-muted">
        Email of the existing Oxyclick account this person should sign in with.
      </span>
      <input
        id="staff-relink-email"
        type="email"
        aria-label="Existing account email"
        placeholder="name@oxyclick.com"
        className={fieldClass}
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        onKeyDown={(e) => {
          // Enter must not submit the surrounding staff form.
          if (e.key === "Enter") {
            e.preventDefault();
            onLink();
          }
        }}
      />
      <div className="flex gap-2">
        <button
          type="button"
          className={ghostBtn}
          disabled={!clean || busy}
          onClick={onLink}
        >
          Link account
        </button>
        <button
          type="button"
          className={ghostBtn}
          disabled={busy}
          onClick={() => {
            setOpen(false);
            setEmail("");
          }}
        >
          Cancel
        </button>
      </div>
    </div>
  );
}
