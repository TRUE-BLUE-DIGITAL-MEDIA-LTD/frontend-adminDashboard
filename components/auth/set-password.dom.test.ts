// @vitest-environment jsdom
import React from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { act } = React as unknown as { act: (cb: () => unknown) => void };
const asyncAct = act as unknown as (cb: () => Promise<void>) => Promise<void>;

const mocks = vi.hoisted(() => ({
  accept: vi.fn(async (_d: { token: string; newPassword: string }) => ({ ok: true })),
  isPending: false,
}));

vi.mock("../../react-query/rota", () => ({
  useAcceptStaffInvite: () => ({
    mutateAsync: mocks.accept,
    isPending: mocks.isPending,
  }),
}));
vi.mock("next/link", async () => {
  const R = await import("react");
  return {
    default: (p: { href: string; children?: React.ReactNode }) =>
      R.createElement("a", { href: p.href }, p.children),
  };
});
vi.mock("../common/ThemeToggle", () => ({ default: () => null }));

import SetPasswordForm from "./SetPasswordForm";
import { validateNewPassword } from "./setPassword.logic";
import { SET_PASSWORD_TOKEN_KEY } from "./setPasswordToken";

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  mocks.accept.mockClear();
  mocks.accept.mockImplementation(async () => ({ ok: true }));
  mocks.isPending = false;
  sessionStorage.clear();
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

const render = (token: string | undefined) =>
  act(() => {
    root.render(React.createElement(SetPasswordForm, { token }));
  });

const q = <T extends Element>(sel: string) =>
  document.body.querySelector(sel) as T | null;

