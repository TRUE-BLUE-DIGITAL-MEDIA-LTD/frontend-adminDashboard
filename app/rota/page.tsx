"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useCallback, useMemo, useState } from "react";
import { FiLock } from "react-icons/fi";
import withAuth from "../../components/auth/withAuth";
import RotaShell from "../../components/rota/RotaShell";
import CopyWeekButton from "../../components/rota/grid/CopyWeekButton";
import PublishButton from "../../components/rota/grid/PublishButton";
import RotaGrid from "../../components/rota/grid/RotaGrid";
import RotaLegend from "../../components/rota/grid/RotaLegend";
import RotaToolbar from "../../components/rota/grid/RotaToolbar";
import ShiftEditor, { type EditorPerson } from "../../components/rota/grid/ShiftEditor";
import { useShiftDrop } from "../../components/rota/grid/useShiftDrag";
import {
  canManageLocation,
  parseGridState,
  stateToQuery,
  stepDate,
  type GridView,
} from "../../components/rota/grid/gridState";
import { ghostBtn } from "../../components/rota/staff/notify";
import DashboardLayout from "../../layouts/dashboardLayout";
import type { RotaMe, RotaShift, User } from "../../models";
import {
  useLeaveCalendar,
  useRotaMe,
  useRotaShifts,
  useRotaStaff,
} from "../../react-query/rota";
import { toastError } from "../../components/rota/grid/gridToast";
import { shiftLocalDate } from "../../utils/rota/grid";

type Props = { user: User; me: RotaMe | null };

