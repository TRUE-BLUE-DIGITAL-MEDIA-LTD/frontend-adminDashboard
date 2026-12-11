import type {
  AllowanceOverride,
  CreateStaffBody,
  RotaLevel,
  StaffListItem,
  UpdateStaffBody,
} from "../../../models";

export const ALLOWANCE_ERROR = "Use whole or half days";
export const DAY_LABELS = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
] as const;

export type StaffFormMode = "create" | "edit";
export type OverrideRow = { year: string; days: string };

export interface StaffFormValues {
  email: string;
  name: string;
  level: RotaLevel;
  locationIds: string[];
  managedLocationIds: string[];
  jobRoleIds: string[];
  defaultJobRoleId: string; // "" = none
  workingDays: boolean[]; // index 0 = Monday
  allowance: string; // "" = not set
  overrides: OverrideRow[];
  startDate: string;
  finalDate: string;
  sortOrder: string;
}

export type FormErrors = Record<string, string>;

export function initialValues(item?: StaffListItem): StaffFormValues {
  if (!item) {
    return {
      email: "",
      name: "",
      level: "employee",
      locationIds: [],
      managedLocationIds: [],
      jobRoleIds: [],
      defaultJobRoleId: "",
      workingDays: [true, true, true, true, true, false, false],
      allowance: "",
      overrides: [],
      startDate: "",
      finalDate: "",
      sortOrder: "0",
    };
  }
  const p = item.profile;
  return {
    email: item.user.email,
    name: item.user.name,
    level: p.level,
    locationIds: [...p.locationIds],
    managedLocationIds: [...p.managedLocationIds],
    jobRoleIds: [...p.jobRoleIds],
    defaultJobRoleId: p.defaultJobRoleId ?? "",
    workingDays: [...p.workingDays],
    allowance: p.holidayAllowanceDays === null ? "" : String(p.holidayAllowanceDays),
    overrides: p.allowanceOverrides.map((o) => ({
      year: String(o.year),
      days: String(o.days),
    })),
    startDate: p.startDate ?? "",
    finalDate: p.finalDate ?? "",
    sortOrder: String(p.sortOrder),
  };
}

/** Blank = not set (null). Otherwise a number >= 0 in steps of 0.5. */
export function parseAllowance(
  text: string,
): { ok: true; value: number | null } | { ok: false } {
  const t = text.trim();
  if (t === "") return { ok: true, value: null };
  if (!/^\d+(\.\d+)?$/.test(t)) return { ok: false };
  const n = Number(t);
  if (!Number.isFinite(n) || n > 366 || Math.round(n * 2) !== n * 2) return { ok: false };
  return { ok: true, value: n };
}

export function setLevel(v: StaffFormValues, level: RotaLevel): StaffFormValues {
  return {
    ...v,
    level,
    managedLocationIds: level === "manager" ? v.managedLocationIds : [],
  };
}

const toggle = (list: string[], id: string) =>
  list.includes(id) ? list.filter((x) => x !== id) : [...list, id];

/** Managed locations stay a subset of the chosen locations. */
export function toggleLocation(v: StaffFormValues, id: string): StaffFormValues {
  const locationIds = toggle(v.locationIds, id);
  return {
    ...v,
    locationIds,
    managedLocationIds: v.managedLocationIds.filter((m) => locationIds.includes(m)),
  };
}

export function toggleManagedLocation(v: StaffFormValues, id: string): StaffFormValues {
  if (!v.locationIds.includes(id)) return v;
  return { ...v, managedLocationIds: toggle(v.managedLocationIds, id) };
}

/** The default role must be one of the chosen roles. */
export function toggleJobRole(v: StaffFormValues, id: string): StaffFormValues {
  const jobRoleIds = toggle(v.jobRoleIds, id);
  return {
    ...v,
    jobRoleIds,
    defaultJobRoleId: jobRoleIds.includes(v.defaultJobRoleId) ? v.defaultJobRoleId : "",
  };
}

