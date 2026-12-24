// @vitest-environment jsdom
// Impersonation must save the original token only once the switch has worked.
import { destroyCookie, parseCookies, setCookie } from "nookies";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ signInAs: vi.fn() }));

vi.mock("../../ui/swal", () => ({ default: { fire: vi.fn(), showLoading: vi.fn() } }));
vi.mock("../../../services/admin/account", () => ({}));
vi.mock("../../../services/admin/user", () => ({ SignInAsAnoterUserService: mocks.signInAs }));

import { handleSignInAsAnotherUser } from "./accountActions";

beforeEach(() => {
  vi.spyOn(console, "log").mockImplementation(() => {});
  // jsdom cannot reload; it reports that through console.error.
  vi.spyOn(console, "error").mockImplementation(() => {});
  destroyCookie(null, "impersonate_access_token", { path: "/" });
  setCookie(null, "access_token", "admin", { path: "/" });
});
afterEach(() => vi.restoreAllMocks());

it("saves the original token when the switch works", async () => {
  mocks.signInAs.mockResolvedValueOnce({ access_token: "other-user", user: { name: "Ann" } });
  await handleSignInAsAnotherUser({ email: "ann@example.com" });
  expect(parseCookies()).toMatchObject({
    access_token: "other-user",
    impersonate_access_token: "admin",
  });
});

it("changes no cookies when the switch fails", async () => {
  mocks.signInAs.mockRejectedValueOnce(new Error("no"));
  await handleSignInAsAnotherUser({ email: "ann@example.com" });
  expect(parseCookies().access_token).toBe("admin");
  expect(parseCookies().impersonate_access_token).toBeUndefined();
});
