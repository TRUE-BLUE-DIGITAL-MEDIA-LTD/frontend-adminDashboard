import { useRouter } from "next/router";
import { useMemo } from "react";
import RotaTabs from "../../components/rota/RotaTabs";
import RotaGrid from "../../components/rota/grid/RotaGrid";
import RotaToolbar from "../../components/rota/grid/RotaToolbar";
import {
  canManageLocation,
  parseGridState,
  stateToQuery,
  stepDate,
  type GridView,
} from "../../components/rota/grid/gridState";
import { ghostBtn } from "../../components/rota/staff/notify";
import DashboardLayout from "../../layouts/dashboardLayout";
import type { RotaMe, User } from "../../models";
import {
  useLeaveCalendar,
  useRotaMe,
  useRotaShifts,
  useRotaStaff,
} from "../../react-query/rota";
import { getRotaServerSideProps } from "../../utils/rota/serverGuard";

export const getServerSideProps = getRotaServerSideProps("any");

type Props = { user: User; me: RotaMe | null };

function RotaPage({ user, me: serverMe }: Props) {
  const router = useRouter();
  const meQuery = useRotaMe();
  const me = meQuery.data ?? serverMe;
  const locations = me?.locations ?? [];

  const state = useMemo(
    () => parseGridState(router.query, locations, new Date()),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [router.query, me],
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

  const go = (
    patch: Partial<Pick<typeof state, "locationId" | "view" | "date">>,
  ) =>
    router.replace(
      {
        pathname: router.pathname,
        query: stateToQuery({ ...state, ...patch }),
      },
      undefined,
      { shallow: true },
    );

  const error = staff.error || shifts.error || leave.error;
  // Placeholder data keeps the previous period on screen while the next one loads.
  const refreshing = shifts.isFetching || leave.isFetching;
  const loading = staff.isLoading || shifts.isLoading || leave.isLoading;

  return (
    <DashboardLayout user={user}>
      <div className="flex w-full min-w-0 max-w-7xl flex-col gap-4 text-fg">
        <RotaTabs />
        <div className="min-w-0 overflow-hidden rounded-2xl border border-line bg-panel">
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
          />

          {error && (
            <div
              role="alert"
              className="flex items-center justify-between gap-3 px-5 py-3 text-sm text-rose-500"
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
            <div className="px-5 py-10 text-center text-sm text-fg-muted">
              You are not assigned to any location yet.
            </div>
          ) : error ? null : loading ? (
            <div className="px-5 py-10 text-center text-sm text-fg-muted">
              Loading rota…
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
              />
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}

export default RotaPage;