function RotaPage({ user, me: serverMe }: Props) {
  const pathname = usePathname() ?? "";
  const searchParams = useSearchParams();
  const meQuery = useRotaMe();
  const me = meQuery.data ?? serverMe;
  const locations = me?.locations ?? [];

  const state = useMemo(
    () => {
      // get() takes the first of a repeated key, as parseGridState does with an array.
      const query = {
        location: searchParams?.get("location") ?? undefined,
        view: searchParams?.get("view") ?? undefined,
        date: searchParams?.get("date") ?? undefined,
      };
      return parseGridState(query, locations, new Date());
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [searchParams, me],
  );
  const canEdit = canManageLocation(me, state.locationId);
  const locationId = state.locationId ?? "";

  const staff = useRotaStaff(state.locationId ?? undefined, false, {
    enabled: !!state.locationId,
  });
  const shifts = useRotaShifts(
    { locationId, from: state.from, to: state.to },
    { keepPrevious: true },
  );
  const leave = useLeaveCalendar(
    { locationId, from: state.from, to: state.to },
    { keepPrevious: true },
  );

  // Editing: managers of a non-archived location only (an archived location is read-only).
  const editable = canEdit && !!state.locationId && !state.location?.isArchived;
  const [editor, setEditor] = useState<{ staffId: string; date: string; shift: RotaShift | null } | null>(null);
  const people = useMemo(() => {
    const map = new Map<string, EditorPerson>();
    for (const item of staff.data ?? []) {
      map.set(item.profile.id, {
        id: item.profile.id,
        name: item.user.name,
        jobRoleIds: "jobRoleIds" in item.profile ? item.profile.jobRoleIds : [],
      });
    }
    return map;
  }, [staff.data]);
  const openCell = useCallback(
    (staffId: string, date: string) => setEditor({ staffId, date, shift: null }),
    [],
  );
  const openShift = useCallback(
    (shift: RotaShift) => {
      if (!people.has(shift.staffId)) {
        toastError("This person is no longer at this location");
        return;
      }
      setEditor({ staffId: shift.staffId, date: shiftLocalDate(shift.startAt, state.timezone), shift });
    },
    [state.timezone, people],
  );
  const onShiftDrop = useShiftDrop({ locationId, from: state.from, to: state.to, timezone: state.timezone });
  const editorPerson = editor ? people.get(editor.staffId) : undefined;

  // Changes the address only: no navigation, no scroll and no new history entry.
  const go = (
    patch: Partial<Pick<typeof state, "locationId" | "view" | "date">>,
  ) => {
    const query = new URLSearchParams(stateToQuery({ ...state, ...patch }));
    window.history.replaceState(null, "", `${pathname}?${query}`);
  };

  const error = staff.error || shifts.error || leave.error;
  // Placeholder data keeps the previous period on screen while the next one loads.
  const refreshing = shifts.isFetching || leave.isFetching;
  const loading = staff.isLoading || shifts.isLoading || leave.isLoading;

  return (
    <DashboardLayout user={user}>
      <RotaShell>
        <div className="min-w-0 overflow-hidden rounded-2xl border border-line bg-panel shadow-sm">
          <RotaToolbar
            locations={locations}
            locationId={state.locationId}
            view={state.view}
            from={state.from}
            to={state.to}
            onLocation={(id) => go({ locationId: id })}
            onView={(view: GridView) => go({ view })}
            onPrev={() => go({ date: stepDate(state.date, state.view, -1) })}
            onNext={() => go({ date: stepDate(state.date, state.view, 1) })}
            onToday={() => go({ date: state.today })}
            isCurrent={state.days.includes(state.today)}
            actions={
              editable ? (
                <>
                  {state.view === "week" && (
                    <CopyWeekButton locationId={locationId} weekStart={state.from} />
                  )}
                  <PublishButton
                    locationId={locationId}
                    from={state.from}
                    to={state.to}
                    timezone={state.timezone}
                    shifts={shifts.data ?? []}
                    busy={shifts.isPlaceholderData || shifts.isFetching}
                  />
                </>
              ) : undefined
            }
          />

          {canEdit && state.location?.isArchived && (
            <div className="flex items-center gap-2 border-b border-amber-500/30 bg-amber-500/10 px-5 py-2.5 text-sm text-amber-800 dark:text-amber-500">
              <FiLock aria-hidden="true" className="shrink-0" size={14} />
              This location is archived, so its rota is read-only.
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="flex items-center justify-between gap-3 border-b border-rose-500/30 bg-rose-500/10 px-5 py-3 text-sm text-rose-500"
            >
              <span>Could not load the rota. Please try again.</span>
              <button
                type="button"
                className={ghostBtn}
                onClick={() => {
                  staff.refetch();
                  shifts.refetch();
                  leave.refetch();
                }}
              >
                Retry
              </button>
            </div>
          )}

          {!state.locationId ? (
            <div className="px-5 py-14 text-center text-sm text-fg-muted">
              You are not assigned to any location yet.
            </div>
          ) : error ? null : loading ? (
            <div role="status" aria-label="Loading rota" className="animate-pulse">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="flex items-center gap-3 border-b border-line px-5 py-5">
                  <span className="h-9 w-9 shrink-0 rounded-full bg-surface" />
                  <span className="h-3 w-32 shrink-0 rounded bg-surface" />
                  <span className="h-10 flex-1 rounded-lg bg-surface/70" />
                </div>
              ))}
            </div>
          ) : (
            <div
              aria-busy={refreshing}
              className={`transition-opacity ${refreshing ? "opacity-60" : ""}`}
            >
              <RotaGrid
                days={state.days}
                view={state.view}
                today={state.today}
                timezone={state.timezone}
                staff={staff.data ?? []}
                shifts={shifts.data ?? []}
                leave={leave.data ?? []}
                jobRoles={me?.jobRoles ?? []}
                canEdit={canEdit}
                onCellClick={editable ? openCell : undefined}
                onShiftClick={editable ? openShift : undefined}
                onShiftDrop={editable && state.view === "week" ? onShiftDrop : undefined}
              />
              {(staff.data?.length ?? 0) > 0 && (
                <RotaLegend canEdit={canEdit} showMoveTip={editable && state.view === "week"} />
              )}
            </div>
          )}
        </div>
      </RotaShell>
      {editor && editorPerson && (
        <ShiftEditor
          key={editor.shift?.id ?? `${editor.staffId}|${editor.date}`}
          locationId={locationId}
          timezone={state.timezone}
          person={editorPerson}
          date={editor.date}
          shift={editor.shift}
          jobRoles={me?.jobRoles ?? []}
          onClose={() => setEditor(null)}
        />
      )}
    </DashboardLayout>
  );
}

export default withAuth(RotaPage, { rota: "any" });
