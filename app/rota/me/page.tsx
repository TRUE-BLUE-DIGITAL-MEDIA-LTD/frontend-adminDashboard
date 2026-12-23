"use client";

import Link from "next/link";
import { useState } from "react";
import Swal from "../../../components/ui/swal";
import withAuth from "../../../components/auth/withAuth";
import RotaShell from "../../../components/rota/RotaShell";
import BalanceCard from "../../../components/rota/me/BalanceCard";
import ClockCard from "../../../components/rota/me/ClockCard";
import MyAttendance from "../../../components/rota/me/MyAttendance";
import MyLeaveList from "../../../components/rota/me/MyLeaveList";
import RequestHolidayForm from "../../../components/rota/me/RequestHolidayForm";
import YearSwitch from "../../../components/rota/me/YearSwitch";
import UpcomingShifts from "../../../components/rota/me/UpcomingShifts";
import { activeLeaveCount, utcToday } from "../../../components/rota/me/me.logic";
import { useOwnShifts } from "../../../components/rota/me/useOwnShifts";
import { ghostBtn, primaryBtn, showRotaError, showRotaSuccess } from "../../../components/rota/staff/notify";
import DashboardLayout from "../../../layouts/dashboardLayout";
import type { RotaLeave, RotaMe, User } from "../../../models";
import { useCancelLeave, useMyLeave, useRotaMe } from "../../../react-query/rota";

type Props = { user: User; me: RotaMe | null };

function MePage({ user, me: serverMe }: Props) {
  const meQuery = useRotaMe();
  const me = meQuery.data ?? serverMe;
  const profile = me?.profile ?? null;
  const locations = (me?.locations ?? []).filter((l) => !profile || profile.locationIds.includes(l.id));
  const thisYear = new Date().getUTCFullYear();
  const [year, setYear] = useState(thisYear);

  const own = useOwnShifts(locations, profile?.id);
  // Leave is listed per UTC year; next year is fetched too so a January request is never hidden.
  const thisYearLeave = useMyLeave(thisYear);
  const nextYearLeave = useMyLeave(thisYear + 1);
  const mine = year === thisYear ? thisYearLeave : nextYearLeave;
  const counts = {
    [thisYear]: activeLeaveCount(thisYearLeave.data?.records),
    [thisYear + 1]: activeLeaveCount(nextYearLeave.data?.records),
  };
  const cancel = useCancelLeave();
  const [requesting, setRequesting] = useState(false);
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  // Leave dates and the server's cancel cut-off are UTC calendar days.
  const todayIso = utcToday();

  const onCancel = async (leave: RotaLeave) => {
    const ok = await Swal.fire({
      title: "Cancel this request?",
      icon: "question",
      showCancelButton: true,
      confirmButtonText: "Cancel it",
      cancelButtonText: "Keep it",
    });
    if (!ok.isConfirmed) return;
    try {
      setCancellingId(leave.id);
      await cancel.mutateAsync({ id: leave.id });
      showRotaSuccess("Leave cancelled");
    } catch (err) {
      showRotaError(err);
    } finally {
      setCancellingId(null);
    }
  };

  return (
    <DashboardLayout user={user}>
      <RotaShell width="centered">
        {!profile ? (
          <div className="flex flex-col items-start gap-3 rounded-2xl border border-line bg-panel p-4 text-sm">
            <p className="text-fg-muted">You have no staff record, so there is nothing to show here.</p>
            <Link href="/rota" className={`${ghostBtn} min-h-[44px] no-underline`}>
              Go to the rota
            </Link>
          </div>
        ) : (
          <div className="flex flex-col gap-5">
          <ClockCard locations={locations} jobRoles={me?.jobRoles ?? []} />
          <div className="grid gap-5 lg:grid-cols-2 lg:items-start">
            <div className="flex min-w-0 flex-col gap-5">
              <UpcomingShifts
                shifts={own.shifts}
                jobRoles={me?.jobRoles ?? []}
                showLocation={locations.length > 1}
                isLoading={own.isLoading}
                error={own.error}
                onRetry={own.refetch}
              />
              <MyAttendance locations={locations} />
            </div>
            <div className="flex min-w-0 flex-col gap-5">
            <YearSwitch years={[thisYear, thisYear + 1]} value={year} counts={counts} onChange={setYear} />
            <BalanceCard balance={mine.data?.balance} year={year} />
            <button type="button" className={`${primaryBtn} min-h-[44px] w-full`} onClick={() => setRequesting(true)}>
              Request leave
            </button>
            <section aria-label="My leave" className="flex flex-col gap-3">
              <h2 className="text-xs font-semibold uppercase tracking-wide text-fg-subtle">My leave</h2>
              {mine.error ? (
                <div role="alert" className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-panel p-4 text-sm text-rose-500">
                  <span>Could not load your leave.</span>
                  <button type="button" className={`${ghostBtn} min-h-[44px]`} onClick={() => mine.refetch()}>
                    Retry
                  </button>
                </div>
              ) : mine.isLoading ? (
                <p className="text-sm text-fg-muted">Loading…</p>
              ) : (
                <MyLeaveList
                  records={mine.data?.records ?? []}
                  todayIso={todayIso}
                  year={year}
                  onCancel={onCancel}
                  cancellingId={cancellingId}
                />
              )}
            </section>
            </div>
          </div>
          </div>
        )}
      </RotaShell>
      {requesting && profile && (
        <RequestHolidayForm
          staffId={profile.id}
          remainingByYear={{
            [thisYear]: thisYearLeave.data?.balance.remaining ?? null,
            [thisYear + 1]: nextYearLeave.data?.balance.remaining ?? null,
          }}
          onClose={() => setRequesting(false)}
        />
      )}
    </DashboardLayout>
  );
}

export default withAuth(MePage, { rota: "any" });
