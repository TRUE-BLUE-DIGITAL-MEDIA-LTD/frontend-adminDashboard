import { useMemo, useState, type FormEvent, type ReactNode } from "react";
import Swal from "sweetalert2";
import PopupLayout from "../../../layouts/PopupLayout";
import type { RotaJobRole, RotaLocation, RotaLevel, StaffListItem } from "../../../models";
import { useCreateRotaStaff, useUpdateRotaStaff } from "../../../react-query/rota";
import ChangeLinkedAccount from "./ChangeLinkedAccount";
import WorkingDaysPicker from "./WorkingDaysPicker";
import {
  buildCreatePayload,
  buildUpdatePayload,
  initialValues,
  setLevel,
  toggleDay,
  toggleJobRole,
  toggleLocation,
  toggleManagedLocation,
  validateValues,
  type StaffFormMode,
  type StaffFormValues,
} from "./staffForm.logic";
import {
  fieldClass,
  ghostBtn,
  labelClass,
  primaryBtn,
  showRotaError,
  showRotaSuccess,
} from "./notify";

type Props = {
  mode: StaffFormMode;
  item?: StaffListItem;
  /** Rota admin: every field. Manager: job roles, default role, working days, order. */
  isAdmin: boolean;
  locations: RotaLocation[];
  jobRoles: RotaJobRole[];
  onClose: () => void;
};

const LEVELS: { value: RotaLevel; label: string }[] = [
  { value: "employee", label: "Employee" },
  { value: "manager", label: "Manager" },
  { value: "admin", label: "Admin" },
];

function Field({
  label,
  htmlFor,
  error,
  children,
}: {
  label: string;
  htmlFor?: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={htmlFor} className={labelClass}>
        {label}
      </label>
      {children}
      {error && (
        <span role="alert" className="text-xs text-rose-500">
          {error}
        </span>
      )}
    </div>
  );
}

function CheckList({
  items,
  selected,
  disabled,
  onToggle,
  empty,
}: {
  items: { id: string; name: string; colour?: string }[];
  selected: string[];
  disabled?: boolean;
  onToggle: (id: string) => void;
  empty: string;
}) {
  if (items.length === 0) return <span className="text-xs text-fg-subtle">{empty}</span>;
  return (
    <div className="flex flex-wrap gap-2">
      {items.map((it) => (
        <label
          key={it.id}
          className={`inline-flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-1.5 text-sm ${
            selected.includes(it.id)
              ? "border-main-color bg-main-color/10 text-fg"
              : "border-line text-fg-muted"
          } ${disabled ? "cursor-not-allowed opacity-60" : "hover:bg-hover"}`}
        >
          <input
            type="checkbox"
            className="accent-main-color"
            checked={selected.includes(it.id)}
            disabled={disabled}
            onChange={() => onToggle(it.id)}
          />
          {it.colour && (
            <span
              aria-hidden
              className="h-2.5 w-2.5 rounded-full"
              style={{ backgroundColor: it.colour }}
            />
          )}
          {it.name}
        </label>
      ))}
    </div>
  );
}

