import React, { useRef, useState } from "react";
import Link from "next/link";
import { Avatar, Typography } from "../ui/misc";
import { TextField } from "../ui/textField";
import { LockOutlinedIcon } from "../ui/icons";
import ThemeToggle from "../common/ThemeToggle";
import { useAcceptStaffInvite } from "../../react-query/rota";
import { rotaErrorMessage } from "../../utils/rota/format";
import { validateNewPassword } from "./setPassword.logic";
import { clearSetPasswordToken } from "./setPasswordToken";

const EXPIRED = "Invalid or expired link";
const BUTTON =
  "rounded-lg bg-blue-500 px-20 py-2 text-center font-Poppins text-lg font-semibold text-white ring-blue-200 transition duration-150 hover:bg-blue-600 hover:ring-2 disabled:animate-pulse disabled:opacity-70";

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-[100dvh] w-full items-center justify-center bg-gradient-to-b from-second-color to-supper-main-color text-fg dark:from-panel dark:to-surface">
      <div className="fixed right-4 top-4 z-50">
        <ThemeToggle compact />
      </div>
      <div className="flex w-full flex-col items-center px-4 py-16 sm:w-8/12 justify-center gap-2">
        <Avatar className="m-2 bg-main-color text-white">
          <LockOutlinedIcon />
        </Avatar>
        {children}
      </div>
    </div>
  );
}

export default function SetPasswordForm({ token }: { token: string | undefined }) {
  const accept = useAcceptStaffInvite();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [expired, setExpired] = useState(false);
  const [done, setDone] = useState(false);
  const inFlight = useRef(false);

  if (!token) {
    return (
      <Shell>
        <Typography component="h1" variant="h5">
          Set your password
        </Typography>
        <p className="text-center text-cyan-800 dark:text-icon-color">
          This link is incomplete. Open the link from your invite email again.
        </p>
      </Shell>
    );
  }

  if (done) {
    return (
      <Shell>
        <Typography component="h1" variant="h5">
          Password set
        </Typography>
        <p className="text-center text-cyan-800 dark:text-icon-color">
          You will set up two-factor sign-in next.
        </p>
        <Link href="/auth/sign-in" className={BUTTON}>
          Sign in
        </Link>
      </Shell>
    );
  }

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (inFlight.current || expired) return;
    const invalid = validateNewPassword(password, confirm);
    setError(invalid);
    setExpired(false);
    if (invalid) return;
    inFlight.current = true;
    try {
      await accept.mutateAsync({ token, newPassword: password });
      clearSetPasswordToken();
      setDone(true);
    } catch (err: unknown) {
      if ((err as { statusCode?: number } | null)?.statusCode === 429) {
        setError("Too many attempts, try again in a minute");
        return;
      }
      const message = rotaErrorMessage(err);
      if (message === EXPIRED) setExpired(true);
      setError(message);
    } finally {
      inFlight.current = false;
    }
  };

  return (
    <Shell>
      <Typography component="h1" variant="h5">
        Set your password
      </Typography>
      <form className="flex w-full max-w-sm flex-col" onSubmit={handleSubmit} noValidate>
        <TextField
          margin="normal"
          required
          fullWidth
          id="new-password"
          name="password"
          label="New password"
          type="password"
          autoComplete="new-password"
          value={password}
          onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
            setPassword(e.target.value)
          }
        />
        <TextField
          margin="normal"
          required
          fullWidth
          id="confirm-password"
          name="confirm"
          label="Confirm password"
          type="password"
          autoComplete="new-password"
          value={confirm}
          onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
            setConfirm(e.target.value)
          }
        />
        {error && (
          <p role="alert" className="mb-2 text-sm text-red-600 dark:text-red-400">
            {error}
          </p>
        )}
        {expired && (
          <p className="mb-2 text-sm text-cyan-800 dark:text-icon-color">
            Ask your manager to send a new invite.
          </p>
        )}
        <button type="submit" disabled={accept.isPending || expired} className={BUTTON}>
          {accept.isPending ? "Saving…" : "Set password"}
        </button>
      </form>
    </Shell>
  );
}
