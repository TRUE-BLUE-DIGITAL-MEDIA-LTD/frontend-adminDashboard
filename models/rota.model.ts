// Mirrors the Rota HTTP API (servers/server-dashboard/src/rota). Dates are YYYY-MM-DD strings,
// instants are ISO-8601 UTC strings. staffId everywhere is a StaffProfile id.

export type RotaLevel = 'employee' | 'manager' | 'admin';
export type LeaveType =
  | 'holiday' | 'sickness' | 'public_holiday' | 'absence_authorised'
  | 'absence_unauthorised' | 'compassionate' | 'maternity_paternity'
  | 'parental' | 'carers_leave' | 'study' | 'training' | 'furlough' | 'other';
export type LeaveStatus = 'requested' | 'approved' | 'denied' | 'cancelled';
export type HalfDay = 'am' | 'pm';
export type DateStr = string;    // YYYY-MM-DD
export type IsoInstant = string; // ISO-8601 UTC
export type ShiftAction = 'keep' | 'delete';

export interface RotaLocation {
  id: string; createAt: IsoInstant; updateAt: IsoInstant;
  name: string; timezone: string; /* IANA */ isArchived: boolean;
  /** Workplace pin for the attendance on-site check; all null/absent = no check. */
  latitude?: number | null; longitude?: number | null; radiusMeters?: number | null;
}
export interface RotaJobRole {
  id: string; createAt: IsoInstant; updateAt: IsoInstant;
  name: string; colour: string; /* #rgb | #rrggbb */
  defaultBreakMinutes: number; isArchived: boolean;
}
export interface AllowanceOverride { year: number; days: number }

export interface StaffProfile {
  id: string; createAt: IsoInstant; updateAt: IsoInstant;
  userId: string;
  level: RotaLevel;
  locationIds: string[];
  managedLocationIds: string[];       // non-empty only when level === 'manager'
  jobRoleIds: string[];
  defaultJobRoleId: string | null;
  workingDays: boolean[];             // length 7, index 0 = Monday
  holidayAllowanceDays: number | null;
  allowanceOverrides: AllowanceOverride[];
  startDate: DateStr | null;
  finalDate: DateStr | null;
  sortOrder: number;
  groupName: string | null;           // display label only
  isArchived: boolean;
}

/** GET /rota/staff, full shape (rota admin; managers for locations they manage) */
export interface StaffListItem {
  profile: StaffProfile;
  user: { id: string; name: string; email: string; image: string; role: string };
  hasSignedIn: boolean; // = user.TOTPenable === true (see section 5)
}
/** GET /rota/staff, reduced shape (employees; non-managers viewing a location) */
export interface ReducedStaffListItem {
  profile: Pick<StaffProfile, 'id' | 'sortOrder' | 'locationIds' | 'defaultJobRoleId'>;
  user: { name: string; image: string }; // no user id
}

/** GET /rota/me */
export interface RotaMe {
  profile: StaffProfile | null;  // null for an Oxyclick admin without an active profile
  isRotaAdmin: boolean;
  level: RotaLevel;              // profile.level, else 'admin' (rota admin w/o profile), else 'employee'
  locations: RotaLocation[];     // non-archived; all for rota admin, else own + managed
  jobRoles: RotaJobRole[];       // all non-archived, name asc
}

export interface RotaShift {
  id: string; createAt: IsoInstant; updateAt: IsoInstant;
  locationId: string; staffId: string;
  jobRoleId: string | null;
  startAt: IsoInstant; endAt: IsoInstant;
  breakMinutes: number;
  note: string | null;
  published: boolean;
  publishedAt: IsoInstant | null;
  createdById?: string;  // OMITTED for non-managers of the shift's location
  updatedById?: string;  // OMITTED for non-managers
}
export interface ShiftWriteResult { shift: RotaShift; warnings: string[] }

