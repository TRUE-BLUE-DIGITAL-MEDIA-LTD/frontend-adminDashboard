// @vitest-environment jsdom
import React from "react";
import { createRoot, type Root } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Toast } from "./toast";

const { act } = React as unknown as { act: (cb: () => unknown) => Promise<void> };
const h = React.createElement;

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  vi.useFakeTimers();
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(async () => {
  await act(async () => root.unmount());
  document.body.innerHTML = "";
  vi.useRealTimers();
});
const wait = (ms: number) => act(async () => void vi.advanceTimersByTime(ms));

describe("Toast", () => {
  const ref = React.createRef<Toast>();
  const items = () => Array.from(document.querySelectorAll<HTMLElement>('[role="status"], [role="alert"]'));
  beforeEach(() => act(async () => root.render(h(Toast, { ref }))));

  it("stacks messages and removes each after its own life, 3 seconds by default", async () => {
    await act(async () => {
      ref.current!.show({ severity: "success", summary: "Success", detail: "Created" });
      ref.current!.show({ severity: "error", summary: "Error", detail: "Nope", life: 5000 });
    });
    expect(items().map((i) => i.textContent)).toEqual(["SuccessCreated", "ErrorNope"]);
    await wait(3000);
    expect(items().map((i) => i.textContent)).toEqual(["ErrorNope"]);
    await wait(2000);
    expect(items()).toHaveLength(0);
  });

  it("closes with its button", async () => {
    await act(async () => ref.current!.show({ summary: "Hi" }));
    await act(async () => document.querySelector<HTMLElement>('[aria-label="Close"]')!.click());
    expect(items()).toHaveLength(0);
  });

  it("renders custom content that can remove its own toast only", async () => {
    const content = (props: any) => h("button", { onClick: () => ref.current!.remove(props) }, "View");
    await act(async () => {
      ref.current!.show({ id: "1", severity: "info", life: 50000, content });
      ref.current!.show({ id: "2", severity: "info", life: 50000, summary: "Other" });
    });
    await act(async () => items()[0].querySelector("button")!.click());
    expect(items().map((i) => i.textContent)).toEqual(["Other"]);
  });

  it("renders nothing on the server", () => {
    expect(renderToString(h(Toast))).toBe("");
  });
});
