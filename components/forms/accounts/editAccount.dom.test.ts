// @vitest-environment jsdom
import React from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// react 18.3 exports `act`, but @types/react 18.2 does not declare it yet.
const { act } = React as unknown as { act: (cb: () => unknown) => void };

vi.mock("../../../services/admin/account", () => ({ EditAccountService: vi.fn() }));
vi.mock("sweetalert2", () => ({ default: { fire: vi.fn() } }));

import { accountListsRole } from "../../../data/accoutListsRoles";
import EditAccount from "./editAccount";

let host: HTMLDivElement;
let root: Root;
beforeEach(() => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  host = document.body.appendChild(document.createElement("div"));
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

const render = (role: string) =>
  act(() => {
    root.render(
      React.createElement(EditAccount, {
        selectAccount: { id: "u1", email: "a@test.com", name: "Ann", role },
        accounts: { refetch: vi.fn() },
        setTriggerEditAccount: vi.fn(),
      } as never),
    );
  });
const select = () => host.querySelector('[role="combobox"]')!;

describe("EditAccount role", () => {
  it("offers staff", () => {
    render("partner");
    act(() => {
      select().dispatchEvent(new MouseEvent("mousedown", { bubbles: true, button: 0 }));
    });
    const options = [...document.body.querySelectorAll('[role="option"]')].map((o) => o.textContent);
    expect(options).toEqual(["admin", "manager", "partner", "staff"]);
  });

  it("shows the role and the Rota note for a staff account", () => {
    render("staff");
    expect(select().textContent).toBe("staff");
    expect(host.textContent).toContain("Also add this person in Rota");
  });

  it("shows no Rota note for other roles", () => {
    render("partner");
    expect(host.textContent).not.toContain("Also add this person in Rota");
  });

  it("does not offer staff when creating an account", () => {
    expect(accountListsRole.map((r) => r.value)).not.toContain("staff");
  });
});
