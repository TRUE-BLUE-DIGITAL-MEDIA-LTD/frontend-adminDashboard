import { QueryClient } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { RotaShift } from "../../../models/rota.model";
import { performShiftDrop, type DropDeps } from "./shiftDrop";

const TZ = "Asia/Bangkok";
const ctx = { locationId: "l1", from: "2026-12-07", to: "2026-12-13", timezone: TZ };
const key = ["rota", "shifts", { locationId: "l1", from: "2026-12-07", to: "2026-12-13" }];

const mk = (id: string, over: Partial<RotaShift> = {}): RotaShift =>
  ({
    id, staffId: "a", locationId: "l1", jobRoleId: "r1", breakMinutes: 30, note: "n",
    published: true, publishedAt: null, createAt: "", updateAt: "",
    startAt: "2026-12-07T02:00:00.000Z", endAt: "2026-12-07T10:00:00.000Z", ...over, // Mon 09:00-17:00
  }) as RotaShift;

const deferred = <T,>() => {
  let resolve!: (v: T) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<T>((res, rej) => ((resolve = res), (reject = rej)));
  return { promise, resolve, reject };
};

let qc: QueryClient;
let deps: DropDeps;
const update = vi.fn();
const create = vi.fn();
const toastError = vi.fn();
const toastWarnings = vi.fn();
const cached = () => qc.getQueryData<RotaShift[]>(key)!;

beforeEach(() => {
  qc = new QueryClient();
  for (const m of [update, create, toastError, toastWarnings]) m.mockReset();
  deps = { queryClient: qc, update, create, toastError, toastWarnings };
});

describe("performShiftDrop", () => {
  it("a failing move puts the card back and shows the server message", async () => {
    const s = mk("s1");
    qc.setQueryData(key, [s]);
    const d = deferred<never>();
    update.mockReturnValue(d.promise);
    const run = performShiftDrop(deps, ctx, { shift: s, staffId: "b", date: "2026-12-09", copy: false });
    await vi.waitFor(() => expect(update).toHaveBeenCalled());
    expect(cached()[0]).toMatchObject({ staffId: "b", startAt: "2026-12-09T02:00:00.000Z" }); // optimistic
    d.reject({ message: "Shift overlaps another shift for this person" });
    await run;
    expect(cached()[0]).toMatchObject({ staffId: "a", startAt: s.startAt, endAt: s.endAt });
    expect(toastError).toHaveBeenCalledWith("Shift overlaps another shift for this person");
  });

  it("sends staffId only when the person changes", async () => {
    const s = mk("s1");
    qc.setQueryData(key, [s]);
    update.mockResolvedValue({ shift: s, warnings: [] });
    await performShiftDrop(deps, ctx, { shift: s, staffId: "a", date: "2026-12-09", copy: false });
    expect(update).toHaveBeenCalledWith({ id: "s1", body: { startAt: "2026-12-09T02:00:00.000Z", endAt: "2026-12-09T10:00:00.000Z" } });
  });

  it("two concurrent moves, first fails: the second stays moved, the first is reverted", async () => {
    const s1 = mk("s1");
    const s2 = mk("s2", { staffId: "c" });
    qc.setQueryData(key, [s1, s2]);
    const d1 = deferred<never>();
    const d2 = deferred<{ shift: RotaShift; warnings: string[] }>();
    update.mockImplementation(({ id }: { id: string }) => (id === "s1" ? d1.promise : d2.promise));
    const r1 = performShiftDrop(deps, ctx, { shift: s1, staffId: "b", date: "2026-12-09", copy: false });
    const r2 = performShiftDrop(deps, ctx, { shift: s2, staffId: "c", date: "2026-12-10", copy: false });
    await vi.waitFor(() => expect(update).toHaveBeenCalledTimes(2));
    d1.reject(new Error("Shift overlaps another shift for this person"));
    await r1;
    expect(cached().find((x) => x.id === "s1")).toMatchObject({ staffId: "a", startAt: s1.startAt });
    expect(cached().find((x) => x.id === "s2")).toMatchObject({ staffId: "c", startAt: "2026-12-10T02:00:00.000Z" });
    d2.resolve({ shift: s2, warnings: [] });
    await r2;
    expect(cached().find((x) => x.id === "s2")!.startAt).toBe("2026-12-10T02:00:00.000Z");
    expect(toastError).toHaveBeenCalledTimes(1);
  });

  it("Shift-copy creates an unpublished copy and leaves the original alone", async () => {
    const s = mk("s1");
    qc.setQueryData(key, [s]);
    create.mockResolvedValue({ shift: mk("new"), warnings: ["Bo has approved leave on 2026-12-09"] });
    await performShiftDrop(deps, ctx, { shift: s, staffId: "b", date: "2026-12-09", copy: true });
    expect(create).toHaveBeenCalledWith({
      locationId: "l1", staffId: "b", jobRoleId: "r1", breakMinutes: 30, note: "n", published: false,
      startAt: "2026-12-09T02:00:00.000Z", endAt: "2026-12-09T10:00:00.000Z",
    });
    expect(update).not.toHaveBeenCalled();
    expect(cached()).toEqual([s]);
    expect(toastWarnings).toHaveBeenCalledWith(["Bo has approved leave on 2026-12-09"]);
  });

  it("refuses a drop on a person lacking the role and calls nothing", async () => {
    const s = mk("s1");
    qc.setQueryData(key, [s]);
    await performShiftDrop(deps, ctx, { shift: s, staffId: "b", date: "2026-12-09", copy: false, targetJobRoleIds: ["r2"] });
    await performShiftDrop(deps, ctx, { shift: s, staffId: "b", date: "2026-12-09", copy: true, targetJobRoleIds: ["r2"] });
    expect(update).not.toHaveBeenCalled();
    expect(create).not.toHaveBeenCalled();
    expect(cached()).toEqual([s]);
  });

  it("dropping on the same cell does nothing", async () => {
    const s = mk("s1");
    await performShiftDrop(deps, ctx, { shift: s, staffId: "a", date: "2026-12-07", copy: false });
    expect(update).not.toHaveBeenCalled();
  });

  it("with no cached data for the current key it skips the optimistic step and never cancels the initial fetch", async () => {
    const s = mk("s1");
    const cancel = vi.spyOn(qc, "cancelQueries");
    update.mockResolvedValue({ shift: s, warnings: [] });
    await performShiftDrop(deps, ctx, { shift: s, staffId: "b", date: "2026-12-09", copy: false });
    expect(cancel).not.toHaveBeenCalled();
    expect(update).toHaveBeenCalledTimes(1);
    expect(qc.getQueryData(key)).toBeUndefined();
  });
});
