import { describe, expect, it } from "vitest";
import { describeSpamReasons } from "./spamReasons";

describe("describeSpamReasons", () => {
  it("explains every reason code of the server, in order", () => {
    const texts = describeSpamReasons(
      [
        "dmarc_fail",
        "listed_link_host",
        "recipient_in_link",
        "no_link_to_sender",
        "no_message_id",
      ],
      "billing@openai.com",
    );
    expect(texts).toHaveLength(5);
    expect(texts[0]).toBe(
      "openai.com asks mail servers to refuse mail like this, because it failed their sender check.",
    );
    expect(texts[3]).toBe("None of its links go to openai.com.");
  });

  it("skips codes it does not know, and mail without reasons", () => {
    expect(
      describeSpamReasons(
        ["toString", "new_code", "no_message_id"],
        "a@b.example",
      ),
    ).toHaveLength(1);
    expect(describeSpamReasons(undefined, "a@b.example")).toEqual([]);
  });

  it("copes with a sender address that has no domain", () => {
    const texts = describeSpamReasons(
      ["dmarc_fail", "no_link_to_sender"],
      "nobody",
    );
    expect(texts.join(" ")).not.toContain("undefined");
  });
});
