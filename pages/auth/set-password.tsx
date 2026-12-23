import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/router";
import SetPasswordForm from "../../components/auth/SetPasswordForm";
import {
  readSetPasswordToken,
  writeSetPasswordToken,
} from "../../components/auth/setPasswordToken";

// Public page: no getServerSideProps, so a signed-out invitee is never redirected.
export default function SetPassword() {
  const router = useRouter();
  const raw = router.query.token;
  const fromQuery = (Array.isArray(raw) ? raw[0] : raw) || undefined;
  const [saved, setSaved] = useState<string | undefined>();
  const [resolved, setResolved] = useState(false);
  const cleaned = useRef(false);

  // Keep the token for this tab, then take it out of the address bar.
  useEffect(() => {
    if (!router.isReady) return;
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
    router.replace("/auth/set-password", undefined, { shallow: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router.isReady, fromQuery]);

  if (!router.isReady || !resolved) return null;
  return <SetPasswordForm token={saved ?? fromQuery} />;
}
