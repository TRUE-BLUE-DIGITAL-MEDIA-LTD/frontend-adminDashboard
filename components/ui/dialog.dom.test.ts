// @vitest-environment jsdom
import React from "react";
import { createRoot, type Root } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Dialog, DialogActions, DialogContent, DialogTitle } from "./dialog";
import Swal from "./swal";

const { act } = React as unknown as { act: (cb: () => unknown) => Promise<void> };
const h = React.createElement;

let container: HTMLDivElement;
let root: Root;
let opener: HTMLButtonElement;
const onClose = vi.fn();

beforeEach(() => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  onClose.mockReset();
  opener = document.createElement("button");
  container = document.createElement("div");
  document.body.append(opener, container);
  root = createRoot(container);
  opener.focus();
});
afterEach(async () => {
  await act(async () => {
    Swal.close();
    root.unmount();
  });
  document.body.innerHTML = "";
});

const dialogs = () => Array.from(document.querySelectorAll<HTMLElement>('[role="dialog"]'));
const locked = () => document.body.classList.contains("!overflow-hidden");
const render = (open: boolean, ...children: React.ReactNode[]) =>
  act(async () => root.render(h(Dialog, { open, onClose, fullWidth: true, maxWidth: "md" }, ...children)));
const escape = (target: EventTarget = document.activeElement!) =>
  act(async () => {
    target.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
  });

describe("Dialog", () => {
  it("renders nothing when closed or on the server", async () => {
    await render(false, "x");
    expect(dialogs()).toHaveLength(0);
    expect(renderToString(h(Dialog, { open: true }, "x"))).toBe("");
  });

  it("opens in the body, named by its title, and undoes everything on close", async () => {
    await render(
      true,
      h(DialogTitle, { key: 1 }, "Import"),
      h(DialogContent, { key: 2, dividers: true }, "body"),
      h(DialogActions, { key: 3 }, h("button", null, "Go")),
    );
    const [dialog] = dialogs();
    expect(container.contains(dialog)).toBe(false);
    expect(document.getElementById(dialog.getAttribute("aria-labelledby")!)!.textContent).toBe("Import");
    expect(dialog.contains(document.activeElement)).toBe(true);
    expect(locked()).toBe(true);
    await render(false);
    expect(document.activeElement).toBe(opener);
    expect(locked()).toBe(false);
  });

  it("uses the caller's own heading as the name, and returns focus past an autoFocus field", async () => {
    await render(true, h("h3", { key: 1 }, "Add route"), h("input", { key: 2, autoFocus: true }));
    const [dialog] = dialogs();
    expect(document.getElementById(dialog.getAttribute("aria-labelledby")!)!.textContent).toBe("Add route");
    expect(document.activeElement!.tagName).toBe("INPUT");
    await render(false);
    expect(document.activeElement).toBe(opener);
  });

  it("closes on Escape and on the backdrop, not on a drag that ends there", async () => {
    await render(true, h("p", { key: 1 }, "text"));
    await escape();
    expect(onClose).toHaveBeenLastCalledWith(expect.anything(), "escapeKeyDown");
    onClose.mockClear();
    const backdrop = dialogs()[0].parentElement!;
    const mouse = (el: Element, name: string) =>
      act(async () => void el.dispatchEvent(new MouseEvent(name, { bubbles: true })));
    await mouse(dialogs()[0], "mousedown");
    await mouse(backdrop, "click");
    expect(onClose).not.toHaveBeenCalled();
    await mouse(backdrop, "mousedown");
    await mouse(backdrop, "click");
    expect(onClose).toHaveBeenLastCalledWith(expect.anything(), "backdropClick");
  });

  it("leaves Escape to a menu open inside it", async () => {
    await render(true, h("input", { key: 1, onKeyDown: (e: React.KeyboardEvent) => e.preventDefault() }));
    await escape(dialogs()[0].querySelector("input")!);
    expect(onClose).not.toHaveBeenCalled();
  });

  it("under an alert, stays open on Escape and stays scroll-locked after it", async () => {
    await render(true, h("button", { key: 1 }, "Delete"));
    const trigger = dialogs()[0].querySelector("button")!;
    trigger.focus();
    await act(async () => void Swal.fire("Sure?"));
    await escape();
    expect(onClose).not.toHaveBeenCalled();
    expect(dialogs()).toHaveLength(1);
    expect(locked()).toBe(true);
    expect(document.activeElement).toBe(trigger);
  });
});
