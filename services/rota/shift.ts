import {
  CopyWeekBody,
  CopyWeekResult,
  CreateShiftBody,
  DeleteShiftResult,
  PublishBody,
  PublishResult,
  RotaShift,
  ShiftWriteResult,
  UpdateShiftBody,
} from "../../models";
import { rotaRequest } from "./request";

/** from/to are inclusive YYYY-MM-DD in the location timezone, at most 62 days. */
export type InputGetRotaShiftsService = {
  locationId: string;
  from: string;
  to: string;
};
export function GetRotaShiftsService(
  input: InputGetRotaShiftsService,
): Promise<RotaShift[]> {
  return rotaRequest({ method: "GET", path: "/rota/shifts", params: input });
}

export function CreateRotaShiftService(
  input: CreateShiftBody,
): Promise<ShiftWriteResult> {
  return rotaRequest({ method: "POST", path: "/rota/shifts", data: input });
}

/** weekStart is the TARGET Monday. */
export function CopyRotaWeekService(
  input: CopyWeekBody,
): Promise<CopyWeekResult> {
  return rotaRequest({
    method: "POST",
    path: "/rota/shifts/copy-week",
    data: input,
  });
}

export function PublishRotaShiftsService(
  input: PublishBody,
): Promise<PublishResult> {
  return rotaRequest({
    method: "POST",
    path: "/rota/shifts/publish",
    data: input,
  });
}

export type InputUpdateRotaShiftService = { id: string; body: UpdateShiftBody };
export function UpdateRotaShiftService(
  input: InputUpdateRotaShiftService,
): Promise<ShiftWriteResult> {
  return rotaRequest({
    method: "PATCH",
    path: `/rota/shifts/${input.id}`,
    data: input.body,
  });
}

export type InputDeleteRotaShiftService = { id: string };
export function DeleteRotaShiftService(
  input: InputDeleteRotaShiftService,
): Promise<DeleteShiftResult> {
  return rotaRequest({ method: "DELETE", path: `/rota/shifts/${input.id}` });
}
