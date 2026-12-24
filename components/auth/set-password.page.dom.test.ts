// @vitest-environment jsdom
import React from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { act } = React as unknown as { act: (cb: () => unknown) => void };
const asyncAct = act as unknown as (cb: () => Promise<void>) => Promise<void>;

const mocks = vi.hoisted(() => ({
  accept: vi.fn(async (_d: unknown) => ({ ok: true })),
  replace: vi.fn(),
  search: "",
}));

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(mocks.search),
}));
vi.mock("./withAuth", () => ({ withSuspense: (Page: unknown) => Page }));
vi.mock("../../react-query/rota", () => ({
  useAcceptStaffInvite: () => ({ mutateAsync: mocks.accept, isPending: false }),
}));
vi.mock("next/link", async () => {
  const R = await import("react");
  return { default: (p: any) => R.createElement("a", { href: p.href }, p.children) };
});
vi.mock("../common/ThemeToggle", () => ({ default: () => null }));

import SetPassword from "../../app/auth/set-password/page";
import { SET_PASSWORD_TOKEN_KEY } from "./setPasswordToken";

let container: HTMLDivElement;
let root: Root;
beforeEach(() => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  mocks.accept.mockClear();
  mocks.search = "";
  vi.spyOn(window.history, "replaceState").mockImplementation((...args) => mocks.replace(...args));
  sessionStorage.clear();
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.restoreAllMocks();
});
const render = () => act(() => root.render(React.createElement(SetPassword)));
const q = (s: string) => document.body.querySelector(s) as HTMLInputElement | null;
function setValue(el: HTMLInputElement, v: string) {
  const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
  act(() => {
    set.call(el, v);
    el.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

describe("set-password page", () => {
  it("shows the incomplete-link message without a token", () => {
    mocks.search = "";
    render();
    expect(document.body.textContent).toContain(
      "This link is incomplete. Open the link from your invite email again.",
    );
    expect(q("form")).toBeNull();
    expect(mocks.replace).not.toHaveBeenCalled();
  });

  it("uses the first of repeated tokens, strips the URL once, and still submits", async () => {
    mocks.search = "token=a&token=b";
    render();
    expect(mocks.replace).toHaveBeenCalledTimes(1);
    expect(mocks.replace).toHaveBeenCalledWith(null, "", "/auth/set-password");
    // useSearchParams drops the token after replaceState; the form must keep working
    mocks.search = "";
    render();
    setValue(q("#new-password")!, "password1");
    setValue(q("#confirm-password")!, "password1");
    await asyncAct(async () => {
      q("form")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    });
    expect(mocks.accept).toHaveBeenCalledWith({ token: "a", newPassword: "password1" });
    expect(mocks.replace).toHaveBeenCalledTimes(1);
  });

  it("shows the form on first load with a dummy token and strips the query", () => {
    mocks.search = "token=dummy-invite";
    render();
    expect(q("form")).not.toBeNull();
    expect(document.body.textContent).not.toContain("This link is incomplete");
    expect(sessionStorage.getItem(SET_PASSWORD_TOKEN_KEY)).toBe("dummy-invite");
    expect(mocks.replace).toHaveBeenCalledWith(null, "", "/auth/set-password");
  });

  it("keeps the token after a remount that matches a reload of the stripped URL", () => {
    mocks.search = "token=dummy-invite";
    render();
    expect(q("form")).not.toBeNull();

    act(() => root.unmount());
    root = createRoot(container);
    mocks.search = "";
    mocks.replace.mockClear();
    render();

    expect(q("form")).not.toBeNull();
    expect(document.body.textContent).not.toContain("This link is incomplete");
    expect(mocks.replace).not.toHaveBeenCalled();
  });

  it("shows the incomplete-link message after a successful set and remount", async () => {
    mocks.search = "token=dummy-invite";
    render();
    setValue(q("#new-password")!, "password1");
    setValue(q("#confirm-password")!, "password1");
    await asyncAct(async () => {
      q("form")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    });
    expect(sessionStorage.getItem(SET_PASSWORD_TOKEN_KEY)).toBeNull();

    act(() => root.unmount());
    root = createRoot(container);
    mocks.search = "";
    render();
    expect(document.body.textContent).toContain(
      "This link is incomplete. Open the link from your invite email again.",
    );
    expect(q("form")).toBeNull();
  });
});
