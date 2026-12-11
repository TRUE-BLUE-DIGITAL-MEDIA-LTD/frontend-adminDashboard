import { describe, expect, it } from "vitest";
import type { RotaMe, User } from "../../models";
import {
  indexRedirectFor,
  rotaRedirectFor,
  signInRedirectFor,
  staffLandingPath,
} from "./access";

const user = (over: Partial<User> = {}) =>
  ({ role: "partner", TOTPenable: true, ...over }) as User;
const me = (over: Partial<RotaMe> = {}) =>
  ({
    profile: { id: "p1" },
    isRotaAdmin: false,
    level: "employee",
    locations: [],
    jobRoles: [],
    ...over,
  }) as unknown as RotaMe;

describe("rotaRedirectFor", () => {
  it("sends a missing user to the public site", () => {
    expect(rotaRedirectFor(null, null, "any")).toEqual({
      destination: "https://home.oxyclick.com",
    });
  });
  it("sends TOTP-off users to setup", () => {
    expect(
      rotaRedirectFor(user({ TOTPenable: false }), me(), "any"),
    ).toEqual({ destination: "/auth/setup-totp" });
    expect(
      rotaRedirectFor(user({ role: "staff", TOTPenable: false }), null, "any"),
    ).toEqual({ destination: "/auth/setup-totp" });
  });
  it("sends a non-admin without profile to /", () => {
    expect(rotaRedirectFor(user(), null, "any")).toEqual({ destination: "/" });
  });
  it("sends a staff user without an active profile to the terminal page", () => {
    expect(rotaRedirectFor(user({ role: "staff" }), null, "any")).toEqual({
      destination: "/auth/no-rota-access",
    });
  });
  it("lets an employee into 'any' pages", () => {
    expect(rotaRedirectFor(user(), me(), "any")).toBeNull();
  });
  it("sends an employee away from manager pages to /rota/me", () => {
    expect(rotaRedirectFor(user(), me(), "manager")).toEqual({
      destination: "/rota/me",
    });
  });
  it("lets rota managers into manager pages but not admin pages", () => {
    const m = me({ level: "manager" });
    expect(rotaRedirectFor(user(), m, "manager")).toBeNull();
    expect(rotaRedirectFor(user(), m, "admin")).toEqual({
      destination: "/rota",
    });
  });
  it("lets rota admins into everything", () => {
    const m = me({ level: "admin", isRotaAdmin: true });
    expect(rotaRedirectFor(user(), m, "admin")).toBeNull();
    expect(rotaRedirectFor(user(), m, "manager")).toBeNull();
  });
  it("lets an Oxyclick admin without profile pass every need", () => {
    const a = user({ role: "admin" });
    expect(rotaRedirectFor(a, null, "admin")).toBeNull();
    expect(rotaRedirectFor(a, null, "manager")).toBeNull();
    expect(
      rotaRedirectFor(a, me({ profile: null, level: "admin", isRotaAdmin: true }), "admin"),
    ).toBeNull();
  });
});

describe("staffLandingPath", () => {
  it("redirects non-rota pages", () => {
    expect(staffLandingPath("/domain")).toBe("/rota/me");
    expect(staffLandingPath("/")).toBe("/rota/me");
    expect(staffLandingPath("/rotary")).toBe("/rota/me");
  });
  it("allows rota, auth and account pages", () => {
    expect(staffLandingPath("/rota")).toBeNull();
    expect(staffLandingPath("/rota/leave")).toBeNull();
    expect(staffLandingPath("/auth/setup-totp")).toBeNull();
    expect(staffLandingPath("/auth/no-rota-access")).toBeNull();
    expect(staffLandingPath("/account-setting")).toBeNull();
    expect(staffLandingPath("/account-setting/security")).toBeNull();
  });
});

// Models the redirect rules of the real pages so a loop is caught here:
//  "/"           pages/index.tsx getServerSideProps  -> indexRedirectFor
//  /auth/sign-in pages/auth/sign-in.tsx getServerSideProps -> signInRedirectFor
//  /rota/me      getRotaServerSideProps('any')       -> rotaRedirectFor
// /auth/no-rota-access and /auth/setup-totp render without redirecting.
describe("no redirect cycles for a staff user without a profile", () => {
  const follow = (start: string, u: User) => {
    let at = start;
    for (let hop = 0; hop <= 5; hop++) {
      let next: string | null = null;
      if (at === "/") next = indexRedirectFor(u)?.destination ?? null;
      else if (at === "/auth/sign-in") next = signInRedirectFor().destination;
      else if (at === "/rota/me")
        next = rotaRedirectFor(u, null, "any")?.destination ?? null;
      if (next === null) return at; // renders
      at = next;
    }
    return null;
  };
  for (const start of ["/", "/rota/me", "/auth/sign-in"]) {
    it(`from ${start}`, () => {
      expect(follow(start, user({ role: "staff" }))).toBe("/auth/no-rota-access");
    });
  }
  it("staff with TOTP off settles on setup-totp", () => {
    const u = user({ role: "staff", TOTPenable: false });
    expect(follow("/rota/me", u)).toBe("/auth/setup-totp");
  });
});
