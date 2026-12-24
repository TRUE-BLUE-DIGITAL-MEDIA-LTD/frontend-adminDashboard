// @vitest-environment jsdom
import React from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { RotaJobRole, RotaLocation, StaffListItem } from "../../../models";

// react 18.3 exports `act`, but @types/react 18.2 does not declare it yet.
const { act } = React as unknown as { act: (cb: () => unknown) => void };

vi.mock("../../../react-query/rota", () => ({
  useInviteRotaStaff: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));
vi.mock("../../ui/swal", () => ({ default: { fire: vi.fn() } }));

import StaffTable from "./StaffTable";

const jobRoles = [
  { id: "r1", name: "Chef", colour: "#ff0000" },
  { id: "r2", name: "Driver", colour: "#00ff00" },
  { id: "r3", name: "Waiter", colour: "#0000ff" },
] as RotaJobRole[];
const locations = [{ id: "l1", name: "Bangkok", isArchived: false }] as RotaLocation[];

const person = (jobRoleIds: string[]) =>
  ({
    profile: {
      id: "p1", level: "employee", locationIds: ["l1"], managedLocationIds: [],
      jobRoleIds, holidayAllowanceDays: 20, isArchived: false,
    },
    user: { id: "u1", name: "Ann", email: "ann@test.com", image: "", role: "staff" },
    hasSignedIn: true,
  }) as unknown as StaffListItem;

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

const render = (item: StaffListItem) =>
  act(() => {
    root.render(
      React.createElement(StaffTable, {
        items: [item], locations, jobRoles, isAdmin: true, isLoading: false, onEdit: () => {},
      }),
    );
  });
const rolesCell = () => {
  const col = [...host.querySelectorAll("thead th")].findIndex((h) => h.textContent === "Job roles");
  return host.querySelectorAll("tbody td")[col];
};
const shown = () => [...rolesCell().querySelectorAll("li")].map((li) => li.textContent);

describe("StaffTable job roles", () => {
  it("lists every job role the person holds", () => {
    render(person(["r3", "r1"]));
    expect(shown()).toEqual(["Chef", "Waiter"]);
  });

  it("shows a newly added role after the list refreshes", () => {
    render(person(["r1"]));
    render(person(["r1", "r2"]));
    expect(shown()).toEqual(["Chef", "Driver"]);
  });

  it("shows a dash when the person has no known roles", () => {
    render(person(["gone"]));
    expect(rolesCell().textContent).toBe("–");
  });
});
