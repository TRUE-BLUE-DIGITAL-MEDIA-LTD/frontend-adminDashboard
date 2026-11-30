import { describe, expect, it } from "vitest";
import {
  blankOf,
  fieldKind,
  humanize,
  imagePreviewUrl,
  moveItem,
  publishState,
  setIn,
  summarize,
} from "./fields";

describe("fieldKind", () => {
  it("detects images from the default or the current value", () => {
    expect(fieldKind("/images/logo.webp", "")).toBe("image");
    expect(fieldKind("/images/a.JPG?v=2", "anything")).toBe("image");
    expect(fieldKind("", "https://cdn.test/x/photo.png")).toBe("image");
  });

  it("gives long or multi-line text a text area", () => {
    expect(fieldKind("x".repeat(81), "")).toBe("longText");
    expect(fieldKind("Convert *more*\nwith pages", "")).toBe("longText");
    expect(fieldKind("Short", "now it has\ntwo lines")).toBe("longText");
  });

  it("uses a single-line input otherwise", () => {
    expect(fieldKind("Start Building", "Go")).toBe("text");
    expect(fieldKind("/about", "/contact")).toBe("text");
  });
});

describe("humanize", () => {
  it("turns keys into labels", () => {
    expect(humanize("heroTitle")).toBe("Hero title");
    expect(humanize("seoTitle")).toBe("SEO title");
    expect(humanize("signUpUrl")).toBe("Sign up URL");
    expect(humanize("site")).toBe("Site");
    expect(humanize("practiceAreas")).toBe("Practice areas");
  });
});

describe("blankOf", () => {
  it("empties text and lists but keeps the keys", () => {
    expect(blankOf({ title: "A", body: ["x"], meta: { by: "me" } })).toEqual({
      title: "",
      body: [],
      meta: { by: "" },
    });
  });
});

describe("setIn", () => {
  it("replaces a nested value without mutating the original", () => {
    const root = { home: { items: [{ label: "A" }, { label: "B" }] }, x: 1 };
    const next = setIn(root, ["home", "items", 1, "label"], "C");
    expect(next).toEqual({
      home: { items: [{ label: "A" }, { label: "C" }] },
      x: 1,
    });
    expect(root.home.items[1].label).toBe("B");
    expect(next.home.items[0]).toBe(root.home.items[0]);
  });

  it("replaces the root for an empty path", () => {
    expect(setIn({ a: 1 }, [], { b: 2 })).toEqual({ b: 2 });
  });
});

describe("moveItem", () => {
  it("moves an item and leaves out-of-range moves alone", () => {
    const list = ["a", "b", "c"];
    expect(moveItem(list, 0, 1)).toEqual(["b", "a", "c"]);
    expect(moveItem(list, 2, 0)).toEqual(["c", "a", "b"]);
    expect(moveItem(list, 0, -1)).toBe(list);
    expect(moveItem(list, 2, 3)).toBe(list);
  });
});

describe("summarize", () => {
  it("uses the first non-empty text, skipping image paths", () => {
    expect(summarize({ image: "/images/a.png", name: "", role: "CEO" })).toBe(
      "CEO",
    );
    expect(summarize("plain")).toBe("plain");
    expect(summarize({ body: ["first line", "second"] })).toBe("first line");
    expect(summarize({ a: "" })).toBe("");
  });

  it("shortens long text", () => {
    expect(summarize("x".repeat(100), 10)).toBe("x".repeat(9) + "…");
  });
});

describe("imagePreviewUrl", () => {
  it("resolves site paths against the live site and keeps absolute URLs", () => {
    expect(imagePreviewUrl("/images/a.png", "https://site.test/")).toBe(
      "https://site.test/images/a.png",
    );
    expect(imagePreviewUrl("images/a.png", "https://site.test")).toBe(
      "https://site.test/images/a.png",
    );
    expect(imagePreviewUrl("https://cdn.test/a.png", "https://site.test")).toBe(
      "https://cdn.test/a.png",
    );
    expect(imagePreviewUrl("", "https://site.test")).toBe("");
  });
});

describe("publishState", () => {
  const savedAt = "2026-11-30T10:00:00.000Z";

  it("is idle when nothing was saved in this session", () => {
    expect(publishState(null, { state: "ready", createdAt: savedAt })).toBe(
      "idle",
    );
  });

  it("is publishing until a deploy newer than the save is ready", () => {
    expect(publishState(savedAt, null)).toBe("publishing");
    expect(
      publishState(savedAt, {
        state: "ready",
        createdAt: "2026-11-30T09:00:00.000Z",
      }),
    ).toBe("publishing");
    expect(
      publishState(savedAt, {
        state: "building",
        createdAt: "2026-11-30T10:00:03.000Z",
      }),
    ).toBe("publishing");
  });

  it("is live or failed once the newer deploy finishes", () => {
    expect(
      publishState(savedAt, {
        state: "ready",
        createdAt: "2026-11-30T10:00:03.000Z",
      }),
    ).toBe("live");
    expect(
      publishState(savedAt, {
        state: "error",
        createdAt: "2026-11-30T09:59:55.000Z",
      }),
    ).toBe("failed");
  });
});
