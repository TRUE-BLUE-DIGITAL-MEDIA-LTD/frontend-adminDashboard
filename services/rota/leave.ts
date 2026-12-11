import {
  AddLeaveBody,
  AddLeaveResult,
  CalendarEntry,
  DecideLeaveBody,
  LeaveMine,
  LeavePreview,
  LeaveSummaryRow,
  PendingLeave,
  PreviewLeaveBody,
  RequestLeaveBody,
  RotaLeave,
  UpdateLeaveBody,
} from "../../models";
import { rotaRequest } from "./request";

export type InputGetLeaveSummaryService = {
  year?: number;
  locationId?: string;
};
export function GetLeaveSummaryService(
  input: InputGetLeaveSummaryService = {},
): Promise<LeaveSummaryRow[]> {
  return rotaRequest({
    method: "GET",
    path: "/rota/leave/summary",
    params: { year: input.year, locationId: input.locationId || undefined },
  });
}

export type InputGetMyLeaveService = { year?: number };
export function GetMyLeaveService(
  input: InputGetMyLeaveService = {},
): Promise<LeaveMine> {
  return rotaRequest({
    method: "GET",
    path: "/rota/leave/mine",
    params: { year: input.year },
  });
}

/** staffId is a staff PROFILE id. */
export type InputGetLeaveRecordsService = { staffId: string; year?: number };
export function GetLeaveRecordsService(
  input: InputGetLeaveRecordsService,
): Promise<RotaLeave[]> {
  return rotaRequest({
    method: "GET",
    path: "/rota/leave/records",
    params: { staffId: input.staffId, year: input.year },
  });
}

export function GetPendingLeaveService(): Promise<PendingLeave[]> {
  return rotaRequest({ method: "GET", path: "/rota/leave/pending" });
}

export type InputGetLeaveCalendarService = {
  locationId: string;
  from: string;
  to: string;
};
export function GetLeaveCalendarService(
  input: InputGetLeaveCalendarService,
): Promise<CalendarEntry[]> {
  return rotaRequest({
    method: "GET",
    path: "/rota/leave/calendar",
    params: input,
  });
}

export function PreviewLeaveService(
  input: PreviewLeaveBody,
): Promise<LeavePreview> {
  return rotaRequest({
    method: "POST",
    path: "/rota/leave/preview",
    data: input,
  });
}

export function RequestLeaveService(
  input: RequestLeaveBody,
): Promise<RotaLeave> {
  return rotaRequest({
    method: "POST",
    path: "/rota/leave/request",
    data: input,
  });
}

export function AddLeaveService(input: AddLeaveBody): Promise<AddLeaveResult> {
  return rotaRequest({ method: "POST", path: "/rota/leave", data: input });
}

export type InputDecideLeaveService = { id: string; body: DecideLeaveBody };
export function DecideLeaveService(
  input: InputDecideLeaveService,
): Promise<RotaLeave> {
  return rotaRequest({
    method: "POST",
    path: `/rota/leave/${input.id}/decide`,
    data: input.body,
  });
}

export type InputCancelLeaveService = { id: string };
export function CancelLeaveService(
  input: InputCancelLeaveService,
): Promise<RotaLeave> {
  return rotaRequest({
    method: "POST",
    path: `/rota/leave/${input.id}/cancel`,
  });
}

export type InputUpdateLeaveService = { id: string; body: UpdateLeaveBody };
export function UpdateLeaveService(
  input: InputUpdateLeaveService,
): Promise<RotaLeave> {
  return rotaRequest({
    method: "PATCH",
    path: `/rota/leave/${input.id}`,
    data: input.body,
  });
}
