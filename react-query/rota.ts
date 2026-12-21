import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { keepPreviousFor } from "../utils/rota/grid";
import {
  AcceptStaffInviteService,
  CreateRotaJobRoleService,
  CreateRotaLocationService,
  CreateRotaStaffService,
  GetRotaJobRolesService,
  GetRotaLocationsService,
  GetRotaMeService,
  GetRotaStaffService,
  InputAcceptStaffInviteService,
  InputCreateRotaJobRoleService,
  InputCreateRotaLocationService,
  InputCreateRotaStaffService,
  InputGetRotaJobRolesService,
  InputGetRotaLocationsService,
  InputInviteRotaStaffService,
  InputRelinkRotaStaffUserService,
  InputUpdateRotaJobRoleService,
  InputUpdateRotaLocationService,
  InputUpdateRotaStaffService,
  InviteRotaStaffService,
  RelinkRotaStaffUserService,
  UpdateRotaJobRoleService,
  UpdateRotaLocationService,
  UpdateRotaStaffService,
} from "../services/rota/staff";
import {
  CopyRotaWeekService,
  CreateRotaShiftService,
  DeleteRotaShiftService,
  GetRotaShiftsService,
  InputDeleteRotaShiftService,
  InputGetRotaShiftsService,
  InputUpdateRotaShiftService,
  PublishRotaShiftsService,
  UpdateRotaShiftService,
} from "../services/rota/shift";
import {
  AddLeaveService,
  CancelLeaveService,
  DecideLeaveService,
  GetLeaveCalendarService,
  GetLeaveRecordsService,
  GetLeaveSummaryService,
  GetMyLeaveService,
  GetPendingLeaveService,
  InputCancelLeaveService,
  InputDecideLeaveService,
  InputGetLeaveCalendarService,
  InputGetLeaveRecordsService,
  InputGetLeaveSummaryService,
  InputUpdateLeaveService,
  PreviewLeaveService,
  RequestLeaveService,
  UpdateLeaveService,
} from "../services/rota/leave";
import {
  AddLeaveBody,
  CopyWeekBody,
  CreateShiftBody,
  PreviewLeaveBody,
  PublishBody,
  RequestLeaveBody,
} from "../models";

/** Every rota mutation refreshes every rota query. */
function useRotaMutation<TInput, TResult>(
  key: string,
  fn: (input: TInput) => Promise<TResult>,
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ["rota", key],
    mutationFn: fn,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["rota"] }),
  });
}

// ---- Me / reference data / staff ----

export function useRotaMe(options: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: ["rota", "me"],
    queryFn: () => GetRotaMeService(),
    enabled: options.enabled ?? true,
    retry: false, // 403 = no rota access; retrying only delays the answer
  });
}

export function useRotaLocations(input: InputGetRotaLocationsService = {}) {
  return useQuery({
    queryKey: ["rota", "locations", { includeArchived: !!input.includeArchived }],
    queryFn: () => GetRotaLocationsService(input),
  });
}

export function useCreateRotaLocation() {
  return useRotaMutation("create-location", (d: InputCreateRotaLocationService) =>
    CreateRotaLocationService(d),
  );
}

export function useUpdateRotaLocation() {
  return useRotaMutation("update-location", (d: InputUpdateRotaLocationService) =>
    UpdateRotaLocationService(d),
  );
}

export function useRotaJobRoles(input: InputGetRotaJobRolesService = {}) {
  return useQuery({
    queryKey: ["rota", "job-roles", { includeArchived: !!input.includeArchived }],
    queryFn: () => GetRotaJobRolesService(input),
  });
}

export function useCreateRotaJobRole() {
  return useRotaMutation("create-job-role", (d: InputCreateRotaJobRoleService) =>
    CreateRotaJobRoleService(d),
  );
}

export function useUpdateRotaJobRole() {
  return useRotaMutation("update-job-role", (d: InputUpdateRotaJobRoleService) =>
    UpdateRotaJobRoleService(d),
  );
}

/** locationId omitted = everyone the caller may see. */
export function useRotaStaff(
  locationId?: string,
  includeArchived = false,
  options: { enabled?: boolean } = {},
) {
  return useQuery({
    enabled: options.enabled ?? true,
    queryKey: ["rota", "staff", { locationId: locationId ?? null, includeArchived }],
    queryFn: () => GetRotaStaffService({ locationId, includeArchived }),
  });
}

export function useCreateRotaStaff() {
  return useRotaMutation("create-staff", (d: InputCreateRotaStaffService) =>
    CreateRotaStaffService(d),
  );
}

export function useUpdateRotaStaff() {
  return useRotaMutation("update-staff", (d: InputUpdateRotaStaffService) =>
    UpdateRotaStaffService(d),
  );
}

