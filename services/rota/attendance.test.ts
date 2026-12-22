import { beforeEach, describe, expect, it, vi } from "vitest";

const rotaRequest = vi.hoisted(() => vi.fn());
vi.mock("./request", () => ({ rotaRequest }));

import {
  AddAttendanceService,
  ClockInService,
  ClockOutService,
  FinishShiftService,
  StartBreakService,
  DeleteAttendanceService,
  GetAttendanceDayService,
  GetAttendanceMeService,
  GetMyAttendanceService,
  UpdateAttendanceService,
} from "./attendance";

const point = { latitude: 13.7563, longitude: 100.5018, accuracyMeters: 12 };

describe("attendance services follow the shared API contract", () => {
  beforeEach(() => {
    rotaRequest.mockReset();
    rotaRequest.mockResolvedValue("server-answer");
  });

  it("GET /rota/attendance/me", async () => {
    await expect(GetAttendanceMeService()).resolves.toBe("server-answer");
    expect(rotaRequest).toHaveBeenCalledTimes(1);
    expect(rotaRequest).toHaveBeenCalledWith({ method: "GET", path: "/rota/attendance/me" });
  });

  it("POST /rota/attendance/clock-in sends the position and optional locationId", async () => {
    await ClockInService(point);
    expect(rotaRequest).toHaveBeenLastCalledWith({
      method: "POST",
      path: "/rota/attendance/clock-in",
      data: point,
    });
    await ClockInService({ ...point, locationId: "loc1" });
    expect(rotaRequest).toHaveBeenLastCalledWith({
      method: "POST",
      path: "/rota/attendance/clock-in",
      data: { ...point, locationId: "loc1" },
    });
  });

  it("POST /rota/attendance/clock-out sends the position", async () => {
    await ClockOutService(point);
    expect(rotaRequest).toHaveBeenCalledWith({
      method: "POST",
      path: "/rota/attendance/clock-out",
      data: point,
    });
  });

  it("POST start-break sends the position; finish-shift sends an empty body", async () => {
    await StartBreakService(point);
    expect(rotaRequest).toHaveBeenLastCalledWith({ method: "POST", path: "/rota/attendance/start-break", data: point });
    await FinishShiftService();
    expect(rotaRequest).toHaveBeenLastCalledWith({ method: "POST", path: "/rota/attendance/finish-shift", data: {} });
  });

  it("GET /rota/attendance/mine sends from/to as query", async () => {
    await GetMyAttendanceService({ from: "2099-06-01", to: "2099-06-14" });
    expect(rotaRequest).toHaveBeenCalledWith({
      method: "GET",
      path: "/rota/attendance/mine",
      params: { from: "2099-06-01", to: "2099-06-14" },
    });
  });

  it("GET /rota/attendance sends locationId/date as query", async () => {
    await GetAttendanceDayService({ locationId: "loc1", date: "2099-06-01" });
    expect(rotaRequest).toHaveBeenCalledWith({
      method: "GET",
      path: "/rota/attendance",
      params: { locationId: "loc1", date: "2099-06-01" },
    });
  });

  it("POST /rota/attendance sends the body untouched", async () => {
    const body = {
      staffId: "s1",
      shiftId: "sh1",
      clockInAt: "2099-06-01T02:00:00.000Z",
      clockOutAt: "2099-06-01T10:00:00.000Z",
      note: "phone had no signal",
    };
    await AddAttendanceService(body);
    expect(rotaRequest).toHaveBeenCalledWith({ method: "POST", path: "/rota/attendance", data: body });
  });

  it("PATCH /rota/attendance/:id keeps null (clear note, unlink shift) in the body and the id out of it", async () => {
    const body = { note: null, shiftId: null };
    await UpdateAttendanceService({ id: "a1", body });
    expect(rotaRequest).toHaveBeenCalledWith({
      method: "PATCH",
      path: "/rota/attendance/a1",
      data: { note: null, shiftId: null },
    });
  });

  it("DELETE /rota/attendance/:id sends no body", async () => {
    await DeleteAttendanceService({ id: "a1" });
    expect(rotaRequest).toHaveBeenCalledWith({ method: "DELETE", path: "/rota/attendance/a1" });
  });

  it("passes the API error through to the caller", async () => {
    rotaRequest.mockRejectedValueOnce({ statusCode: 409, message: "Already clocked in" });
    await expect(ClockInService(point)).rejects.toEqual({ statusCode: 409, message: "Already clocked in" });
  });
});
