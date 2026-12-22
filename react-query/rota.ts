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
  AddAttendanceService,
  ClockInService,
  ClockOutService,
  DeleteAttendanceService,
  FinishShiftService,
  GetAttendanceDayService,
  GetAttendanceMeService,
  GetMyAttendanceService,
  InputDeleteAttendanceService,
  InputGetAttendanceDayService,
  InputGetMyAttendanceService,
  InputUpdateAttendanceService,
  StartBreakService,
  UpdateAttendanceService,
} from "../services/rota/attendance";
import {
  AddAttendanceBody,
  AddLeaveBody,
  ClockBody,
  ClockInBody,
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

// ---- Attendance ----

/**
 * The clock card decides between Clock in and Clock out from this answer, and the
 * answer changes on its own (shift window opens, record goes stale, a manager
 * closes it). So it must not use the app-wide one-hour cache: it is re-read on
 * every mount, on return to the tab, and every minute while the tab is visible.
 */
export const ATTENDANCE_ME_QUERY = {
  staleTime: 0,
  refetchOnMount: "always",
  refetchOnWindowFocus: true,
  refetchOnReconnect: true,
  refetchInterval: 60_000,
} as const;

export function useAttendanceMe() {
  return useQuery({
    queryKey: ["rota", "attendance", "me"],
    queryFn: () => GetAttendanceMeService(),
    ...ATTENDANCE_ME_QUERY,
  });
}

export function useMyAttendance(input: InputGetMyAttendanceService) {
  return useQuery({
    queryKey: ["rota", "attendance", "mine", input],
    queryFn: () => GetMyAttendanceService(input),
    enabled: !!input.from && !!input.to,
    // A manager can correct these records from another session, so do not sit on
    // the app-wide one-hour cache: re-read on mount and on return to the tab.
    staleTime: 0,
    refetchOnMount: "always",
    refetchOnWindowFocus: true,
  });
}

/**
 * The manager's day view changes without the manager doing anything: staff clock in
 * and out from their own sessions, and the server works out `late`, `not_clocked_in`
 * and `no_clock_out` at read time. A cached answer would show a "Not clocked in" row
 * for someone who has since clocked in, so this is kept as fresh as the clock card.
 */
export const ATTENDANCE_DAY_QUERY = ATTENDANCE_ME_QUERY;

export function useAttendanceDay(
  input: InputGetAttendanceDayService,
  options: { enabled?: boolean } = {},
) {
  return useQuery({
    queryKey: ["rota", "attendance", "day", input],
    queryFn: () => GetAttendanceDayService(input),
    enabled: (options.enabled ?? true) && !!input.locationId && !!input.date,
    ...ATTENDANCE_DAY_QUERY,
  });
}

export function useClockIn() {
  return useRotaMutation("clock-in", (d: ClockInBody) => ClockInService(d));
}

export function useClockOut() {
  return useRotaMutation("clock-out", (d: ClockBody) => ClockOutService(d));
}

export function useStartBreak() {
  return useRotaMutation("start-break", (d: ClockBody) => StartBreakService(d));
}

export function useFinishShift() {
  return useRotaMutation("finish-shift", (_: void) => FinishShiftService());
}

export function useAddAttendance() {
  return useRotaMutation("add-attendance", (d: AddAttendanceBody) =>
    AddAttendanceService(d),
  );
}

export function useUpdateAttendance() {
  return useRotaMutation("update-attendance", (d: InputUpdateAttendanceService) =>
    UpdateAttendanceService(d),
  );
}

export function useDeleteAttendance() {
  return useRotaMutation("delete-attendance", (d: InputDeleteAttendanceService) =>
    DeleteAttendanceService(d),
  );
}