export function useRelinkRotaStaffUser() {
  return useRotaMutation("relink-staff-user", (d: InputRelinkRotaStaffUserService) =>
    RelinkRotaStaffUserService(d),
  );
}

export function useInviteRotaStaff() {
  return useRotaMutation("invite-staff", (d: InputInviteRotaStaffService) =>
    InviteRotaStaffService(d),
  );
}

export function useAcceptStaffInvite() {
  // Public flow: no session, so nothing in ["rota"] to refresh.
  return useMutation({
    mutationKey: ["rota", "accept-invite"],
    mutationFn: (d: InputAcceptStaffInviteService) =>
      AcceptStaffInviteService(d),
  });
}

// ---- Shifts ----

export function useRotaShifts(
  input: InputGetRotaShiftsService,
  options: { keepPrevious?: boolean } = {},
) {
  return useQuery({
    placeholderData: options.keepPrevious
      ? (prev, prevQuery) =>
          keepPreviousFor(prevQuery?.queryKey[2] as { locationId: string } | undefined, input) ? prev : undefined
      : undefined,
    queryKey: ["rota", "shifts", input],
    queryFn: () => GetRotaShiftsService(input),
    enabled: !!input.locationId && !!input.from && !!input.to,
  });
}

export function useCreateRotaShift() {
  return useRotaMutation("create-shift", (d: CreateShiftBody) =>
    CreateRotaShiftService(d),
  );
}

export function useUpdateRotaShift() {
  return useRotaMutation("update-shift", (d: InputUpdateRotaShiftService) =>
    UpdateRotaShiftService(d),
  );
}

export function useDeleteRotaShift() {
  return useRotaMutation("delete-shift", (d: InputDeleteRotaShiftService) =>
    DeleteRotaShiftService(d),
  );
}

export function useCopyRotaWeek() {
  return useRotaMutation("copy-week", (d: CopyWeekBody) =>
    CopyRotaWeekService(d),
  );
}

export function usePublishRotaShifts() {
  return useRotaMutation("publish-shifts", (d: PublishBody) =>
    PublishRotaShiftsService(d),
  );
}

// ---- Leave ----

export function useLeaveSummary(input: InputGetLeaveSummaryService = {}) {
  return useQuery({
    queryKey: ["rota", "leave", "summary", input],
    queryFn: () => GetLeaveSummaryService(input),
  });
}

export function useMyLeave(year?: number) {
  return useQuery({
    queryKey: ["rota", "leave", "mine", { year: year ?? null }],
    queryFn: () => GetMyLeaveService({ year }),
  });
}

export function useLeaveRecords(input: InputGetLeaveRecordsService) {
  return useQuery({
    queryKey: ["rota", "leave", "records", input],
    queryFn: () => GetLeaveRecordsService(input),
    enabled: !!input.staffId,
  });
}

export function usePendingLeave(options: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: ["rota", "leave", "pending"],
    queryFn: () => GetPendingLeaveService(),
    enabled: options.enabled ?? true,
  });
}

export function useLeaveCalendar(
  input: InputGetLeaveCalendarService,
  options: { keepPrevious?: boolean } = {},
) {
  return useQuery({
    placeholderData: options.keepPrevious
      ? (prev, prevQuery) =>
          keepPreviousFor(prevQuery?.queryKey[3] as { locationId: string } | undefined, input) ? prev : undefined
      : undefined,
    queryKey: ["rota", "leave", "calendar", input],
    queryFn: () => GetLeaveCalendarService(input),
    enabled: !!input.locationId && !!input.from && !!input.to,
  });
}

/** POST but read-only; does not invalidate anything. */
export function usePreviewLeave() {
  return useMutation({
    mutationKey: ["rota", "preview-leave"],
    mutationFn: (d: PreviewLeaveBody) => PreviewLeaveService(d),
  });
}

export function useRequestLeave() {
  return useRotaMutation("request-leave", (d: RequestLeaveBody) =>
    RequestLeaveService(d),
  );
}

export function useAddLeave() {
  return useRotaMutation("add-leave", (d: AddLeaveBody) => AddLeaveService(d));
}

export function useDecideLeave() {
  return useRotaMutation("decide-leave", (d: InputDecideLeaveService) =>
    DecideLeaveService(d),
  );
}

export function useCancelLeave() {
  return useRotaMutation("cancel-leave", (d: InputCancelLeaveService) =>
    CancelLeaveService(d),
  );
}

export function useUpdateLeave() {
  return useRotaMutation("update-leave", (d: InputUpdateLeaveService) =>
    UpdateLeaveService(d),
  );
}
