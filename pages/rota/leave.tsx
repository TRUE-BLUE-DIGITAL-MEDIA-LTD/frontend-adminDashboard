import { useMemo, useState } from "react";
import RotaTabs from "../../components/rota/RotaTabs";
import AddLeaveDrawer from "../../components/rota/leave/AddLeaveDrawer";
import DecideLeaveDialog from "../../components/rota/leave/DecideLeaveDialog";
import LeaveSummaryTable from "../../components/rota/leave/LeaveSummaryTable";
import PendingRequests from "../../components/rota/leave/PendingRequests";
import StaffLeaveList from "../../components/rota/leave/StaffLeaveList";
import { fieldClass, ghostBtn, primaryBtn } from "../../components/rota/staff/notify";
import { isFullItem } from "../../components/rota/staff/StaffTable";
import DashboardLayout from "../../layouts/dashboardLayout";
import type { AllowanceOverride, LeaveSummaryRow, PendingLeave, RotaMe, User } from "../../models";
import { useLeaveSummary, usePendingLeave, useRotaMe, useRotaStaff } from "../../react-query/rota";
import { getRotaServerSideProps } from "../../utils/rota/serverGuard";

export const getServerSideProps = getRotaServerSideProps("manager");

type Props = { user: User; me: RotaMe | null };
type Deciding = { leave: PendingLeave; approve: boolean } | null;

function LeavePage({ user, me: serverMe }: Props) {
  const meQuery = useRotaMe();
  const me = meQuery.data ?? serverMe;
  const locations = me?.locations ?? [];

  const [year, setYear] = useState(() => new Date().getUTCFullYear());
  const [locationId, setLocationId] = useState("");
  const [deciding, setDeciding] = useState<Deciding>(null);
  const [adding, setAdding] = useState(false);
  const [selected, setSelected] = useState<LeaveSummaryRow | null>(null);

  const summary = useLeaveSummary({ year, locationId: locationId || undefined });
  const pending = usePendingLeave();
  const staff = useRotaStaff();

  // The summary row does not say whether an allowance is a year override, so read it from the staff list.
  const overrides = useMemo(() => {
    const out: Record<string, AllowanceOverride[]> = {};
    for (const i of (staff.data ?? []).filter(isFullItem)) out[i.profile.id] = i.profile.allowanceOverrides;
    return out;
  }, [staff.data]);

  const rows = summary.data ?? [];
  const refresh = () => {
    pending.refetch();
    summary.refetch();
  };

  return (
    <DashboardLayout user={user}>
      <div className="flex w-full max-w-7xl flex-col gap-4 text-fg">
        <RotaTabs />
        <PendingRequests
          items={pending.data ?? []}
          isLoading={pending.isLoading}
          error={!!pending.error}
          onRetry={() => pending.refetch()}
          onDecide={(leave, approve) => setDeciding({ leave, approve })}
        />

        <div className="overflow-hidden rounded-2xl border border-line bg-panel">
          <header className="flex flex-col gap-3 border-b border-line px-5 py-4 md:flex-row md:items-center md:justify-between">
            <div className="flex flex-wrap items-center gap-3">
              <div className="inline-flex items-center gap-1" role="group" aria-label="Year">
                <button type="button" aria-label="Previous year" className={ghostBtn} onClick={() => setYear((y) => y - 1)}>
                  ‹
                </button>
                <span className="min-w-14 text-center text-sm font-semibold tabular-nums">{year}</span>
                <button type="button" aria-label="Next year" className={ghostBtn} onClick={() => setYear((y) => y + 1)}>
                  ›
                </button>
              </div>
              <select
                aria-label="Location"
                className={`${fieldClass} !w-auto`}
                value={locationId}
                onChange={(e) => setLocationId(e.target.value)}
              >
                <option value="">All locations</option>
                {locations.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                  </option>
                ))}
              </select>
            </div>
            <button type="button" className={primaryBtn} onClick={() => setAdding(true)} disabled={rows.length === 0}>
              Add leave
            </button>
          </header>
          {summary.error && (
            <div role="alert" className="flex items-center justify-between gap-3 px-5 py-3 text-sm text-rose-500">
              <span>Could not load the leave summary. Please try again.</span>
              <button type="button" className={ghostBtn} onClick={() => summary.refetch()}>
                Retry
              </button>
            </div>
          )}
          {!summary.error && (
            <LeaveSummaryTable
              rows={rows}
              overrides={overrides}
              year={year}
              isLoading={summary.isLoading}
              onSelect={setSelected}
            />
          )}
        </div>
      </div>

      {deciding && (
        <DecideLeaveDialog
          key={deciding.leave.id + String(deciding.approve)}
          leave={deciding.leave}
          approve={deciding.approve}
          locations={locations}
          onFailed={refresh}
          onClose={() => setDeciding(null)}
        />
      )}
      {adding && (
        <AddLeaveDrawer
          staff={rows.map((r) => ({ id: r.staffId, name: r.name }))}
          locations={locations}
          onClose={() => setAdding(false)}
        />
      )}
      {selected && (
        <StaffLeaveList
          staff={{ id: selected.staffId, name: selected.name }}
          year={year}
          onClose={() => setSelected(null)}
        />
      )}
    </DashboardLayout>
  );
}

export default LeavePage;
