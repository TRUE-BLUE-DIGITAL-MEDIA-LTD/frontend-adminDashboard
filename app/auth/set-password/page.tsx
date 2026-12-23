"use client";

import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import SetPasswordForm from "../../../components/auth/SetPasswordForm";
import {
  readSetPasswordToken,
  writeSetPasswordToken,
} from "../../../components/auth/setPasswordToken";
import { withSuspense } from "../../../components/auth/withAuth";

// Public page: no guard, so a signed-out invitee is never redirected.
function SetPassword() {
  const fromQuery = useSearchParams()?.get("token") || undefined;
  const [saved, setSaved] = useState<string | undefined>();
  const [resolved, setResolved] = useState(false);
  const cleaned = useRef(false);

  // Keep the token for this tab, then take it out of the address bar.
  useEffect(() => {
    const token = fromQuery || readSetPasswordToken();
    if (token) {
      writeSetPasswordToken(token);
      setSaved(token);
    } else {
      setSaved(undefined);
    }
    setResolved(true);
    if (!fromQuery || cleaned.current) return;
    cleaned.current = true;
    // Changes the address only: no navigation and no scroll.
    window.history.replaceState(null, "", "/auth/set-password");
  }, [fromQuery]);

  if (!resolved) return null;
  return <SetPasswordForm token={saved ?? fromQuery} />;
}

export default withSuspense(SetPassword);
