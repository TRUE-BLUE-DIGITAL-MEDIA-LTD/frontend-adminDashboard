import axios from "axios";
import type { GetServerSideProps } from "next";
import { parseCookies } from "nookies";
import type { RotaMe, User } from "../../models";
import { GetUser } from "../../services/admin/user";

export type RotaNeed = "any" | "manager" | "admin";

const PUBLIC_SITE = "https://home.oxyclick.com";

/**
 * Pure access decision for a rota page. Returns where to send the viewer, or
 * null when they may stay. `me` is null when /rota/me refused them (403/404).
 *
 * A staff-role user whose profile is gone (archived) goes to /auth/sign-in:
 * sending them to "/" would bounce back to /rota/me and loop.
 */
export function rotaRedirectFor(
  user: User | null,
  me: RotaMe | null,
  need: RotaNeed,
): { destination: string } | null {
  if (!user) return { destination: PUBLIC_SITE };
  if (user.TOTPenable === false) return { destination: "/auth/setup-totp" };

  const isOxyAdmin = user.role === "admin";
  if (!me && !isOxyAdmin) {
    return { destination: user.role === "staff" ? "/auth/sign-in" : "/" };
  }

  const isRotaAdmin = isOxyAdmin || !!me?.isRotaAdmin || me?.level === "admin";
  const isRotaManager = isRotaAdmin || me?.level === "manager";

  if (need === "admin" && !isRotaAdmin) return { destination: "/rota" };
  if (need === "manager" && !isRotaManager) return { destination: "/rota/me" };
  return null;
}

/** For role "staff": where to go from `pathname`, or null if it is allowed. */
export function staffLandingPath(pathname: string): string | null {
  const allowed = ["/rota", "/auth", "/account-setting"];
  const ok = allowed.some((p) => pathname === p || pathname.startsWith(`${p}/`));
  return ok ? null : "/rota/me";
}

async function fetchRotaMe(accessToken: string): Promise<RotaMe | null> {
  try {
    const res = await axios.get(`${process.env.NEXT_PUBLIC_SERVER_URL}/rota/me`, {
      headers: { Authorization: "Bearer " + accessToken },
    });
    return res.data;
  } catch {
    return null; // 403/404: signed in but no rota access
  }
}

export const getRotaServerSideProps =
  (need: RotaNeed): GetServerSideProps =>
  async (context) => {
    const accessToken = parseCookies(context).access_token;
    let user: User | null = null;
    try {
      user = accessToken ? await GetUser({ access_token: accessToken }) : null;
    } catch {
      user = null;
    }
    if (!user) {
      return {
        redirect: {
          permanent: false,
          destination:
            process.env.NODE_ENV === "development" ? "/auth/sign-in" : PUBLIC_SITE,
        },
      };
    }
    const me = await fetchRotaMe(accessToken);
    const redirect = rotaRedirectFor(user, me, need);
    if (redirect) return { redirect: { permanent: false, ...redirect } };
    return { props: { user, me } };
  };
