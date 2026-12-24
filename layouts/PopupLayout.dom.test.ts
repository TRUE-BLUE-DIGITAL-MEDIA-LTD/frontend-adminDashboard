// @vitest-environment jsdom
import React from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Swal from "../components/ui/swal";
import PopupLayout from "./PopupLayout";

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

type Props = Omit<React.ComponentProps<typeof PopupLayout>, "children" | "onClose">;
const popup = (props: Props, ...children: React.ReactNode[]) =>
  h(PopupLayout, { onClose, ...props, children: h("div", null, ...children) });
const render = (node: React.ReactNode) => act(async () => root.render(node));
const dialog = () => container.querySelector<HTMLElement>('[role="dialog"]')!;
const nameOf = (el: HTMLElement) => document.getElementById(el.getAttribute("aria-labelledby")!)?.textContent;
const press = (key: string) =>
  act(async () => {
    document.activeElement!.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
  });

describe("PopupLayout", () => {
  it("is a modal dialog named by its title, takes focus, and gives it back", async () => {
    await render(popup({ title: "Add leave" }));
    expect(dialog().getAttribute("aria-modal")).toBe("true");
    expect(nameOf(dialog())).toBe("Add leave");
    expect(dialog().contains(document.activeElement)).toBe(true);
    await render(null);
    expect(document.activeElement).toBe(opener);
    expect(document.body.classList.contains("!overflow-hidden")).toBe(false);
  });

  it("without the shell, is named by the caller's heading or by label", async () => {
    await render(popup({}, h("h1", { key: 1 }, "Report SIM Issue")));
    expect(nameOf(dialog())).toBe("Report SIM Issue");
    await render(null);
    await render(popup({ label: "Phone number details" }, "x"));
    expect(dialog().getAttribute("aria-label")).toBe("Phone number details");
  });

  it("closes on Escape, unless closeOnEscape is false", async () => {
    await render(popup({ title: "T", closeOnEscape: false }));
    await press("Escape");
    expect(onClose).not.toHaveBeenCalled();
    await render(popup({ title: "T" }));
    await press("Escape");
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("leaves Escape to a menu open inside it and to an alert on top", async () => {
    await render(popup({ title: "T" }, h("input", { key: 1, onKeyDown: (e: React.KeyboardEvent) => e.preventDefault() })));
    container.querySelector("input")!.focus();
    await press("Escape");
    expect(onClose).not.toHaveBeenCalled();
    await act(async () => void Swal.fire("Sure?"));
    await press("Escape");
    expect(document.querySelector(".swal2-popup")).toBeNull();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("closes only the top one of two", async () => {
    const outer = vi.fn();
    const both = (inner: boolean) =>
      h(React.Fragment, null, h(PopupLayout, { title: "Outer", onClose: outer, children: "a" }), inner && popup({ title: "Inner" }));
    await render(both(false));
    await render(both(true));
    await press("Escape");
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(outer).not.toHaveBeenCalled();
    await render(both(false));
    expect(document.body.classList.contains("!overflow-hidden")).toBe(true);
  });

  it("keeps Tab inside", async () => {
    await render(popup({ title: "T" }, h("button", { key: 1, id: "last" }, "Save")));
    container.querySelector<HTMLElement>("#last")!.focus();
    await press("Tab");
    expect(document.activeElement!.getAttribute("aria-label")).toBe("Close");
  });
});
