import type { RotaMe, User } from "../../models";

// Client-safe (no axios/nookies/service imports): used by the layout and SSR.
export type RotaNeed = "any" | "manager" | "admin";

const PUBLIC_SITE = "https://home.oxyclick.com";
export const NO_ACCESS_PAGE = "/auth/no-rota-access";

/** pages/index.tsx getServerSideProps, for a signed-in user. */
export function indexRedirectFor(user: User): { destination: string } | null {
  if (user.TOTPenable === false) return { destination: "/auth/setup-totp" };
  if (user.role === "staff") return { destination: "/rota/me" };
  return null;
}

/** pages/auth/sign-in.tsx getServerSideProps, for a valid token. */
export function signInRedirectFor(): { destination: string } {
  return { destination: "/" };
}

/**
 * Pure access decision for a rota page. Returns where to send the viewer, or
 * null when they may stay. `me` is null when /rota/me refused them (403/404).
 *
 * A staff-role user whose profile is gone (archived) goes to the terminal
 * /auth/no-rota-access page: "/" would bounce back to /rota/me, and
 * /auth/sign-in bounces signed-in users to "/". Both loop.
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
    return { destination: user.role === "staff" ? NO_ACCESS_PAGE : "/" };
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
