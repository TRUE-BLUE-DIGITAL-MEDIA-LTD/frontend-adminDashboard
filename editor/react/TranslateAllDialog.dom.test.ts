// @vitest-environment jsdom
import React from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TranslateAllDialog, type TranslateAllDialogProps } from "./TranslateAllDialog";

const { act } = React as unknown as { act: (cb: () => unknown) => Promise<void> };

let container: HTMLDivElement;
let root: Root;
const onClose = vi.fn();
const onTranslate = vi.fn<TranslateAllDialogProps["onTranslate"]>();

beforeEach(() => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  onClose.mockReset();
  onTranslate.mockReset().mockResolvedValue(undefined);
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});
afterEach(async () => {
  await act(async () => root.unmount());
  document.body.innerHTML = "";
});

const render = (props: Partial<TranslateAllDialogProps> = {}) =>
  act(async () =>
    root.render(
      React.createElement(TranslateAllDialog, {
        open: true,
        primary: "en",
        supported: ["en", "de", "fr"],
        progress: {},
        onClose,
        onTranslate,
        ...props,
      }),
    ),
  );
const text = () => document.querySelector('[role="dialog"]')?.textContent ?? "";
const row = (name: string) =>
  Array.from(document.querySelectorAll("label")).find((l) => l.textContent?.startsWith(name))!;
const input = (name: string) => row(name).querySelector("input")!;
const button = (name: RegExp) =>
  Array.from(document.querySelectorAll("button")).find((b) => name.test(b.textContent ?? ""))!;
const click = (el: HTMLElement) => act(async () => el.click());
const escape = () =>
  act(async () => {
    document.activeElement!.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }),
    );
  });
/** A run that stays open until finish() is called. */
function pendingRun() {
  let finish!: () => void;
  onTranslate.mockReturnValue(new Promise<void>((resolve) => (finish = resolve)));
  return () => act(async () => finish());
}

describe("TranslateAllDialog", () => {
  it("ticks the languages the page has when it opens, not when it was mounted", async () => {
    await render({ open: false, supported: ["en"] });
    expect(document.querySelector('[role="dialog"]')).toBeNull();
    await render();
    expect(input("German").checked).toBe(true);
    expect(input("French").checked).toBe(true);
    expect(row("English")).toBeUndefined();
  });

  it("says where to add a language when the page only has its primary one", async () => {
    await render({ supported: ["en"] });
    expect(text()).toContain("Supported languages");
    expect(document.querySelectorAll("input")).toHaveLength(0);
    expect(button(/^Translate/)).toBeUndefined();
  });

  it("translates the ticked languages with the chosen scope", async () => {
    await render();
    await click(input("French"));
    await click(input("Overwrite all"));
    await click(button(/^Translate 1 language$/));
    expect(onTranslate).toHaveBeenCalledWith({
      sourceLanguage: "en",
      targetLanguages: ["de"],
      scope: "overwrite",
    });
  });

  it("only fills missing translations unless told otherwise", async () => {
    await render();
    await click(button(/^Translate 2 languages$/));
    expect(onTranslate).toHaveBeenCalledWith(expect.objectContaining({ scope: "missing" }));
  });

  it("clears and selects every language at once", async () => {
    await render();
    await click(button(/^Clear all$/));
    expect(input("German").checked).toBe(false);
    expect(button(/^Translate$/).disabled).toBe(true);
    await click(button(/^Select all$/));
    expect(input("French").checked).toBe(true);
  });

  it("shows how far each language is and cannot be closed during a run", async () => {
    const finish = pendingRun();
    await render();
    await click(button(/^Translate 2/));
    expect(row("German").textContent).toContain("Translating");
    expect(row("French").textContent).toContain("Waiting");

    await render({ progress: { de: { processed: 12, done: true }, fr: { processed: 5 } } });
    expect(row("German").textContent).toContain("12 texts");
    expect(row("French").textContent).toContain("Translating");

    await escape();
    expect(onClose).not.toHaveBeenCalled();
    await finish();
    await escape();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("tells a language with nothing to translate from one that failed", async () => {
    await render();
    await click(button(/^Translate 2/));
    // The page reloads after a run and drops a language that failed; its error must stay.
    await render({
      supported: ["en", "de"],
      progress: {
        de: { processed: 0, done: true },
        fr: { processed: 0, failed: "Invalid JSON from translator" },
      },
    });
    expect(row("German").textContent).toContain("Nothing to translate");
    expect(row("French").textContent).toContain("Failed");
    expect(text()).toContain("Invalid JSON from translator");
  });

  it("shows why a run failed and lets the user try again", async () => {
    onTranslate.mockRejectedValue(new Error("Landing page not found"));
    await render();
    await click(button(/^Translate 2/));
    expect(document.querySelector('[role="alert"]')!.textContent).toContain("Landing page not found");
    expect(button(/^Translate 2/).disabled).toBe(false);
  });

  it("does not show the last run's results when opened again", async () => {
    await render({ progress: { de: { processed: 12, done: true } } });
    expect(row("German").textContent).toBe("German");
  });
});