export interface LeaveDay { date: DateStr; year: number; amount: number /* 0.5 | 1 */ }
export interface RotaLeave {
  id: string; createAt: IsoInstant; updateAt: IsoInstant;
  staffId: string;
  type: LeaveType;
  startDate: DateStr; startHalf: HalfDay;
  endDate: DateStr; endHalf: HalfDay;
  status: LeaveStatus;
  paid: boolean;
  message: string | null;
  managerMessage: string | null;
  days: LeaveDay[];            // counted working days only
  totalDays: number;
  decidedAt: IsoInstant | null;
  requestedById?: string;      // OMITTED unless the viewer manages the staff member (rota admin counts)
  decidedById?: string | null; // OMITTED likewise; when present may be null
}
export interface LeaveBalance {
  allowance: number | null;  // year override, else profile.holidayAllowanceDays
  used: number;              // approved HOLIDAY days in the year
  pending: number;           // requested HOLIDAY days in the year
  remaining: number | null;  // allowance - used; null when allowance is null
  months: number[];          // length 12, Jan..Dec; approved days of ALL types
}
export interface LeaveSummaryRow { staffId: string; name: string; image: string; balance: LeaveBalance }
export interface LeaveMine { balance: LeaveBalance; records: RotaLeave[] }
/** Raw row (requestedById/decidedById always present) + requester info; balance is for the CURRENT UTC year */
export interface PendingLeave extends RotaLeave { name: string; image: string; balance: LeaveBalance }
export interface CalendarEntry {
  staffId: string; date: DateStr;
  half: 'am' | 'pm' | 'full';
  type: LeaveType | 'off';
}
export interface LeavePreview {
  days: LeaveDay[]; totalDays: number;
  clashingShifts: RotaShift[];                 // drafts only included for managers of that shift's location
  othersOff: { name: string; date: DateStr }[]; // approved leave of colleagues sharing a location
}
// Attendance (GET/POST /rota/attendance...). Positions exist only on self-clocked ends.
export interface GeoPoint { latitude: number; longitude: number; accuracyMeters: number }
export type AttendanceSource = 'self' | 'manager';
export type AttendanceFlag =
  | 'late' | 'early_finish' | 'on_break' | 'no_clock_out' | 'unscheduled'
  | 'manager_entered' | 'edited' | 'not_clocked_in';
export interface ShiftRef {
  id: string; locationId: string; jobRoleId: string | null; startAt: IsoInstant; endAt: IsoInstant;
  breakMinutes?: number; // the planned break
}
export interface AttendanceView {
  id: string; staffId: string; locationId: string; shiftId: string | null;
  clockInAt: IsoInstant; clockIn: GeoPoint | null;
  clockOutAt: IsoInstant | null; clockOut: GeoPoint | null;
  inSource: AttendanceSource; outSource: AttendanceSource | null;
  note: string | null; editedAt: IsoInstant | null; editedById: string | null;
  /** Manager day view only: distance from the location's pin and whether it is outside the radius. */
  inDistanceMeters?: number | null; outDistanceMeters?: number | null;
  inOffSite?: boolean; outOffSite?: boolean;
}
/** GET /rota/attendance/me. `open` is null when the open record is stale. */
export interface AttendanceMe {
  open: AttendanceView | null; shift: ShiftRef | null; needsLocation: boolean; locationIds: string[];
  breakSince?: IsoInstant | null; // set while on a break; `shift` is then the one it belongs to
}
export interface AttendanceMineRow {
  record: AttendanceView; shift: ShiftRef | null; flags: AttendanceFlag[];
  breakAfterMinutes?: number | null; // break between this record and the shift's next one
}
export interface AttendanceDayRow {
  staffId: string; name: string; image: string; shift: ShiftRef | null;
  records: AttendanceView[]; flags: AttendanceFlag[];
  clockedMinutes: number | null; // null when no record is closed
  breakMinutes?: number; // taken so far, not counting a break still running
}
/** `date` is a calendar day in the location's timezone. */
export interface AttendanceDay { date: DateStr; locationId: string; rows: AttendanceDayRow[] }
export interface DeleteAttendanceResult { deleted: true }

export interface AddLeaveResult { created: number; skipped: { staffId: string; reason: string }[] }
export interface CopyWeekResult { created: number; skipped: number }
export interface PublishResult { published: number }
export interface DeleteShiftResult { deleted: true }
export interface Ok { ok: true }

// Request bodies

export interface LocationPinBody { latitude?: number | null; longitude?: number | null; radiusMeters?: number | null /*int 50-5000*/ }
export interface CreateLocationBody extends LocationPinBody { name: string /*1-100*/; timezone: string /*1-100, valid IANA*/ }
export interface UpdateLocationBody extends LocationPinBody { name?: string; timezone?: string; isArchived?: boolean }
export interface CreateJobRoleBody { name: string /*1-100*/; colour: string /*^#(3|6 hex)$*/; defaultBreakMinutes: number /*int 0-1440*/ }
export interface UpdateJobRoleBody { name?: string; colour?: string; defaultBreakMinutes?: number; isArchived?: boolean }

