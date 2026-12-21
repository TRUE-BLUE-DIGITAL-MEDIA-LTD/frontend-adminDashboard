import { useState, type FormEvent } from "react";
import PopupLayout from "../../../layouts/PopupLayout";
import type { RotaLocation } from "../../../models";
import { timezones } from "../../../data/timezones";
import { useCreateRotaLocation, useUpdateRotaLocation } from "../../../react-query/rota";
import {
  DEFAULT_RADIUS_METERS,
  MAX_RADIUS_METERS,
  MIN_RADIUS_METERS,
  mapUrl,
  parseLatLng,
} from "../attendance/attendance.logic";
import { GeoError, getPosition } from "../../../utils/rota/geolocation";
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
  const hadPin = typeof location?.latitude === "number" && typeof location?.longitude === "number";
  const [position, setPosition] = useState(hadPin ? `${location!.latitude}, ${location!.longitude}` : "");
  const [radius, setRadius] = useState(String(location?.radiusMeters ?? DEFAULT_RADIUS_METERS));
  const [pinError, setPinError] = useState("");
  const [locating, setLocating] = useState(false);
  const pin = position.trim() ? parseLatLng(position) : null;

  const useMyPosition = async () => {
    setPinError("");
    setLocating(true);
    try {
      const here = await getPosition();
      setPosition(`${here.latitude.toFixed(6)}, ${here.longitude.toFixed(6)}`);
    } catch (err) {
      setPinError(err instanceof GeoError ? err.message : "Could not get your location.");
    } finally {
      setLocating(false);
    }
  };

  /** The pin fields to send, or null when the form has an error (already shown). */
  const pinBody = () => {
    if (!position.trim()) return hadPin ? { latitude: null, longitude: null, radiusMeters: null } : {};
    if (!pin) {
      setPinError("Enter the position as latitude, longitude or paste a Google Maps link");
      return null;
    }
    const metres = Number(radius);
    if (!Number.isInteger(metres) || metres < MIN_RADIUS_METERS || metres > MAX_RADIUS_METERS) {
      setPinError(`Radius must be a whole number from ${MIN_RADIUS_METERS} to ${MAX_RADIUS_METERS} metres`);
      return null;
    }
    return { latitude: pin.latitude, longitude: pin.longitude, radiusMeters: metres };
  };
  const options = timezones.includes(timezone) ? timezones : [timezone, ...timezones];

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return setError("Name is required");
    setError("");
    setPinError("");
    const pinFields = pinBody();
    if (!pinFields) return;
    try {
      if (location) {
        await update.mutateAsync({ id: location.id, body: { name: name.trim(), timezone, ...pinFields } });
      } else {
        await create.mutateAsync({ name: name.trim(), timezone, ...pinFields });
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
        <fieldset className="flex flex-col gap-3 rounded-xl border border-line p-3">
          <legend className="px-1 text-xs font-semibold uppercase tracking-wide text-fg-subtle">
            Attendance area
          </legend>
          <p className="text-xs text-fg-muted">
            Clock-ins and clock-outs further than the radius from this position are marked Off-site for managers.
            Nobody is blocked. Leave the position empty for no check.
          </p>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="location-position" className={labelClass}>
              Map position
            </label>
            <input
              id="location-position"
              className={fieldClass}
              value={position}
              placeholder="13.7563, 100.5018 or a Google Maps link"
              onChange={(e) => setPosition(e.target.value)}
            />
            <div className="flex flex-wrap items-center gap-3">
              <button type="button" className={ghostBtn} onClick={useMyPosition} disabled={locating}>
                {locating ? "Getting your location…" : "Use my current position"}
              </button>
              {pin && (
                <a
                  href={mapUrl({ ...pin, accuracyMeters: 0 })}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sm font-medium text-main-color hover:underline"
                >
                  Check on map
                </a>
              )}
            </div>
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="location-radius" className={labelClass}>
              Allowed radius (metres)
            </label>
            <input
              id="location-radius"
              type="number"
              inputMode="numeric"
              min={MIN_RADIUS_METERS}
              max={MAX_RADIUS_METERS}
              step={10}
              className={fieldClass}
              value={radius}
              disabled={!position.trim()}
              onChange={(e) => setRadius(e.target.value)}
            />
          </div>
          {pinError && (
            <span role="alert" className="text-xs text-rose-500">
              {pinError}
            </span>
          )}
        </fieldset>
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
          <table className="w-full min-w-[600px] text-left text-sm">
            <thead className="border-b border-line text-[11px] font-semibold uppercase tracking-wider text-fg-subtle">
              <tr>
                <th className="px-5 py-3">Name</th>
                <th className="px-3 py-3">Timezone</th>
                <th className="px-3 py-3">Attendance area</th>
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
                  <td className="px-3 py-3 text-fg-muted">
                    {typeof l.latitude === "number" && typeof l.longitude === "number" ? (
                      <a
                        href={mapUrl({ latitude: l.latitude, longitude: l.longitude, accuracyMeters: 0 })}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-medium text-main-color hover:underline"
                      >
                        {`Within ${l.radiusMeters ?? DEFAULT_RADIUS_METERS} m`}
                      </a>
                    ) : (
                      "Not set"
                    )}
                  </td>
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
