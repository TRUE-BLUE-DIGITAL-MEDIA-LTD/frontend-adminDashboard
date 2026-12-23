// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const USER = { id: "u1", name: "Ann", email: "ann@x.test", role: "user" as const, provider: "email" as const };
const OTHER = { ...USER, id: "u2", name: "Bob", email: "bob@x.test" };

let tawk: typeof import("./tawk");

const scripts = () => Array.from(document.querySelectorAll<HTMLScriptElement>("script"));
const api = () => (window as any).Tawk_API;
/** What the real widget does once it has arrived. */
function arrive() {
  const calls = {
    showWidget: vi.fn(), hideWidget: vi.fn(), maximize: vi.fn(), setAttributes: vi.fn(),
    endChat: vi.fn(), shutdown: vi.fn(), start: vi.fn(() => api().onLoad()),
  };
  Object.assign(api(), calls);
  api().onLoad();
  return calls;
}
async function opened(user = USER) {
  const done = tawk.openDeveloperChat(user);
  const calls = arrive();
  await done;
  return calls;
}

beforeEach(async () => {
  vi.resetModules();
  document.body.innerHTML = "";
  localStorage.clear();
  delete (window as any).Tawk_API;
  delete (window as any).$_Tawk;
  tawk = await import("./tawk");
});
afterEach(() => {
  vi.useRealTimers();
});

describe("developer chat", () => {
  it("loads nothing until asked", () => {
    tawk.syncDeveloperChatUser("u1");
    expect(scripts()).toHaveLength(0);
    expect(api()).toBeUndefined();
  });

  it("injects the embed once, sets the visitor and maximizes", async () => {
    const done = tawk.openDeveloperChat(USER);
    const again = tawk.openDeveloperChat(USER);
    expect(scripts().map((s) => s.src)).toEqual(["https://embed.tawk.to/65547c8d958be55aeaafc283/1hf90d2im"]);
    const calls = arrive();
    await Promise.all([done, again]);
    expect(calls.setAttributes.mock.calls[0][0]).toEqual({
      name: "Ann ", email: "ann@x.test", userid: "u1", phone: "user", provider: "email",
    });
    expect(calls.maximize).toHaveBeenCalled();
    await tawk.openDeveloperChat(USER);
    expect(scripts()).toHaveLength(1);
  });

  it("hides the widget again when minimized", async () => {
    const calls = await opened();
    calls.hideWidget.mockClear();
    api().onChatMinimized();
    expect(calls.hideWidget).toHaveBeenCalledTimes(1);
  });

  it("rejects when the script is blocked, and a retry works", async () => {
    const done = tawk.openDeveloperChat(USER);
    scripts()[0].onerror!(new Event("error"));
    await expect(done).rejects.toThrow("could not be loaded");
    expect(scripts()).toHaveLength(0);
    await opened();
    expect(scripts()).toHaveLength(1);
  });

  it("rejects when the widget never arrives", async () => {
    vi.useFakeTimers();
    const done = expect(tawk.openDeveloperChat(USER)).rejects.toThrow("could not be loaded");
    await vi.advanceTimersByTimeAsync(15000);
    await done;
    expect(scripts()).toHaveLength(0);
  });

  it("ends the chat and forgets the visitor on sign out", async () => {
    const calls = await opened();
    localStorage.setItem("twk_token_x", "1");
    document.cookie = "twk_uuid_x=abc; path=/";
    document.cookie = "access_token=keep; path=/";
    expect(tawk.endDeveloperChat()).toBe(true);
    expect(calls.endChat).toHaveBeenCalled();
    expect(calls.shutdown).toHaveBeenCalled();
    expect(localStorage.getItem("twk_token_x")).toBeNull();
    expect(document.cookie).toBe("access_token=keep");
  });

  it("does not show the chat if the user signs out while it is loading", async () => {
    const done = tawk.openDeveloperChat(USER);
    tawk.endDeveloperChat();
    const calls = arrive();
    await done;
    expect(calls.maximize).not.toHaveBeenCalled();
    expect(calls.setAttributes).not.toHaveBeenCalled();
  });

  it("starts a fresh visitor for the next user", async () => {
    const calls = await opened();
    localStorage.setItem("twk_token_x", "1");
    tawk.syncDeveloperChatUser("u2");
    expect(calls.endChat).toHaveBeenCalled();
    expect(localStorage.getItem("twk_token_x")).toBeNull();
    await tawk.openDeveloperChat(OTHER);
    expect(calls.start).toHaveBeenCalledWith({ showWidget: false });
    expect(calls.setAttributes.mock.lastCall![0].userid).toBe("u2");
    expect(scripts()).toHaveLength(1);
  });

  it("forgets another user's stored visitor left by an earlier page load", async () => {
    localStorage.setItem("oxy-chat-owner", "u2");
    localStorage.setItem("twk_token_x", "1");
    await opened();
    expect(localStorage.getItem("twk_token_x")).toBeNull();
  });
});