function setValue(el: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
  act(() => {
    setter.call(el, value);
    el.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

async function submit(pw: string, confirm: string) {
  setValue(q<HTMLInputElement>("#new-password")!, pw);
  setValue(q<HTMLInputElement>("#confirm-password")!, confirm);
  await asyncAct(async () => {
    q<HTMLFormElement>("form")!.dispatchEvent(
      new Event("submit", { bubbles: true, cancelable: true }),
    );
  });
}

describe("validateNewPassword", () => {
  it("checks length then match", () => {
    expect(validateNewPassword("1234567", "1234567")).toBe("Use at least 8 characters");
    expect(validateNewPassword("a".repeat(129), "a".repeat(129))).toBe("Use at most 128 characters");
    expect(validateNewPassword("12345678", "12345679")).toBe("Passwords do not match");
    expect(validateNewPassword("12345678", "12345678")).toBeNull();
  });
});

describe("SetPasswordForm", () => {
  it("shows an incomplete-link message and no form without a token", () => {
    render(undefined);
    expect(document.body.textContent).toContain("This link is incomplete");
    expect(q("form")).toBeNull();
  });

  it("uses password inputs with new-password autocomplete", () => {
    render("tok");
    const el = q<HTMLInputElement>("#new-password")!;
    expect(el.type).toBe("password");
    expect(el.autocomplete).toBe("new-password");
    expect(q<HTMLInputElement>("#confirm-password")!.type).toBe("password");
  });

  it("blocks mismatched passwords", async () => {
    render("tok");
    await submit("password1", "password2");
    expect(document.body.textContent).toContain("Passwords do not match");
    expect(mocks.accept).not.toHaveBeenCalled();
  });

  it("blocks a 7-character password", async () => {
    render("tok");
    await submit("1234567", "1234567");
    expect(document.body.textContent).toContain("Use at least 8 characters");
    expect(mocks.accept).not.toHaveBeenCalled();
  });

  it("calls the service with the token and shows success with a sign-in link", async () => {
    render("tok-123");
    await submit("password1", "password1");
    expect(mocks.accept).toHaveBeenCalledWith({
      token: "tok-123",
      newPassword: "password1",
    });
    expect(document.body.textContent).toContain("Password set");
    expect(document.body.textContent).toContain("two-factor");
    expect(q<HTMLAnchorElement>('a[href="/auth/sign-in"]')).not.toBeNull();
    expect(q("form")).toBeNull();
  });

  it("clears the tab-scoped token after a successful password set", async () => {
    sessionStorage.setItem(SET_PASSWORD_TOKEN_KEY, "tok-123");
    render("tok-123");
    await submit("password1", "password1");
    expect(sessionStorage.getItem(SET_PASSWORD_TOKEN_KEY)).toBeNull();
  });

  it("keeps the stored token when setting the password fails", async () => {
    sessionStorage.setItem(SET_PASSWORD_TOKEN_KEY, "tok");
    mocks.accept.mockRejectedValueOnce(new Error("Network Error"));
    render("tok");
    await submit("password1", "password1");
    expect(sessionStorage.getItem(SET_PASSWORD_TOKEN_KEY)).toBe("tok");
  });

  it("shows the expired-link error with next step", async () => {
    mocks.accept.mockRejectedValueOnce({ statusCode: 400, message: "Invalid or expired link" });
    render("tok");
    await submit("password1", "password1");
    expect(document.body.textContent).toContain("Invalid or expired link");
    expect(document.body.textContent).toContain("Ask your manager to send a new invite.");
  });

  it("shows a plain message on 429", async () => {
    mocks.accept.mockRejectedValueOnce({ statusCode: 429, message: "ThrottlerException" });
    render("tok");
    await submit("password1", "password1");
    expect(document.body.textContent).toContain("Too many attempts, try again in a minute");
  });

  it("disables submit while pending", () => {
    mocks.isPending = true;
    render("tok");
    expect(q<HTMLButtonElement>('button[type="submit"]')!.disabled).toBe(true);
  });
});

describe("SetPasswordForm hardening", () => {
  it("accepts 8 and 128 characters, rejects 129", async () => {
    render("tok");
    await submit("a".repeat(129), "a".repeat(129));
    expect(mocks.accept).not.toHaveBeenCalled();
    expect(document.body.textContent).toContain("Use at most 128 characters");
    await submit("a".repeat(128), "a".repeat(128));
    expect(mocks.accept).toHaveBeenCalledTimes(1);
  });

  it("accepts exactly 8 characters", async () => {
    render("tok");
    await submit("12345678", "12345678");
    expect(mocks.accept).toHaveBeenCalledTimes(1);
  });

  it("sends the password untrimmed", async () => {
    render("tok");
    await submit("  pw  12 ", "  pw  12 ");
    expect(mocks.accept).toHaveBeenCalledWith({ token: "tok", newPassword: "  pw  12 " });
  });

  it("calls the service once for two submits in the same tick", async () => {
    mocks.accept.mockImplementation(() => new Promise(() => {}) as never);
    render("tok");
    setValue(q<HTMLInputElement>("#new-password")!, "password1");
    setValue(q<HTMLInputElement>("#confirm-password")!, "password1");
    await asyncAct(async () => {
      const f = q<HTMLFormElement>("form")!;
      f.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
      f.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    });
    expect(mocks.accept).toHaveBeenCalledTimes(1);
  });

  it("shows the first message of an array rejection", async () => {
    mocks.accept.mockRejectedValueOnce({ statusCode: 400, message: ["first problem", "second"] });
    render("tok");
    await submit("password1", "password1");
    expect(document.body.textContent).toContain("first problem");
  });

  it("shows a network failure and keeps the form usable", async () => {
    mocks.accept.mockRejectedValueOnce(new Error("Network Error"));
    render("tok");
    await submit("password1", "password1");
    expect(document.body.textContent).toContain("Network Error");
    expect(q<HTMLButtonElement>('button[type="submit"]')!.disabled).toBe(false);
    await submit("password1", "password1");
    expect(mocks.accept).toHaveBeenCalledTimes(2);
  });

  it("disables submit after an expired-link error", async () => {
    mocks.accept.mockRejectedValueOnce({ statusCode: 400, message: "Invalid or expired link" });
    render("tok");
    await submit("password1", "password1");
    expect(q<HTMLButtonElement>('button[type="submit"]')!.disabled).toBe(true);
    expect(document.body.textContent).toContain("Ask your manager to send a new invite.");
  });
});
