import { useRouter } from "next/router";
import SetPasswordForm from "../../components/auth/SetPasswordForm";

// Public page: no getServerSideProps, so a signed-out invitee is never redirected.
export default function SetPassword() {
  const router = useRouter();
  if (!router.isReady) return null;
  const raw = router.query.token;
  const token = Array.isArray(raw) ? raw[0] : raw;
  return <SetPasswordForm token={token || undefined} />;
}
