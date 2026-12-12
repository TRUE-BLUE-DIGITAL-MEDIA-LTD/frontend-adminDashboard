import { useState, type FormEvent } from "react";
import PopupLayout from "../../../layouts/PopupLayout";
import type { RotaLocation } from "../../../models";
import { timezones } from "../../../data/timezones";
import { useCreateRotaLocation, useUpdateRotaLocation } from "../../../react-query/rota";
import {
  fieldClass,
  ghostBtn,
  labelClass,
  primaryBtn,
  showRotaError,
} from "./notify";

type Props = {
  locations: RotaLocation[];
  isLoading: boolean;
  canEdit: boolean;
};

function LocationDialog({
  location,
  onClose,
}: {
  location: RotaLocation | null;
  onClose: () => void;
}) {
  const create = useCreateRotaLocation();
  const update = useUpdateRotaLocation();
  const [name, setName] = useState(location?.name ?? "");
  const [timezone, setTimezone] = useState(location?.timezone ?? "UTC");
  const [error, setError] = useState("");
  const options = timezones.includes(timezone) ? timezones : [timezone, ...timezones];

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return setError("Name is required");
    setError("");
    try {
      if (location) {
        await update.mutateAsync({ id: location.id, body: { name: name.trim(), timezone } });
      } else {
        await create.mutateAsync({ name: name.trim(), timezone });
      }
      onClose();
    } catch (err) {
      showRotaError(err);
    }
  };

  return (
    <PopupLayout
      title={location ? "Edit location" : "Add location"}
      maxWidthClassName="max-w-md"
      onClose={onClose}
    >
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="location-name" className={labelClass}>
            Name
          </label>
          <input
            id="location-name"
            className={fieldClass}
            value={name}
            maxLength={100}
            onChange={(e) => setName(e.target.value)}
          />
          {error && (
            <span role="alert" className="text-xs text-rose-500">
              {error}
            </span>
          )}
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="location-timezone" className={labelClass}>
            Timezone
          </label>
          <select
            id="location-timezone"
            className={fieldClass}
            value={timezone}
            onChange={(e) => setTimezone(e.target.value)}
          >
            {options.map((tz) => (
              <option key={tz} value={tz}>
                {tz}
              </option>
            ))}
          </select>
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

export default function LocationList({ locations, isLoading, canEdit }: Props) {
  const update = useUpdateRotaLocation();
  const [dialog, setDialog] = useState<RotaLocation | "new" | null>(null);

  const toggleArchive = async (l: RotaLocation) => {
    try {
      await update.mutateAsync({ id: l.id, body: { isArchived: !l.isArchived } });
    } catch (err) {
      showRotaError(err);
    }
  };

  return (
    <div>
      {dialog && (
        <LocationDialog
          location={dialog === "new" ? null : dialog}
          onClose={() => setDialog(null)}
        />
      )}
      {canEdit && (
        <div className="flex justify-end px-5 py-3">
          <button type="button" className={primaryBtn} onClick={() => setDialog("new")}>
            Add location
          </button>
        </div>
      )}
      {isLoading ? (
        <div className="animate-pulse space-y-3 p-5" aria-busy="true">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="h-10 rounded bg-panel-raised" />
          ))}
        </div>
      ) : locations.length === 0 ? (
        <p className="px-5 py-10 text-center text-sm text-fg-subtle">No locations yet.</p>
      ) : (
        <div className="w-full overflow-x-auto">
          <table className="w-full min-w-[480px] text-left text-sm">
            <thead className="border-b border-line text-[11px] font-semibold uppercase tracking-wider text-fg-subtle">
              <tr>
                <th className="px-5 py-3">Name</th>
                <th className="px-3 py-3">Timezone</th>
                {canEdit && <th className="px-5 py-3 text-right">Actions</th>}
              </tr>
            </thead>
            <tbody>
              {locations.map((l) => (
                <tr key={l.id} className="border-b border-line hover:bg-hover">
                  <td className="px-5 py-3 font-medium text-fg">
                    {l.name}
                    {l.isArchived && (
                      <span className="ml-2 rounded-full border border-line px-2 py-0.5 text-xs text-fg-subtle">
                        Archived
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-3 text-fg-muted">{l.timezone}</td>
                  {canEdit && (
                    <td className="px-5 py-3">
                      <div className="flex justify-end gap-2">
                        <button type="button" className={ghostBtn} onClick={() => setDialog(l)}>
                          Edit
                        </button>
                        <button
                          type="button"
                          className={ghostBtn}
                          disabled={update.isPending}
                          onClick={() => toggleArchive(l)}
                        >
                          {l.isArchived ? "Restore" : "Archive"}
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
