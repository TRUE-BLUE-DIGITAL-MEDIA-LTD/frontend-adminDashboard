// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { InputLabel, MenuItem, OutlinedInput, Select } from "./select";

const { act } = React as unknown as { act: (cb: () => unknown) => void };
const h = React.createElement;

it("exports the whole MUI Select family, and Select reports e.target.value", () => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  const host = document.body.appendChild(document.createElement("div"));
  const root = createRoot(host);
  const onChange = vi.fn((e: { target: { value: string } }) => e.target.value);
  act(() =>
    root.render(
      h(
        "div",
        null,
        h(InputLabel, null, "Status"),
        h(OutlinedInput, { name: "password" }),
        h(
          Select<string>,
          { value: "a", size: "small", onChange },
          ["a", "b"].map((v) => h(MenuItem, { key: v, value: v }, v.toUpperCase())),
        ),
      ),
    ),
  );
  const select = host.querySelector("select")!;
  expect(select.selectedOptions[0].textContent).toBe("A");
  act(() => {
    select.value = "b";
    select.dispatchEvent(new Event("change", { bubbles: true }));
  });
  expect(onChange.mock.results[0].value).toBe("b");
  act(() => root.unmount());
  host.remove();
});
