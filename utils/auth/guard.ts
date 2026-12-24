import type { Partner, RotaMe, User } from "../../models";
import { GetUser } from "../../services/admin/user";
import { GetRotaMeService } from "../../services/rota/staff";
import { type RotaNeed, rotaRedirectFor, signInRedirectFor, staffLandingPath } from "../rota/access";

const PUBLIC_SITE = "https://home.oxyclick.com";
const SIGN_IN = "/auth/sign-in";

export type AuthUser = User & { partner: Partner };
export type AuthPageProps = { user: AuthUser };
export type RotaPageProps = AuthPageProps & { me: RotaMe | null };

/** Where a visitor without a valid session goes. */
export type SignedOutTarget =
  /** https://home.oxyclick.com, also in development. */
  | "home"
  /** /auth/sign-in in development, https://home.oxyclick.com otherwise. */
  | "home-or-dev-sign-in"
  /** /auth/sign-in everywhere. */
  | "sign-in";

export type AuthOptions = {
  /** Default "home". */
  signedOut?: SignedOutTarget;
  /** Default true: a user with TOTPenable === false goes to /auth/setup-totp. */
  requireTotp?: boolean;
  /** Return false to send this user to "/". Runs after the TOTP and staff rules. */
  canView?: (user: AuthUser) => boolean;
};
export type RotaOptions = { rota: RotaNeed };
export type GuestOptions = { guestOnly: true };

/** Same contract as getServerSideProps: props or a redirect. A throw is shown as an error with Retry. */
export type LoadResult<P> = { props: P } | { redirect: string };

export function signedOutDestination(target: SignedOutTarget): string {
  if (target === "sign-in") return SIGN_IN;
  if (target === "home-or-dev-sign-in" && process.env.NODE_ENV === "development") return SIGN_IN;
  return PUBLIC_SITE;
}

/** Any failure (401, 5xx, network) counts as signed out, as it did in getServerSideProps. */
async function lookUpUser(token: string | undefined): Promise<AuthUser | null> {
  if (!token) return null;
  try {
    return await GetUser({ access_token: token });
  } catch {
    return null;
  }
}

/** 403/404 means "signed in but no rota access" (null); anything else is a real failure. */
async function lookUpRotaMe(): Promise<RotaMe | null> {
  try {
    return await GetRotaMeService();
  } catch (err: any) {
    if ([403, 404].includes(err?.statusCode)) return null;
    throw err;
  }
}

export async function checkUser(
  token: string | undefined,
  pathname: string,
  { signedOut = "home", requireTotp = true, canView }: AuthOptions = {},
): Promise<LoadResult<AuthPageProps>> {
  const user = await lookUpUser(token);
  if (!user) return { redirect: signedOutDestination(signedOut) };
  if (requireTotp && user.TOTPenable === false) return { redirect: "/auth/setup-totp" };
  if (user.role === "staff") {
    const landing = staffLandingPath(pathname);
    if (landing) return { redirect: landing };
  }
  if (canView && !canView(user)) return { redirect: "/" };
  return { props: { user } };
}

export async function checkRota(
  token: string | undefined,
  need: RotaNeed,
): Promise<LoadResult<RotaPageProps>> {
  const user = await lookUpUser(token);
  if (!user) return { redirect: signedOutDestination("home-or-dev-sign-in") };
  const me = await lookUpRotaMe();
  const redirect = rotaRedirectFor(user, me, need);
  return redirect ? { redirect: redirect.destination } : { props: { user, me } };
}

/** Sign-in and pending: only for visitors without a valid session. */
export async function checkGuest(token: string | undefined): Promise<LoadResult<{}>> {
  const user = await lookUpUser(token);
  return user ? { redirect: signInRedirectFor().destination } : { props: {} };
}
