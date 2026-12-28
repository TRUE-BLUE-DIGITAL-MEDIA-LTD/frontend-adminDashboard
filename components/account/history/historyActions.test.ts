import { describe, expect, it } from "vitest";
import { actionsWithIcons, getActionDisplay } from "./historyActions";

const iconOf = (title: string) =>
  actionsWithIcons.find((action) => action.title === title)?.icon;

describe("getActionDisplay", () => {
  it.each(actionsWithIcons.map((action) => action.title))(
    "gives %s records the same icon as the Select Action filter",
    (title) => {
      expect(getActionDisplay(`${title}.create`).icon).toBe(iconOf(title));
    },
  );

  it.each([
    ["sms-bulk.create", "green"],
    ["rota.staff.create", "green"],
    ["user.get", "blue"],
    ["rota.shift.update", "yellow"],
    ["rota.shift.delete", "red"],
  ])("colours %s %s", (action, colour) => {
    expect(getActionDisplay(action).className).toContain(`text-${colour}-`);
  });

  it.each(["sms-bulk.complete", "sms-bulk.resend", "rota.shift.publish"])(
    "does not colour %s like a delete",
    (action) => {
      expect(getActionDisplay(action).className).toBe("text-fg");
    },
  );

  it("still shows an icon for an action it does not know", () => {
    expect(getActionDisplay("something-new.create").icon).toBeTruthy();
  });
});
