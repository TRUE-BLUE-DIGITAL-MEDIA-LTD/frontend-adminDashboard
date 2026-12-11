import { useState, type FormEvent } from "react";
import PopupLayout from "../../../layouts/PopupLayout";
import type { RotaJobRole } from "../../../models";
import { useCreateRotaJobRole, useUpdateRotaJobRole } from "../../../react-query/rota";
import {
  fieldClass,
  ghostBtn,
  labelClass,
  primaryBtn,
  showRotaError,
} from "./notify";

type Props = {
  jobRoles: RotaJobRole[];
  isLoading: boolean;
  canEdit: boolean;
};

/** <input type="color"> only accepts #rrggbb; the API also allows #rgb. */
function toSixDigit(colour: string): string {
  const m = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/i.exec(colour);
  return m ? `#${m[1]}${m[1]}${m[2]}${m[2]}${m[3]}${m[3]}` : colour;
}

function JobRoleDialog({
  role,
  onClose,
}: {
  role: RotaJobRole | null;
  onClose: () => void;
}) {
  const create = useCreateRotaJobRole();
  const update = useUpdateRotaJobRole();
  const [name, setName] = useState(role?.name ?? "");
  const [colour, setColour] = useState(toSixDigit(role?.colour ?? "#3498db"));
  const [breakMinutes, setBreakMinutes] = useState(String(role?.defaultBreakMinutes ?? 0));
  const [errors, setErrors] = useState<{ name?: string; breakMinutes?: string }>({});

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const found: typeof errors = {};
    if (!name.trim()) found.name = "Name is required";
    const mins = Number(breakMinutes);
    if (!/^\d+$/.test(breakMinutes.trim()) || mins > 1440) {
      found.breakMinutes = "Use a whole number from 0 to 1440";
    }
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    const body = { name: name.trim(), colour, defaultBreakMinutes: mins };
    try {
      if (role) await update.mutateAsync({ id: role.id, body });
      else await create.mutateAsync(body);
      onClose();
    } catch (err) {
      showRotaError(err);
    }
  };

  return (
    <PopupLayout
      title={role ? "Edit job role" : "Add job role"}
      maxWidthClassName="max-w-md"
      onClose={onClose}
    >
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="role-name" className={labelClass}>
            Name
          </label>
          <input
            id="role-name"
            className={fieldClass}
            value={name}
            maxLength={100}
            onChange={(e) => setName(e.target.value)}
          />
          {errors.name && (
            <span role="alert" className="text-xs text-rose-500">
              {errors.name}
            </span>
          )}
        </div>
        <div className="flex gap-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="role-colour" className={labelClass}>
              Colour
            </label>
            <input
              id="role-colour"
              type="color"
              className="h-10 w-16 cursor-pointer rounded-lg border border-line bg-transparent p-1"
              value={colour}
              onChange={(e) => setColour(e.target.value)}
            />
          </div>
          <div className="flex flex-1 flex-col gap-1.5">
            <label htmlFor="role-break" className={labelClass}>
              Default break (minutes)
            </label>
            <input
              id="role-break"
              inputMode="numeric"
              className={fieldClass}
              value={breakMinutes}
              onChange={(e) => setBreakMinutes(e.target.value)}
            />
            {errors.breakMinutes && (
              <span role="alert" className="text-xs text-rose-500">
                {errors.breakMinutes}
              </span>
            )}
          </div>
        </div>
        <div className="flex justify-end gap-2">
          <button type="button" className={ghostBtn} onClick={onClose}>
            Cancel
          </button>
          <button
            type="submit"
            className={primaryBtn}
            disabled={create.isPending || update.isPending}
          >
            Save
          </button>
        </div>
      </form>
    </PopupLayout>
  );
}

export default function JobRoleList({ jobRoles, isLoading, canEdit }: Props) {
  const update = useUpdateRotaJobRole();
  const [dialog, setDialog] = useState<RotaJobRole | "new" | null>(null);

  const toggleArchive = async (r: RotaJobRole) => {
    try {
      await update.mutateAsync({ id: r.id, body: { isArchived: !r.isArchived } });
    } catch (err) {
      showRotaError(err);
    }
  };

  return (
    <div>
      {dialog && (
        <JobRoleDialog role={dialog === "new" ? null : dialog} onClose={() => setDialog(null)} />
      )}
      {canEdit && (
        <div className="flex justify-end px-5 py-3">
          <button type="button" className={primaryBtn} onClick={() => setDialog("new")}>
            Add job role
          </button>
        </div>
      )}
      {isLoading ? (
        <div className="animate-pulse space-y-3 p-5" aria-busy="true">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="h-10 rounded bg-panel-raised" />
          ))}
        </div>
      ) : jobRoles.length === 0 ? (
        <p className="px-5 py-10 text-center text-sm text-fg-subtle">No job roles yet.</p>
      ) : (
        <div className="w-full overflow-x-auto">
          <table className="w-full min-w-[480px] text-left text-sm">
            <thead className="border-b border-line text-[11px] font-semibold uppercase tracking-wider text-fg-subtle">
              <tr>
                <th className="px-5 py-3">Name</th>
                <th className="px-3 py-3">Default break</th>
                {canEdit && <th className="px-5 py-3 text-right">Actions</th>}
              </tr>
            </thead>
            <tbody>
              {jobRoles.map((r) => (
                <tr key={r.id} className="border-b border-line hover:bg-hover">
                  <td className="px-5 py-3 font-medium text-fg">
                    <span className="inline-flex items-center gap-2">
                      <span
                        aria-hidden
                        className="h-3 w-3 rounded-full"
                        style={{ backgroundColor: r.colour }}
                      />
                      {r.name}
                    </span>
                    {r.isArchived && (
                      <span className="ml-2 rounded-full border border-line px-2 py-0.5 text-xs text-fg-subtle">
                        Archived
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-3 text-fg-muted">{r.defaultBreakMinutes} min</td>
                  {canEdit && (
                    <td className="px-5 py-3">
                      <div className="flex justify-end gap-2">
                        <button type="button" className={ghostBtn} onClick={() => setDialog(r)}>
                          Edit
                        </button>
                        <button
                          type="button"
                          className={ghostBtn}
                          disabled={update.isPending}
                          onClick={() => toggleArchive(r)}
                        >
                          {r.isArchived ? "Restore" : "Archive"}
                        </button>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
