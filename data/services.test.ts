import { expect, it } from "vitest";
import { countries } from "./country";
import { services } from "./services";

// Wikimedia renders thumbnails only in certain widths and answers 400 for the rest (640, 800, 1200,
// 2048 ...). Before adding a width here, check that its address answers 200.
const WIDTHS = [500, 1280, 1920];

it("asks Wikimedia only for thumbnail widths it serves", () => {
  const urls = [...services.map((s) => s.icon), ...countries.map((c) => c.flag)];
  const thumbs = urls.filter((u) => u.includes("upload.wikimedia.org") && u.includes("/thumb/"));
  expect(thumbs.length).toBeGreaterThan(0);
  const refused = thumbs.filter((u) => !WIDTHS.includes(Number(u.match(/\/(\d+)px-/)?.[1])));
  expect(refused).toEqual([]);
});