export interface CreateStaffBody {
  email: string;                 // email, <=254
  name: string;                  // 1-100
  level: RotaLevel;
  locationIds: string[]; managedLocationIds: string[]; jobRoleIds: string[]; // required (may be empty)
  defaultJobRoleId?: string;     // must be in jobRoleIds
  workingDays: boolean[];        // exactly 7
  holidayAllowanceDays?: number; // 0..366, step 0.5
  startDate?: DateStr;
  groupName?: string;            // <=100
} // no finalDate / allowanceOverrides / sortOrder on create
export interface UpdateStaffBody { // all optional; null clears ONLY the 5 nullable fields
  level?: RotaLevel; locationIds?: string[]; managedLocationIds?: string[]; jobRoleIds?: string[];
  defaultJobRoleId?: string | null; workingDays?: boolean[];
  holidayAllowanceDays?: number | null; allowanceOverrides?: AllowanceOverride[]; // year 1970-3000, unique
  startDate?: DateStr | null; finalDate?: DateStr | null;
  sortOrder?: number /*int*/; groupName?: string | null /*<=100*/; isArchived?: boolean;
}
export interface AcceptInviteBody { token: string /*1-256*/; newPassword: string /*8-128*/ }

export interface CreateShiftBody {
  locationId: string; staffId: string; jobRoleId?: string | null;
  startAt: string; endAt: string;  // ISO with offset
  breakMinutes: number;            // int 0-1440, REQUIRED
  note?: string | null;            // <=500
  published?: boolean;             // default false
}
export interface UpdateShiftBody { // all optional; null allowed ONLY for jobRoleId and note
  locationId?: string; staffId?: string; jobRoleId?: string | null;
  startAt?: string; endAt?: string; breakMinutes?: number; note?: string | null; published?: boolean;
}
export interface CopyWeekBody { locationId: string; weekStart: DateStr /* TARGET Monday */ }
export interface PublishBody { locationId: string; from: DateStr; to: DateStr }

export interface RequestLeaveBody { type?: LeaveType /*default holiday*/; startDate: DateStr; startHalf: HalfDay; endDate: DateStr; endHalf: HalfDay; message?: string | null /*<=500*/ }
export interface AddLeaveBody {
  staffIds: string[] /*1-200*/; type: LeaveType;
  startDate: DateStr; startHalf: HalfDay; endDate: DateStr; endHalf: HalfDay;
  paid: boolean; message?: string | null; shiftAction: ShiftAction; // shiftAction REQUIRED here
}
export interface DecideLeaveBody { approve: boolean; managerMessage?: string | null /*<=500*/; shiftAction?: ShiftAction /*default keep; only acted on when approve*/ }
export interface UpdateLeaveBody { // all optional; null only for message, managerMessage
  type?: LeaveType; startDate?: DateStr; startHalf?: HalfDay; endDate?: DateStr; endHalf?: HalfDay;
  paid?: boolean; message?: string | null; managerMessage?: string | null;
}
export interface PreviewLeaveBody { staffId: string; startDate: DateStr; startHalf: HalfDay; endDate: DateStr; endHalf: HalfDay }

export type ClockBody = GeoPoint; // position is mandatory on both clock endpoints
export interface ClockInBody extends ClockBody { locationId?: string /* only when unscheduled */ }
export interface AddAttendanceBody {
  staffId: string; clockInAt: IsoInstant; clockOutAt?: IsoInstant;
  shiftId?: string;      // a published shift of that staff member; locationId is then taken from it
  locationId?: string;   // REQUIRED when no shiftId
  note?: string;         // <=500
}
export interface UpdateAttendanceBody { // all optional; null only for note (clear) and shiftId (unlink)
  clockInAt?: IsoInstant; clockOutAt?: IsoInstant; note?: string | null; shiftId?: string | null;
}

// Short aliases used by the UI
export type Half = HalfDay;
export type Balance = LeaveBalance;
export type LeaveCalendarEntry = CalendarEntry;