export default function StaffForm({ mode, item, isAdmin, locations, jobRoles, onClose }: Props) {
  const create = useCreateRotaStaff();
  const update = useUpdateRotaStaff();
  const initial = useMemo(() => initialValues(item), [item]);
  const [values, setValues] = useState<StaffFormValues>(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const isCreate = mode === "create";
  const adminFields = isAdmin; // level, locations, allowance, dates
  const patch = (p: Partial<StaffFormValues>) => setValues((v) => ({ ...v, ...p }));

  const roleOptions = jobRoles.filter((r) => values.jobRoleIds.includes(r.id));

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const found = validateValues(values, mode);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    try {
      setBusy(true);
      if (isCreate) {
        await create.mutateAsync(buildCreatePayload(values));
        showRotaSuccess("Person added", values.email.trim());
      } else {
        const body = buildUpdatePayload(initial, values, isAdmin, {
          jobRoleIds: jobRoles.map((r) => r.id),
          locationIds: locations.map((l) => l.id),
        });
        if (Object.keys(body).length > 0) {
          await update.mutateAsync({ id: item!.profile.id, body });
          showRotaSuccess("Saved");
        }
      }
      onClose();
    } catch (err) {
      showRotaError(err);
    } finally {
      setBusy(false);
    }
  };

  const onArchive = async () => {
    if (!item) return;
    const archiving = !item.profile.isArchived;
    const res = await Swal.fire({
      title: archiving ? "Archive this person?" : "Restore this person?",
      text: archiving
        ? `${item.user.name} will no longer appear on the rota or be able to use it.`
        : `${item.user.name} will appear on the rota again.`,
      icon: "question",
      showCancelButton: true,
      confirmButtonText: archiving ? "Archive" : "Restore",
    });
    if (!res?.isConfirmed) return;
    try {
      setBusy(true);
      await update.mutateAsync({ id: item.profile.id, body: { isArchived: archiving } });
      onClose();
    } catch (err) {
      showRotaError(err);
    } finally {
      setBusy(false);
    }
  };

  const locationItems = locations.map((l) => ({ id: l.id, name: l.name }));
  const managedItems = locationItems.filter((l) => values.locationIds.includes(l.id));

  return (
    <PopupLayout
      title={isCreate ? "Add person" : item?.user.name || "Edit person"}
      subtitle={
        isAdmin
          ? undefined
          : "As a manager you can change job roles, default role, working days and order."
      }
      maxWidthClassName="max-w-2xl"
      onClose={onClose}
    >
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Name" htmlFor="staff-name" error={errors.name}>
            <input
              id="staff-name"
              className={fieldClass}
              value={values.name}
              disabled={!isCreate}
              onChange={(e) => patch({ name: e.target.value })}
            />
          </Field>
          <Field label="Email" htmlFor="staff-email" error={errors.email}>
            <input
              id="staff-email"
              type="email"
              className={fieldClass}
              value={values.email}
              disabled={!isCreate}
              onChange={(e) => patch({ email: e.target.value })}
            />
            {!isCreate && isAdmin && item && (
              <ChangeLinkedAccount item={item} onDone={onClose} />
            )}
          </Field>
          <Field label="Level" htmlFor="staff-level">
            <select
              id="staff-level"
              className={fieldClass}
              value={values.level}
              disabled={!adminFields}
              onChange={(e) => setValues((v) => setLevel(v, e.target.value as RotaLevel))}
            >
              {LEVELS.map((l) => (
                <option key={l.value} value={l.value}>
                  {l.label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Allowance (days)" htmlFor="staff-allowance" error={errors.allowance}>
            <input
              id="staff-allowance"
              type="text"
              inputMode="decimal"
              placeholder="Not set"
              className={fieldClass}
              value={values.allowance}
              disabled={!adminFields}
              onChange={(e) => patch({ allowance: e.target.value })}
            />
          </Field>
        </div>

        <Field label="Locations">
          <CheckList
            items={locationItems}
            selected={values.locationIds}
            disabled={!adminFields}
            onToggle={(id) => setValues((v) => toggleLocation(v, id))}
            empty="No locations yet"
          />
        </Field>

        {values.level === "manager" && (
          <Field label="Managed locations" error={errors.managedLocationIds}>
            <CheckList
              items={managedItems}
              selected={values.managedLocationIds}
              disabled={!adminFields}
              onToggle={(id) => setValues((v) => toggleManagedLocation(v, id))}
              empty="Choose locations above first"
            />
          </Field>
        )}

        <Field label="Job roles">
          <CheckList
            items={jobRoles.map((r) => ({ id: r.id, name: r.name, colour: r.colour }))}
            selected={values.jobRoleIds}
            onToggle={(id) => setValues((v) => toggleJobRole(v, id))}
            empty="No job roles yet"
          />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Default role" htmlFor="staff-default-role">
            <select
              id="staff-default-role"
              className={fieldClass}
              value={values.defaultJobRoleId}
              onChange={(e) => patch({ defaultJobRoleId: e.target.value })}
            >
              <option value="">None</option>
              {roleOptions.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          </Field>
          {!isCreate && (
            <Field label="Order" htmlFor="staff-order" error={errors.sortOrder}>
              <input
                id="staff-order"
                type="text"
                inputMode="numeric"
                className={fieldClass}
                value={values.sortOrder}
                onChange={(e) => patch({ sortOrder: e.target.value })}
              />
            </Field>
          )}
        </div>

        <Field label="Working days">
          <WorkingDaysPicker
            value={values.workingDays}
            onToggle={(i) => setValues((v) => toggleDay(v, i))}
          />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Start date" htmlFor="staff-start">
            <input
              id="staff-start"
              type="date"
              className={fieldClass}
              value={values.startDate}
              disabled={!adminFields}
              onChange={(e) => patch({ startDate: e.target.value })}
            />
          </Field>
          {!isCreate && (
            <Field label="Final date" htmlFor="staff-final" error={errors.finalDate}>
              <input
                id="staff-final"
                type="date"
                className={fieldClass}
                value={values.finalDate}
                disabled={!adminFields}
                onChange={(e) => patch({ finalDate: e.target.value })}
              />
            </Field>
          )}
        </div>

        {!isCreate && (
          <Field label="Allowance by year">
            <div className="flex flex-col gap-2">
              {values.overrides.map((row, i) => (
                <div key={i} className="flex flex-col gap-1">
                  <div className="flex items-center gap-2">
                    <input
                      aria-label={`Override year ${i + 1}`}
                      className={`${fieldClass} w-28`}
                      placeholder="Year"
                      value={row.year}
                      disabled={!adminFields}
                      onChange={(e) =>
                        patch({
                          overrides: values.overrides.map((r, j) =>
                            j === i ? { ...r, year: e.target.value } : r,
                          ),
                        })
                      }
                    />
                    <input
                      aria-label={`Override days ${i + 1}`}
                      className={`${fieldClass} w-28`}
                      placeholder="Days"
                      inputMode="decimal"
                      value={row.days}
                      disabled={!adminFields}
                      onChange={(e) =>
                        patch({
                          overrides: values.overrides.map((r, j) =>
                            j === i ? { ...r, days: e.target.value } : r,
                          ),
                        })
                      }
                    />
                    {adminFields && (
                      <button
                        type="button"
                        className={ghostBtn}
                        onClick={() =>
                          patch({ overrides: values.overrides.filter((_, j) => j !== i) })
                        }
                      >
                        Remove
                      </button>
                    )}
                  </div>
                  {errors[`override-${i}`] && (
                    <span role="alert" className="text-xs text-rose-500">
                      {errors[`override-${i}`]}
                    </span>
                  )}
                </div>
              ))}
              {adminFields && (
                <button
                  type="button"
                  className={`${ghostBtn} self-start`}
                  onClick={() =>
                    patch({
                      overrides: [
                        ...values.overrides,
                        { year: String(new Date().getFullYear() + 1), days: "" },
                      ],
                    })
                  }
                >
                  Add year
                </button>
              )}
              {!adminFields && values.overrides.length === 0 && (
                <span className="text-xs text-fg-subtle">None</span>
              )}
            </div>
          </Field>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
          <div>
            {!isCreate && isAdmin && (
              <button type="button" className={ghostBtn} disabled={busy} onClick={onArchive}>
                {item?.profile.isArchived ? "Restore person" : "Archive person"}
              </button>
            )}
          </div>
          <div className="flex gap-2">
            <button type="button" className={ghostBtn} onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className={primaryBtn} disabled={busy}>
              {isCreate ? "Add person" : "Save"}
            </button>
          </div>
        </div>
      </form>
    </PopupLayout>
  );
}
