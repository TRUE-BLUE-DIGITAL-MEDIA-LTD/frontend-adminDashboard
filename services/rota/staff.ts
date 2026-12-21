import {
  AcceptInviteBody,
  CreateJobRoleBody,
  CreateLocationBody,
  CreateStaffBody,
  Ok,
  ReducedStaffListItem,
  RotaJobRole,
  RotaLocation,
  RotaMe,
  StaffListItem,
  StaffProfile,
  UpdateJobRoleBody,
  UpdateLocationBody,
  UpdateStaffBody,
} from "../../models";
import { rotaRequest } from "./request";

export type ResponseGetRotaMeService = RotaMe;
export function GetRotaMeService(): Promise<ResponseGetRotaMeService> {
  return rotaRequest({ method: "GET", path: "/rota/me" });
}

export type InputGetRotaLocationsService = { includeArchived?: boolean };
export type ResponseGetRotaLocationsService = RotaLocation[];
export function GetRotaLocationsService(
  input: InputGetRotaLocationsService = {},
): Promise<ResponseGetRotaLocationsService> {
  return rotaRequest({
    method: "GET",
    path: "/rota/locations",
    params: input.includeArchived ? { includeArchived: "true" } : undefined,
  });
}

export type InputCreateRotaLocationService = CreateLocationBody;
export function CreateRotaLocationService(
  input: InputCreateRotaLocationService,
): Promise<RotaLocation> {
  return rotaRequest({ method: "POST", path: "/rota/locations", data: input });
}

export type InputUpdateRotaLocationService = {
  id: string;
  body: UpdateLocationBody;
};
export function UpdateRotaLocationService(
  input: InputUpdateRotaLocationService,
): Promise<RotaLocation> {
  return rotaRequest({
    method: "PATCH",
    path: `/rota/locations/${input.id}`,
    data: input.body,
  });
}

export type InputGetRotaJobRolesService = { includeArchived?: boolean };
export type ResponseGetRotaJobRolesService = RotaJobRole[];
export function GetRotaJobRolesService(
  input: InputGetRotaJobRolesService = {},
): Promise<ResponseGetRotaJobRolesService> {
  return rotaRequest({
    method: "GET",
    path: "/rota/job-roles",
    params: input.includeArchived ? { includeArchived: "true" } : undefined,
  });
}

export type InputCreateRotaJobRoleService = CreateJobRoleBody;
export function CreateRotaJobRoleService(
  input: InputCreateRotaJobRoleService,
): Promise<RotaJobRole> {
  return rotaRequest({ method: "POST", path: "/rota/job-roles", data: input });
}

export type InputUpdateRotaJobRoleService = {
  id: string;
  body: UpdateJobRoleBody;
};
export function UpdateRotaJobRoleService(
  input: InputUpdateRotaJobRoleService,
): Promise<RotaJobRole> {
  return rotaRequest({
    method: "PATCH",
    path: `/rota/job-roles/${input.id}`,
    data: input.body,
  });
}

export type InputGetRotaStaffService = {
  locationId?: string;
  includeArchived?: boolean;
};
export type ResponseGetRotaStaffService = (
  | StaffListItem
  | ReducedStaffListItem
)[];
export function GetRotaStaffService(
  input: InputGetRotaStaffService = {},
): Promise<ResponseGetRotaStaffService> {
  return rotaRequest({
    method: "GET",
    path: "/rota/staff",
    params: {
      locationId: input.locationId || undefined,
      includeArchived: input.includeArchived ? "true" : undefined,
    },
  });
}

export type InputCreateRotaStaffService = CreateStaffBody;
export function CreateRotaStaffService(
  input: InputCreateRotaStaffService,
): Promise<StaffProfile> {
  return rotaRequest({ method: "POST", path: "/rota/staff", data: input });
}

/** `id` is the staff PROFILE id. */
export type InputUpdateRotaStaffService = { id: string; body: UpdateStaffBody };
export function UpdateRotaStaffService(
  input: InputUpdateRotaStaffService,
): Promise<StaffProfile> {
  return rotaRequest({
    method: "PATCH",
    path: `/rota/staff/${input.id}`,
    data: input.body,
  });
}

/** `id` is the staff PROFILE id; `email` must belong to an existing account. */
export type InputRelinkRotaStaffUserService = { id: string; email: string };
export function RelinkRotaStaffUserService(
  input: InputRelinkRotaStaffUserService,
): Promise<StaffProfile> {
  return rotaRequest({
    method: "PATCH",
    path: `/rota/staff/${input.id}/user`,
    data: { email: input.email },
  });
}

export type InputInviteRotaStaffService = { id: string };
export function InviteRotaStaffService(
  input: InputInviteRotaStaffService,
): Promise<Ok> {
  return rotaRequest({
    method: "POST",
    path: `/rota/staff/${input.id}/invite`,
  });
}

/** Public: no auth header. The client must sign in afterwards (no token returned). */
export type InputAcceptStaffInviteService = AcceptInviteBody;
export function AcceptStaffInviteService(
  input: InputAcceptStaffInviteService,
): Promise<Ok> {
  return rotaRequest({
    method: "POST",
    path: "/auth/staff-invite/accept",
    data: input,
    auth: false,
  });
}