export function toggleDay(v: StaffFormValues, index: number): StaffFormValues {
  return { ...v, workingDays: v.workingDays.map((d, i) => (i === index ? !d : d)) };
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateValues(v: StaffFormValues, mode: StaffFormMode): FormErrors {
  const errors: FormErrors = {};
  if (mode === "create") {
    if (!EMAIL.test(v.email.trim())) errors.email = "Enter a valid email address";
    if (!v.name.trim()) errors.name = "Name is required";
    else if (v.name.trim().length > 100) errors.name = "Name is too long";
  }
  if (!parseAllowance(v.allowance).ok) errors.allowance = ALLOWANCE_ERROR;

  const years = new Set<number>();
  v.overrides.forEach((row, i) => {
    const year = Number(row.year);
    if (!/^\d{4}$/.test(row.year.trim()) || year < 2000 || year > 2100) {
      errors[`override-${i}`] = "Year must be between 2000 and 2100";
    } else if (years.has(year)) {
      errors[`override-${i}`] = "Each year can only appear once";
    } else if (!parseAllowance(row.days).ok || row.days.trim() === "") {
      errors[`override-${i}`] = ALLOWANCE_ERROR;
    }
    years.add(year);
  });

  if (v.finalDate && v.startDate && v.finalDate < v.startDate) {
    errors.finalDate = "Final date cannot be before the start date";
  }
  if (!/^-?\d+$/.test(v.sortOrder.trim())) errors.sortOrder = "Use a whole number";
  return errors;
}

export function buildCreatePayload(v: StaffFormValues): CreateStaffBody {
  const allowance = parseAllowance(v.allowance);
  const body: CreateStaffBody = {
    email: v.email.trim(),
    name: v.name.trim(),
    level: v.level,
    locationIds: v.locationIds,
    managedLocationIds: v.level === "manager" ? v.managedLocationIds : [],
    jobRoleIds: v.jobRoleIds,
    workingDays: v.workingDays,
  };
  if (v.defaultJobRoleId) body.defaultJobRoleId = v.defaultJobRoleId;
  if (allowance.ok && allowance.value !== null) body.holidayAllowanceDays = allowance.value;
  if (v.startDate) body.startDate = v.startDate;
  return body;
}

const sameSet = (a: string[], b: string[]) =>
  a.length === b.length && [...a].sort().join("|") === [...b].sort().join("|");
const sameDays = (a: boolean[], b: boolean[]) => a.join() === b.join();

function overridesOf(rows: OverrideRow[]): AllowanceOverride[] {
  return rows
    .map((r) => ({ year: Number(r.year), days: Number(r.days) }))
    .sort((a, b) => a.year - b.year);
}

/**
 * Only changed fields. A manager's body is limited to the four fields the
 * server accepts from them (job roles, default role, working days, order).
 */
export function buildUpdatePayload(
  initial: StaffFormValues,
  v: StaffFormValues,
  isAdmin: boolean,
  /** Ids still offered in the form; archived ids held by the person are dropped from a changed list. */
  active?: { jobRoleIds: string[]; locationIds: string[] },
): UpdateStaffBody {
  const body: UpdateStaffBody = {};
  const keep = (ids: string[], allowed?: string[]) => (allowed ? ids.filter((id) => allowed.includes(id)) : ids);

  if (!sameSet(initial.jobRoleIds, v.jobRoleIds)) body.jobRoleIds = keep(v.jobRoleIds, active?.jobRoleIds);
  if (initial.defaultJobRoleId !== v.defaultJobRoleId) {
    body.defaultJobRoleId = v.defaultJobRoleId || null;
  }
  if (!sameDays(initial.workingDays, v.workingDays)) body.workingDays = v.workingDays;
  if (initial.sortOrder.trim() !== v.sortOrder.trim()) body.sortOrder = Number(v.sortOrder);

  if (!isAdmin) return body;

  if (initial.level !== v.level) body.level = v.level;
  if (!sameSet(initial.locationIds, v.locationIds)) body.locationIds = keep(v.locationIds, active?.locationIds);
  if (!sameSet(initial.managedLocationIds, v.managedLocationIds)) {
    body.managedLocationIds = keep(v.managedLocationIds, active?.locationIds);
  }
  if (initial.allowance.trim() !== v.allowance.trim()) {
    const a = parseAllowance(v.allowance);
    if (a.ok) body.holidayAllowanceDays = a.value;
  }
  const before = JSON.stringify(overridesOf(initial.overrides));
  const after = JSON.stringify(overridesOf(v.overrides));
  if (before !== after) body.allowanceOverrides = overridesOf(v.overrides);
  if (initial.startDate !== v.startDate) body.startDate = v.startDate || null;
  if (initial.finalDate !== v.finalDate) body.finalDate = v.finalDate || null;
  return body;
}

/** The server refuses a manager editing themself or an admin-level person, so the table does not offer it. */
export function canEditStaff(
  profile: { id: string; level: string },
  isAdmin: boolean,
  viewerProfileId: string | undefined,
): boolean {
  if (isAdmin) return true;
  return profile.id !== viewerProfileId && profile.level !== "admin";
}
