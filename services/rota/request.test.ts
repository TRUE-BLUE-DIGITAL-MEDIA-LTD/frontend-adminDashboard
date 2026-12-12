import { beforeEach, describe, expect, it, vi } from "vitest";

const axiosMock = vi.hoisted(() => vi.fn());
vi.mock("axios", () => ({ default: axiosMock }));
vi.mock("nookies", () => ({ parseCookies: () => ({ access_token: "t" }) }));

import { rotaRequest } from "./request";

const call = () => rotaRequest({ method: "GET", path: "/x" });
const fail = (status: number, data: unknown) =>
  axiosMock.mockRejectedValueOnce({ response: { status, data } });

beforeEach(() => axiosMock.mockReset());

describe("rotaRequest errors", () => {
  it("keeps a body statusCode", async () => {
    fail(400, { statusCode: 400, message: "Bad" });
    await expect(call()).rejects.toEqual({ statusCode: 400, message: "Bad" });
  });
  it("adds the HTTP status when the body has none", async () => {
    fail(429, { message: "ThrottlerException" });
    await expect(call()).rejects.toEqual({ statusCode: 429, message: "ThrottlerException" });
  });
  it("replaces string/HTML bodies", async () => {
    fail(502, "<html>Bad gateway</html>");
    await expect(call()).rejects.toEqual({ statusCode: 502, message: "Something went wrong" });
  });
  it("rethrows an error without a response unchanged", async () => {
    const err = new Error("Network Error");
    axiosMock.mockRejectedValueOnce(err);
    await expect(call()).rejects.toBe(err);
  });
  it("returns data on success", async () => {
    axiosMock.mockResolvedValueOnce({ data: { ok: true } });
    await expect(call()).resolves.toEqual({ ok: true });
  });
});
