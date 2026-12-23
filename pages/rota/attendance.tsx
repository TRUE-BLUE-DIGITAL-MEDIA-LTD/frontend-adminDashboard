import moment from "moment-timezone";
import { useMemo, useState } from "react";
import RotaShell from "../../components/rota/RotaShell";
import AttendanceDayTable, { rowKey } from "../../components/rota/attendance/AttendanceDayTable";
import AttendanceEditor, { staffOptions } from "../../components/rota/attendance/AttendanceEditor";
import { shiftDate } from "../../components/rota/attendance/attendance.logic";
import { fieldClass, ghostBtn, primaryBtn } from "../../components/rota/staff/notify";
import { isFullItem } from "../../components/rota/staff/StaffTable";
import { canEditStaff } from "../../components/rota/staff/staffForm.logic";
import DashboardLayout from "../../layouts/dashboardLayout";
import type { AttendanceDayRow, DateStr, RotaMe, User } from "../../models";
import { useAttendanceDay, useRotaMe, useRotaStaff } from "../../react-query/rota";
import { shiftLocalDate } from "../../utils/rota/grid";
import { getRotaServerSideProps } from "../../utils/rota/serverGuard";

export const getServerSideProps = getRotaServerSideProps("manager");

type Props = { user: User; me: RotaMe | null };
type Editing = { mode: "add" | "edit"; row: AttendanceDayRow | null } | null;

/** "Mon 21 Dec" */
const dayLabel = (date: DateStr) => moment.utc(date, "YYYY-MM-DD", true).format("ddd D MMM");

function AttendancePage({ user, me: serverMe }: Props) {
  const meQuery = useRotaMe();
  const me = meQuery.data ?? serverMe;
  const isAdmin = user.role === "admin" || !!me?.isRotaAdmin || me?.level === "admin";
  // Only locations this person may see attendance for: all for an admin, managed ones for a manager.
  const locations = useMemo(() => {
    const all = me?.locations ?? [];
    if (isAdmin) return all;
    const managedIds = me?.profile?.managedLocationIds ?? [];
    return all.filter((l) => managedIds.includes(l.id));
  }, [me, isAdmin]);

  const [chosenLocationId, setChosenLocationId] = useState("");
  // null = today, which depends on the selected location's timezone.
  const [chosenDate, setChosenDate] = useState<DateStr | null>(null);
  const [editing, setEditing] = useState<Editing>(null);

  const location = locations.find((l) => l.id === chosenLocationId) ?? locations[0];
  const locationId = location?.id ?? "";
  const timezone = location?.timezone || "UTC";
  const date = chosenDate ?? shiftLocalDate(new Date().toISOString(), timezone);

  const day = useAttendanceDay({ locationId, date });
  const staff = useRotaStaff(locationId || undefined, false, { enabled: !!locationId });

  // People the manager may enter attendance for here: the day's rows plus the rest of the
  // location's staff. The server refuses a manager's own record and admin-level people.
  const options = useMemo(() => {
    const others = (staff.data ?? [])
      .filter(isFullItem)
      .filter(
        (i) =>
          !i.profile.isArchived &&
          i.profile.locationIds.includes(locationId) &&
          canEditStaff(i.profile, isAdmin, me?.profile?.id),
      )
      .map((i) => ({ id: i.profile.id, name: i.user.name }));
    return staffOptions(day.data?.rows ?? [], others);
  }, [staff.data, day.data, locationId, isAdmin, me?.profile?.id]);

  const step = (days: number) => setChosenDate(shiftDate(date, days));
  // A row with nothing clocked opens the add form pre-filled from its shift.
  const onSelect = (row: AttendanceDayRow) => setEditing({ mode: row.records.length === 0 ? "add" : "edit", row });

  return (
    <DashboardLayout user={user}>
      <RotaShell>
        <div className="overflow-hidden rounded-2xl border border-line bg-panel">
          <header className="flex flex-col gap-3 border-b border-line px-5 py-4 md:flex-row md:items-center md:justify-between">
            <div className="flex flex-wrap items-center gap-3">
              <div className="inline-flex items-center gap-1" role="group" aria-label="Day">
                <button type="button" aria-label="Previous day" className={ghostBtn} onClick={() => step(-1)}>
                  ‹
                </button>
                <span className="min-w-28 text-center text-sm font-semibold tabular-nums">{dayLabel(date)}</span>
                <button type="button" aria-label="Next day" className={ghostBtn} onClick={() => step(1)}>
                  ›
                </button>
              </div>
              <select
                aria-label="Location"
                className={`${fieldClass} !w-auto max-w-full`}
                value={locationId}
                onChange={(e) => setChosenLocationId(e.target.value)}
              >
                {locations.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              className={primaryBtn}
              onClick={() => setEditing({ mode: "add", row: null })}
              disabled={!locationId}
            >
              Add record
            </button>
          </header>
          {!locationId ? (
            <p className="px-5 py-10 text-center text-sm text-fg-subtle">No locations to show.</p>
          ) : day.error ? (
            <div role="alert" className="flex items-center justify-between gap-3 px-5 py-3 text-sm text-rose-500">
              <span>Could not load attendance for this day. Please try again.</span>
              <button type="button" className={ghostBtn} onClick={() => day.refetch()}>
                Retry
              </button>
            </div>
          ) : (
            <AttendanceDayTable day={day.data} timezone={timezone} isLoading={day.isLoading} onSelect={onSelect} />
          )}
        </div>
      </RotaShell>

      {editing && locationId && (
        <AttendanceEditor
          key={`${editing.mode}:${editing.row ? rowKey(editing.row) : "new"}`}
          mode={editing.mode}
          row={editing.row}
          staff={options}
          locationId={locationId}
          timezone={timezone}
          date={date}
          onClose={() => setEditing(null)}
        />
      )}
    </DashboardLayout>
  );
}

export default AttendancePage;
