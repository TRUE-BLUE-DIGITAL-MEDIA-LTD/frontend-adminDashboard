// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import React from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const act = (React as any).act as (cb: () => unknown) => Promise<void>;

const mocks = vi.hoisted(() => ({
  token: "t" as string | undefined,
  pathname: "/",
  search: "",
  getUser: vi.fn(),
  getMe: vi.fn(),
  replace: vi.fn(),
  leave: vi.fn(),
}));

vi.mock("nookies", () => ({ parseCookies: () => (mocks.token ? { access_token: mocks.token } : {}) }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: mocks.replace }),
  usePathname: () => mocks.pathname,
  useParams: () => ({ id: "7" }),
  useSearchParams: () => new URLSearchParams(mocks.search),
}));
vi.mock("../../services/admin/user", () => ({ GetUser: mocks.getUser }));
vi.mock("../../services/rota/staff", () => ({ GetRotaMeService: mocks.getMe }));

import { indexRedirectFor } from "../../utils/rota/access";
import withAuth, { withLoader } from "./withAuth";

const HOME = "https://home.oxyclick.com";
const user = (over: object = {}) => ({ id: "u1", role: "partner", TOTPenable: true, partner: {}, ...over });
const employee = { profile: { id: "p1" }, isRotaAdmin: false, level: "employee", locations: [], jobRoles: [] };

let seen: any[];
const Page = (props: any) => {
  seen.push(props);
  return React.createElement("main", null, "secret");
};

let host: HTMLDivElement;
let root: Root;
let queryClient: QueryClient;

