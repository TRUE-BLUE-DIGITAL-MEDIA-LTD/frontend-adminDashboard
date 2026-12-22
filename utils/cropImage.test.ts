import { describe, expect, it } from "vitest";
import { PHOTO_PICK_MAX_BYTES, pickError, rotatedSize, turn, workScale } from "./cropImage";

describe("rotatedSize", () => {
  it("keeps the size at 0° and 180°, swaps it at 90°", () => {
    expect(rotatedSize(400, 200, 0)).toEqual({ width: 400, height: 200 });
    const half = rotatedSize(400, 200, 180);
    expect(half.width).toBeCloseTo(400);
    expect(half.height).toBeCloseTo(200);
    const quarter = rotatedSize(400, 200, 90);
    expect(quarter.width).toBeCloseTo(200);
    expect(quarter.height).toBeCloseTo(400);
  });

  it("grows the box for a slanted picture", () => {
    const box = rotatedSize(100, 100, 45);
    expect(box.width).toBeCloseTo(141.42, 1);
    expect(box.height).toBeCloseTo(141.42, 1);
  });
});

describe("workScale", () => {
  it("leaves small pictures alone and shrinks huge ones under the limit", () => {
    expect(workScale(2000, 2000)).toBe(1);
    const scale = workScale(8000, 6000);
    expect(scale).toBeLessThan(1);
    expect(8000 * scale * 6000 * scale).toBeLessThanOrEqual(12_000_001);
  });
});

describe("turn", () => {
  it("steps by 90° and wraps around", () => {
    expect(turn(0, 90)).toBe(90);
    expect(turn(90, 90)).toBe(180);
    expect(turn(180, 90)).toBe(-90);
    expect(turn(0, -90)).toBe(-90);
    expect(turn(-90, -90)).toBe(-180);
    expect(turn(-180, -90)).toBe(90);
  });
});

describe("pickError", () => {
  it("accepts JPEG, PNG and WebP under the size limit", () => {
    expect(pickError({ type: "image/jpeg", size: 1000 })).toBeNull();
    expect(pickError({ type: "image/png", size: 1000 })).toBeNull();
    expect(pickError({ type: "image/webp", size: PHOTO_PICK_MAX_BYTES })).toBeNull();
  });

  it("refuses other file types and oversized pictures", () => {
    expect(pickError({ type: "image/svg+xml", size: 1000 })).toMatch(/JPEG, PNG or WebP/);
    expect(pickError({ type: "application/pdf", size: 1000 })).toMatch(/JPEG, PNG or WebP/);
    expect(pickError({ type: "image/jpeg", size: PHOTO_PICK_MAX_BYTES + 1 })).toMatch(/too large/);
  });
});
