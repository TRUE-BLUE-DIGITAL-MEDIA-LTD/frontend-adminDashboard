import { beforeEach, describe, expect, it, vi } from "vitest";

const fire = vi.fn();
vi.mock("../../ui/swal", () => ({ default: { fire: (...a: unknown[]) => fire(...a) } }));

import { toastError, toastSuccess } from "./gridToast";

beforeEach(() => fire.mockClear());

describe("gridToast", () => {
  it("passes server text as plain text, never as HTML", () => {
    toastError("<img src=x onerror=alert(1)>");
    toastSuccess("<b>Copied</b>");
    for (const [opts] of fire.mock.calls) {
      expect(opts.title).toBeUndefined();
      expect(opts.html).toBeUndefined();
    }
    expect(fire.mock.calls[0][0].titleText).toBe("<img src=x onerror=alert(1)>");
    expect(fire.mock.calls[1][0].titleText).toBe("<b>Copied</b>");
  });
});