beforeEach(() => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  vi.spyOn(console, "log").mockImplementation(() => {});
  vi.stubGlobal("location", { replace: mocks.leave });
  Object.assign(mocks, { token: "t", pathname: "/", search: "" });
  mocks.getUser.mockReset().mockResolvedValue(user());
  mocks.getMe.mockReset().mockResolvedValue(employee);
  mocks.replace.mockReset();
  mocks.leave.mockReset();
  seen = [];
  queryClient = new QueryClient();
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const render = (Guarded: React.ComponentType) =>
  act(async () =>
    root.render(React.createElement(QueryClientProvider, { client: queryClient }, React.createElement(Guarded))),
  );
const loading = () => host.querySelector('[aria-label="Loading"]') !== null;
const expectBlocked = () => {
  expect(seen).toEqual([]);
  expect(loading()).toBe(true);
};
const expectRedirect = (to: string) => {
  expectBlocked();
  const [used, unused] = to.startsWith("http") ? [mocks.leave, mocks.replace] : [mocks.replace, mocks.leave];
  expect(used.mock.calls).toEqual([[to]]);
  expect(unused).not.toHaveBeenCalled();
};

describe("withAuth — signed-in pages", () => {
  it("shows only the loader until the user is verified, then passes user", async () => {
    let answer!: (u: unknown) => void;
    mocks.getUser.mockReturnValue(new Promise((r) => (answer = r)));
    await render(withAuth(Page));
    expectBlocked();
    await act(async () => answer(user()));
    expect(host.textContent).toBe("secret");
    expect(seen[0]).toEqual({ user: user() });
    expect(mocks.getUser).toHaveBeenCalledTimes(1);
    expect(queryClient.getQueryData(["user"])).toEqual(user());
  });

  it("sends a visitor without a token to the public site without asking the API", async () => {
    mocks.token = undefined;
    await render(withAuth(Page));
    expectRedirect(HOME);
    expect(mocks.getUser).not.toHaveBeenCalled();
  });

  it("treats any lookup failure as signed out", async () => {
    mocks.getUser.mockRejectedValue(new TypeError("network"));
    await render(withAuth(Page));
    expectRedirect(HOME);
  });

  it.each([
    ["development", "home", HOME],
    ["development", "home-or-dev-sign-in", "/auth/sign-in"],
    ["production", "home-or-dev-sign-in", HOME],
    ["production", "sign-in", "/auth/sign-in"],
  ] as const)("in %s, signedOut %s goes to %s", async (env, signedOut, to) => {
    vi.stubEnv("NODE_ENV", env);
    mocks.token = undefined;
    await render(withAuth(Page, { signedOut }));
    expectRedirect(to);
  });

  it("sends TOTP-off users to setup, unless the page opts out", async () => {
    mocks.getUser.mockResolvedValue(user({ TOTPenable: false }));
    await render(withAuth(Page));
    expectRedirect("/auth/setup-totp");
    mocks.pathname = "/auth/setup-totp";
    await render(withAuth(Page, { requireTotp: false }));
    expect(host.textContent).toBe("secret");
  });

  it("sends staff to /rota/me, except on pages open to them", async () => {
    mocks.getUser.mockResolvedValue(user({ role: "staff" }));
    mocks.pathname = "/domain";
    await render(withAuth(Page));
    expectRedirect("/rota/me");
    mocks.pathname = "/account-setting";
    await render(withAuth(Page));
    expect(host.textContent).toBe("secret");
  });

  it("applies the page's role rule", async () => {
    const options = { canView: (u: any) => u.role === "admin" };
    await render(withAuth(Page, options));
    expectRedirect("/");
    mocks.getUser.mockResolvedValue(user({ role: "admin" }));
    await render(withAuth(Page, options));
    expect(host.textContent).toBe("secret");
  });

  // access.test.ts models "/" with indexRedirectFor when it looks for redirect loops.
  it.each([{}, { role: "staff" }, { TOTPenable: false }, { role: "staff", TOTPenable: false }])(
    "on / agrees with indexRedirectFor for %o",
    async (over) => {
      mocks.getUser.mockResolvedValue(user(over));
      await render(withAuth(Page));
      const expected = indexRedirectFor(user(over) as any);
      expect(mocks.replace.mock.calls).toEqual(expected ? [[expected.destination]] : []);
    },
  );
});

describe("withAuth — rota pages", () => {
  it("passes user and me, and shares both with the page's queries", async () => {
    await render(withAuth(Page, { rota: "any" }));
    expect(seen[0]).toEqual({ user: user(), me: employee });
    expect(queryClient.getQueryData(["rota", "me"])).toEqual(employee);
  });

  it.each([403, 404])("%i means no rota access", async (statusCode) => {
    mocks.getMe.mockRejectedValue({ statusCode });
    await render(withAuth(Page, { rota: "any" }));
    expectRedirect("/");
  });

  it("sends staff without a profile to the terminal page and lets an admin in with me = null", async () => {
    mocks.getMe.mockRejectedValue({ statusCode: 403 });
    mocks.getUser.mockResolvedValue(user({ role: "staff" }));
    await render(withAuth(Page, { rota: "any" }));
    expectRedirect("/auth/no-rota-access");
    mocks.getUser.mockResolvedValue(user({ role: "admin" }));
    await render(withAuth(Page, { rota: "manager" }));
    expect(seen[0].me).toBeNull();
  });

  it("sends an employee away from a manager page", async () => {
    await render(withAuth(Page, { rota: "manager" }));
    expectRedirect("/rota/me");
  });

  it.each([{ statusCode: 500 }, new Error("Network Error")])("shows an error with Retry on %o", async (err) => {
    mocks.getMe.mockRejectedValueOnce(err);
    await render(withAuth(Page, { rota: "any" }));
    expect(host.querySelector('[role="alert"]')).not.toBeNull();
    expect(seen).toEqual([]);
    expect(mocks.replace).not.toHaveBeenCalled();
    await act(async () => host.querySelector("button")!.click());
    expect(host.textContent).toBe("secret");
  });
});

describe("withAuth — guest pages", () => {
  it("shows the page without a valid session and sends signed-in users to /", async () => {
    mocks.getUser.mockRejectedValue({ statusCode: 401 });
    await render(withAuth(Page, { guestOnly: true }));
    expect(host.textContent).toBe("secret");
    seen = [];
    mocks.getUser.mockResolvedValue(user());
    await render(withAuth(Page, { guestOnly: true }));
    expectRedirect("/");
  });
});

describe("withLoader", () => {
  it("gives the loader the token, route params and query, and does not reload on a query change", async () => {
    mocks.search = "a=1&a=2";
    const load = vi.fn(async (ctx: any) => ({ props: { id: ctx.params.id, a: ctx.searchParams.getAll("a"), t: ctx.token } }));
    const Guarded = withLoader(Page, load);
    await render(Guarded);
    expect(seen[0]).toEqual({ id: "7", a: ["1", "2"], t: "t" });
    mocks.search = "a=3";
    await render(Guarded);
    expect(load).toHaveBeenCalledTimes(1);
  });
});
