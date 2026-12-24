// @vitest-environment jsdom
import React from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import CreateAccount from "../forms/accounts/createAccount";
import { ModalOverlay } from "./modalOverlay";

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
  await act(async () => root.unmount());
  document.body.innerHTML = "";
  document.body.style.overflow = "";
});

const render = (node: React.ReactNode) => act(async () => root.render(node));
const dialog = () => container.querySelector<HTMLElement>('[role="dialog"]')!;
const escape = () =>
  act(async () => {
    document.activeElement!.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
  });

it("takes focus, closes on Escape, and gives focus back", async () => {
  await render(h(ModalOverlay, { onClose, label: "Create payslip", className: "z-50" }, h("h2", null, "Other")));
  expect(dialog().getAttribute("aria-label")).toBe("Create payslip");
  expect(dialog().hasAttribute("aria-labelledby")).toBe(false);
  expect(document.activeElement).toBe(dialog());
  await escape();
  expect(onClose).toHaveBeenCalledTimes(1);
  await render(null);
  expect(document.activeElement).toBe(opener);
});

it("stays open on Escape while closing must wait", async () => {
  await render(h(ModalOverlay, { onClose, closeOnEscape: false }));
  await escape();
  expect(onClose).not.toHaveBeenCalled();
});

it("closes the Create account form like its own Close button", async () => {
  document.body.style.overflow = "hidden";
  const setTrigger = vi.fn();
  await render(h(CreateAccount, { setTriggerCreateAccount: setTrigger, accounts: {} as any }));
  expect(document.getElementById(dialog().getAttribute("aria-labelledby")!)?.textContent).toBe("Create account");
  await escape();
  expect(setTrigger).toHaveBeenCalledWith(false);
  expect(document.body.style.overflow).toBe("auto");
});
