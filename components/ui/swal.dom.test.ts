// @vitest-environment jsdom
import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Swal, { type SwalOptions, type SwalResult } from "./swal";

const { act } = React as unknown as { act: (cb: () => unknown) => Promise<void> };

const popups = () => Array.from(document.querySelectorAll<HTMLElement>(".swal2-popup"));
const popup = () => popups()[0];
const button = (name: string) =>
  Array.from(popup().querySelectorAll("button")).find((b) => b.textContent === name) as HTMLButtonElement;
const input = () => popup().querySelector("input") as HTMLInputElement;
const loader = () => document.querySelector("[data-swal-loader]");
const locked = () => document.body.classList.contains("!overflow-hidden");

/** Fires and returns a spy that receives the result once settled. */
async function fire(...args: [SwalOptions] | [string, string?, any?]) {
  const settled = vi.fn<(result: SwalResult) => void>();
  await act(async () => {
    (Swal.fire as (...a: unknown[]) => Promise<SwalResult>)(...args).then(settled);
  });
  return settled;
}
const press = (key: string, target: EventTarget = document.activeElement ?? document.body, init = {}) =>
  act(async () => {
    target.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...init }));
  });
const click = (el: Element) =>
  act(async () => {
    el.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
    el.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });
const type = (text: string) =>
  act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input(), text);
    input().dispatchEvent(new Event("input", { bubbles: true }));
  });

beforeEach(() => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
});
afterEach(async () => {
  vi.useRealTimers();
  await act(async () => Swal.close());
  document.body.innerHTML = "";
});

describe("Swal results", () => {
  it("supports the positional form and resolves value true on confirm", async () => {
    const settled = await fire("Success", "Saved", "success");
    expect(popup().getAttribute("role")).toBe("dialog");
    expect(popup().textContent).toContain("Success");
    expect(popup().textContent).toContain("Saved");
    expect(popup().querySelector('[data-status="success"]')).toBeTruthy();
    await click(button("OK"));
    expect(settled).toHaveBeenCalledWith({ isConfirmed: true, isDenied: false, isDismissed: false, value: true });
    expect(popups()).toHaveLength(0);
  });

  it("reports cancel and deny", async () => {
    const options = { title: "Break?", showCancelButton: true, showDenyButton: true, denyButtonText: "Finish" };
    const cancelled = await fire(options);
    await click(button("Cancel"));
    expect(cancelled).toHaveBeenCalledWith({
      isConfirmed: false,
      isDenied: false,
      isDismissed: true,
      dismiss: "cancel",
    });
    const denied = await fire(options);
    await click(button("Finish"));
    expect(denied).toHaveBeenCalledWith({ isConfirmed: false, isDenied: true, isDismissed: false, value: false });
  });

  it("dismisses on Escape and backdrop unless they are turned off", async () => {
    const esc = await fire({ title: "a" });
    await press("Escape");
    expect(esc.mock.calls[0][0].dismiss).toBe("esc");

    const backdrop = await fire({ title: "b" });
    await click(popup().parentElement!);
    expect(backdrop.mock.calls[0][0].dismiss).toBe("backdrop");

    const stuck = await fire({ title: "c", allowEscapeKey: false, allowOutsideClick: false });
    await press("Escape");
    await click(popup().parentElement!);
    await click(popup());
    expect(stuck).not.toHaveBeenCalled();
    expect(popups()).toHaveLength(1);
  });

  it("closes itself on the timer", async () => {
    vi.useFakeTimers();
    const settled = await fire({ title: "Saved", timer: 2000, showConfirmButton: false });
    await act(async () => void vi.advanceTimersByTime(1999));
    expect(settled).not.toHaveBeenCalled();
    await act(async () => void vi.advanceTimersByTime(1));
    expect(settled.mock.calls[0][0].dismiss).toBe("timer");
  });

  it("does not let the timer of a replaced alert close the next one", async () => {
    vi.useFakeTimers();
    await fire({ title: "first", timer: 1000 });
    await fire({ title: "second" });
    await act(async () => void vi.advanceTimersByTime(5000));
    expect(popup().textContent).toContain("second");
  });
});

describe("Swal loading and replacement", () => {
  it.each(["willOpen", "didOpen"] as const)("shows the spinner instead of the confirm button from %s", async (hook) => {
    await fire({ title: "Loading", [hook]: () => Swal.showLoading() });
    expect(loader()).toBeTruthy();
    expect(popup().getAttribute("aria-busy")).toBe("true");
    expect(button("OK")).toBeUndefined();
  });

  it("settles the first promise and shows only the second alert, without the spinner", async () => {
    const first = await fire({ title: "Loading", allowOutsideClick: false, didOpen: () => Swal.showLoading() });
    const second = await fire("Success", "Done", "success");
    expect(first).toHaveBeenCalledWith({ isConfirmed: false, isDenied: false, isDismissed: true });
    expect(second).not.toHaveBeenCalled();
    expect(popups()).toHaveLength(1);
    expect(popup().textContent).toContain("Done");
    expect(loader()).toBeNull();
    expect(document.activeElement).toBe(button("OK"));
  });

  it("handles two calls in the same tick", async () => {
    const results: string[] = [];
    await act(async () => {
      Swal.fire({ title: "one", didOpen: () => Swal.showLoading() }).then(() => results.push("one"));
      Swal.fire({ title: "two" }).then(() => results.push("two"));
    });
    expect(results).toEqual(["one"]);
    expect(popup().textContent).toContain("two");
    expect(loader()).toBeNull();
  });

  it("close() settles and removes the alert", async () => {
    const settled = await fire({ title: "x" });
    await act(async () => Swal.close());
    expect(settled.mock.calls[0][0].isDismissed).toBe(true);
    expect(popups()).toHaveLength(0);
  });
});

