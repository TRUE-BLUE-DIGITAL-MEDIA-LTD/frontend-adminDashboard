import {
  AddAttendanceBody,
  AttendanceDay,
  AttendanceMe,
  AttendanceMineRow,
  AttendanceView,
  ClockBody,
  ClockInBody,
  DateStr,
  DeleteAttendanceResult,
  UpdateAttendanceBody,
} from "../../models";
import { rotaRequest } from "./request";

export function GetAttendanceMeService(): Promise<AttendanceMe> {
  return rotaRequest({ method: "GET", path: "/rota/attendance/me" });
}

export function ClockInService(body: ClockInBody): Promise<AttendanceView> {
  return rotaRequest({
    method: "POST",
    path: "/rota/attendance/clock-in",
    data: body,
  });
}

export function ClockOutService(body: ClockBody): Promise<AttendanceView> {
  return rotaRequest({
    method: "POST",
    path: "/rota/attendance/clock-out",
    data: body,
  });
}

/** from/to are UTC days, inclusive; the server allows at most 31. */
export type InputGetMyAttendanceService = { from: DateStr; to: DateStr };
export function GetMyAttendanceService(
  input: InputGetMyAttendanceService,
): Promise<AttendanceMineRow[]> {
  return rotaRequest({
    method: "GET",
    path: "/rota/attendance/mine",
    params: { from: input.from, to: input.to },
  });
}

/** date is a calendar day in the location's timezone. */
export type InputGetAttendanceDayService = { locationId: string; date: DateStr };
export function GetAttendanceDayService(
  input: InputGetAttendanceDayService,
): Promise<AttendanceDay> {
  return rotaRequest({
    method: "GET",
    path: "/rota/attendance",
    params: { locationId: input.locationId, date: input.date },
  });
}

export function AddAttendanceService(
  body: AddAttendanceBody,
): Promise<AttendanceView> {
  return rotaRequest({ method: "POST", path: "/rota/attendance", data: body });
}

export type InputUpdateAttendanceService = {
  id: string;
  body: UpdateAttendanceBody;
};
export function UpdateAttendanceService(
  input: InputUpdateAttendanceService,
): Promise<AttendanceView> {
  return rotaRequest({
    method: "PATCH",
    path: `/rota/attendance/${input.id}`,
    data: input.body,
  });
}

export type InputDeleteAttendanceService = { id: string };
export function DeleteAttendanceService(
  input: InputDeleteAttendanceService,
): Promise<DeleteAttendanceResult> {
  return rotaRequest({
    method: "DELETE",
    path: `/rota/attendance/${input.id}`,
  });
}