describe("Swal input", () => {
  const options: SwalOptions = {
    title: "Delete Domain",
    input: "text",
    inputLabel: "Type delete",
    inputPlaceholder: "delete",
    showCancelButton: true,
    inputValidator: (value) => {
      if (value !== "delete") return "Please Type Correctly";
    },
  };

  it("keeps the dialog open with the validator message, then resolves the text", async () => {
    const settled = await fire(options);
    expect(document.activeElement).toBe(input());
    expect(input().placeholder).toBe("delete");
    expect(popup().querySelector("label")!.htmlFor).toBe(input().id);
    await click(button("OK"));
    expect(settled).not.toHaveBeenCalled();
    expect(popup().querySelector('[role="alert"]')!.textContent).toBe("Please Type Correctly");
    await type("delete");
    expect(popup().querySelector('[role="alert"]')).toBeNull();
    await press("Enter", input());
    expect(settled).toHaveBeenCalledWith({ isConfirmed: true, isDenied: false, isDismissed: false, value: "delete" });
  });

  it("gives no value on cancel and starts empty next time", async () => {
    const settled = await fire(options);
    await type("delete");
    await click(button("Cancel"));
    expect(settled.mock.calls[0][0].value).toBeUndefined();
    await fire(options);
    expect(input().value).toBe("");
  });
});

describe("Swal content", () => {
  it("shows title and text as plain text, and survives values that are not strings", async () => {
    await fire({ title: "<img src=x>", text: { nested: true } as any });
    expect(popup().querySelector("img")).toBeNull();
    expect(popup().textContent).toContain("<img src=x>");
  });

  it("sanitises html and footer but keeps links that open a new tab", async () => {
    await fire({
      title: "t",
      html: '<b>bold</b><img src=x onerror="alert(1)"><script>alert(1)</script>',
      footer: '<a target="_blank" href=https://a.test>open</a><a href="javascript:alert(1)">bad</a>',
    });
    expect(popup().querySelector("b")!.textContent).toBe("bold");
    expect(popup().querySelector("script")).toBeNull();
    expect(popup().innerHTML).not.toContain("onerror");
    expect(popup().innerHTML).not.toContain("javascript:");
    const link = popup().querySelector("a")!;
    expect(link.getAttribute("href")).toBe("https://a.test");
    expect(link.target).toBe("_blank");
    expect(link.rel).toContain("noopener");
  });

  it("accepts an element as html", async () => {
    const content = document.createElement("div");
    content.innerHTML = "<div>Please type this</div><strong>delete</strong>";
    await fire({ title: "t", html: content });
    expect(popup().querySelector("strong")!.textContent).toBe("delete");
  });
});

describe("Swal focus, scroll and keyboard", () => {
  it("traps Tab, locks scrolling and returns focus after a chain of alerts", async () => {
    const opener = document.createElement("button");
    document.body.appendChild(opener);
    opener.focus();
    await fire({ title: "Sure?", showCancelButton: true });
    expect(locked()).toBe(true);
    expect(document.activeElement).toBe(button("OK"));
    await press("Tab");
    expect(document.activeElement).toBe(button("Cancel"));
    await press("Tab", document.activeElement!, { shiftKey: true });
    expect(document.activeElement).toBe(button("OK"));
    await fire({ title: "Done" });
    await click(button("OK"));
    expect(document.activeElement).toBe(opener);
    expect(locked()).toBe(false);
  });

  it("does not bring back a scroll lock the page released while the alert was open", async () => {
    document.body.style.overflow = "hidden";
    await fire({ title: "Saved" });
    document.body.style.overflow = "auto";
    await click(button("OK"));
    expect(document.body.style.overflow).toBe("auto");
    expect(locked()).toBe(false);
  });

  it("hides Escape from the page underneath, even when it may not close", async () => {
    const onKey = vi.fn();
    document.addEventListener("keydown", onKey);
    await fire({ title: "Loading", allowEscapeKey: false });
    await press("Escape", document.body);
    await fire({ title: "Closable" });
    await press("Escape", document.body);
    expect(popups()).toHaveLength(0);
    expect(onKey).not.toHaveBeenCalled();
    document.removeEventListener("keydown", onKey);
  });

  it("allowEnterKey: false keeps focus and Enter off the confirm button", async () => {
    const settled = await fire({ title: "Buying", allowEnterKey: false });
    expect(document.activeElement).toBe(popup());
    await press("Enter");
    expect(settled).not.toHaveBeenCalled();
  });
});

describe("Swal toast", () => {
  it("does not block: no focus, no scroll lock, marked as a toast", async () => {
    const field = document.createElement("input");
    document.body.appendChild(field);
    field.focus();
    await fire({ toast: true, position: "top-end", icon: "error", titleText: "<b>No</b>", showConfirmButton: false, timer: 5000, timerProgressBar: true });
    expect(popup().classList.contains("swal2-toast")).toBe(true);
    expect(popup().getAttribute("role")).toBe("alert");
    expect(popup().textContent).toBe("<b>No</b>");
    expect(document.activeElement).toBe(field);
    expect(locked()).toBe(false);
  });
});
