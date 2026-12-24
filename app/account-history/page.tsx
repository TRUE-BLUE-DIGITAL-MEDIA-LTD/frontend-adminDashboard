"use client";

import { Button } from "../../components/ui/button";
import { Pagination } from "../../components/ui/pagination";
import { TextField } from "../../components/ui/textField";
import { useQuery } from "@tanstack/react-query";
import Image from "next/image";
import { Calendar } from "../../components/ui/calendar";
import { Dropdown } from "../../components/ui/dropdown";
import { MultiSelect } from "../../components/ui/multiSelect";
import { Nullable } from "../../components/ui/types";
import { FormEvent, ReactNode, useEffect, useState } from "react";
import { IconType } from "react-icons";
import { IoSearchCircleSharp } from "react-icons/io5";
import {
  actionsWithIcons,
  type ActionListKey,
} from "../../components/account/history/historyActions";
import HistoryTable from "../../components/account/history/HistoryTable";
import withAuth from "../../components/auth/withAuth";
import DashboardLayout from "../../layouts/dashboardLayout";
import { HistoryRecord, Partner, User } from "../../models";
import { useGetHistories } from "../../react-query/account-history";
import { GetAllAccountByPageService } from "../../services/admin/account";

const timePeriods = [
  "Last 30 Days",
  "Today",
  "Yesterday",
  "This Month",
  "Last Month",
  "Custom Range",
] as const;
type TimePeriod = (typeof timePeriods)[number];
function Index({ user }: { user: User }) {
  const [page, setPage] = useState<number>(1);
  const [timePeriod, setTimePeriod] = useState<TimePeriod>("Today");

  const [dateStart, setDateStart] = useState<{
    actual?: Nullable<Date | null>;
    delay?: Nullable<Date | null>;
  }>();
  const [dateEnd, setDateEnd] = useState<{
    actual?: Nullable<Date | null>;
    delay?: Nullable<Date | null>;
  }>();
  const [jumpToPageInput, setJumpToPageInput] = useState("");
  const [selectUsers, setSelectUsers] = useState<User[]>([]);
  const [totalPage, setTotalPage] = useState<number>(1);
  const [historyRecords, setHistoryRecords] = useState<
    (HistoryRecord & { user: User })[]
  >([]);
  const [filter, setFilter] = useState<{
    actions?: { title: ActionListKey; icon: IconType }[];
    data?: string;
    startDate?: string;
    endDate?: string;
  }>();
  const account = useQuery({
    queryKey: ["account", { page: 1, limit: 100 }],
    queryFn: () => GetAllAccountByPageService({ page: 1, limit: 100 }),
    enabled: user.role === "admin" || user.role === "manager",
  });

  const history = useGetHistories({
    page,
    limit: 100,
    filter: {
      ...(filter?.actions &&
        filter.actions.length > 0 && {
          actions: filter?.actions?.map((action) => action.title),
        }),
      data: filter?.data,
      startDate: dateStart?.actual?.toISOString(),
      endDate: dateEnd?.actual?.toISOString(),
      ...(selectUsers &&
        selectUsers.length > 0 && {
          userIds: selectUsers.map((u) => u.id),
        }),
    },
  });

  useEffect(() => {
    if (history.data) {
      setTotalPage(history.data.meta.lastPage);
      setHistoryRecords(() => history.data?.data);
    }
  }, [history.data]);

  const hanldeDateChanging = (newTimePeriod: TimePeriod) => {
    const now = new Date();
    let startDate: Nullable<Date> = new Date();
    let endDate: Nullable<Date> = new Date();

    switch (newTimePeriod) {
      case "Today":
        startDate.setHours(0, 0, 0, 0);
        endDate.setHours(23, 59, 59, 999);
        break;
      case "Yesterday":
        startDate.setDate(now.getDate() - 1);
        startDate.setHours(0, 0, 0, 0);
        endDate.setDate(now.getDate() - 1);
        endDate.setHours(23, 59, 59, 999);
        break;
      case "Last 30 Days":
        startDate.setDate(now.getDate() - 30);
        startDate.setHours(0, 0, 0, 0);
        endDate.setHours(23, 59, 59, 999);
        break;
      case "This Month":
        startDate = new Date(now.getFullYear(), now.getMonth(), 1);
        startDate.setHours(0, 0, 0, 0);
        endDate.setHours(23, 59, 59, 999);
        break;
      case "Last Month":
        startDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
        startDate.setHours(0, 0, 0, 0);
        endDate = new Date(now.getFullYear(), now.getMonth(), 0); // Day 0 of current month
        endDate.setHours(23, 59, 59, 999);
        break;
      case "Custom Range":
      default:
        // Let user pick, don't change dates
        return;
    }
    // Set both 'actual' and 'delay' to update query and UI
    setDateStart({ actual: startDate, delay: startDate });
    setDateEnd({ actual: endDate, delay: endDate });
  };

  useEffect(() => {
    hanldeDateChanging("Today");
  }, []);

  // ✅ 2. Create the handler function for form submission
  const handleJumpToPage = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault(); // Prevents the browser from reloading the page
    const targetPage = parseInt(jumpToPageInput, 10);

    // Validate the input
    if (!isNaN(targetPage) && targetPage >= 1 && targetPage <= totalPage) {
      setPage(targetPage); // Set the new page
      setJumpToPageInput(""); // Clear the input field
    }
  };

  return (
    <>
      <title>Account History</title>
      <DashboardLayout user={user}>
        <main className="flex min-h-screen w-full flex-col items-center justify-start gap-4 bg-surface px-4 py-6 font-Poppins sm:py-10 text-fg sm:px-6 lg:px-8">
          <div className="flex w-full max-w-7xl flex-col gap-1">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-main-color">
              Activity
            </p>
            <h1 className="text-2xl font-semibold tracking-tight text-fg sm:text-3xl">
              Account History
            </h1>
          </div>
          <header className="flex w-full max-w-7xl flex-wrap justify-start gap-3 rounded-2xl border border-line bg-panel p-4 text-fg shadow-none">
            {(user.role === "admin" || user.role === "manager") && (
              <div className={`flex w-full flex-col sm:w-auto`}>
                <label className="text-xs ">Select Users</label>
                <MultiSelect
        panelClassName="oxy-overlay-panel"
                  value={selectUsers}
                  onChange={(e) => {
                    setPage(1);
                    setSelectUsers(() => e.value);
                  }}
                  options={account?.data?.accounts}
                  placeholder="Select User"
                  optionLabel="name"
                  loading={account.isLoading}
                  itemTemplate={(
                    option: User & {
                      partner: Partner | null;
                    },
                  ) => (
                    <section className="flex items-center gap-2">
                      <div className="relative h-10 w-10 rounded-lg ">
                        <Image
                          src={option.image}
                          layout="fill"
                          alt="user image"
                          objectFit="cover"
                          className="rounded-lg"
                        />
                      </div>
                      <div className="flex flex-col gap-1">
                        <span className="font-semibold leading-none">
                          {option.name}
                        </span>
                        <span className="text-xs">{option.email}</span>
                      </div>
                    </section>
                  )}
                  className={`h-10 w-full rounded border border-line-strong text-fg sm:w-72`}
                />
              </div>
            )}

            <div className="flex w-full flex-col sm:w-auto">
              <label className="text-xs ">Select Action</label>
              <MultiSelect
        panelClassName="oxy-overlay-panel"
                value={filter?.actions}
                onChange={(e) => {
                  setPage(1);
                  setFilter((prev) => {
                    return { ...prev, actions: e.value };
                  });
                }}
                optionLabel="title"
                options={actionsWithIcons as any}
                placeholder="Select Action"
                showClear
                itemTemplate={(option: { title: string; icon: ReactNode }) => (
                  <div className="flex items-center gap-2">
                    {option.icon}
                    <span>{option.title}</span>
                  </div>
                )}
                className="h-10 w-full rounded border border-line-strong text-fg sm:w-72"
              />
            </div>

            <label className="flex w-full flex-col sm:w-auto">
              <span className="text-xs">Seach Description</span>
              <div className="relative  flex flex-col">
                <input
                  value={filter?.data}
                  onChange={(e) => {
                    setPage(1);
                    setFilter((prev) => {
                      return { ...prev, data: e.target.value };
                    });
                  }}
                  type="text"
                  placeholder="Search Description"
                  className="h-10 w-full rounded border border-line-strong p-2 pl-10 sm:w-72 text-fg outline-none placeholder:text-fg-subtle  focus:ring-2 active:ring-2"
                />
                <IoSearchCircleSharp className="text-super-main-color absolute bottom-0 left-2 top-0 m-auto text-3xl" />
              </div>
            </label>
            <div className="flex w-full flex-col sm:w-auto">
              <label htmlFor="time-period" className=" text-xs ">
                Time Period
              </label>
              <select
                id="time-period"
                value={timePeriod}
                onChange={(e) => {
                  const newTimePeriod = e.target.value as TimePeriod;
                  setTimePeriod(newTimePeriod);
                  hanldeDateChanging(newTimePeriod);
                }}
                className="h-10 w-full rounded border border-line-strong text-fg sm:w-32"
              >
                {timePeriods.map((time) => (
                  <option key={time} value={time}>
                    {time}
                  </option>
                ))}
              </select>
            </div>
            <label className="flex w-full flex-col sm:w-auto">
              <span className="text-xs">Pick Time Start</span>
              <Calendar
        panelClassName="oxy-overlay-panel"
                className="h-10 w-full rounded border border-line-strong text-fg sm:w-72"
                value={dateStart?.delay}
                showTime
                hourFormat="24"
                onChange={(e) => {
                  setDateStart((prev) => ({
                    ...prev,
                    delay: e.value,
                  }));

                  const delayDebounceFn = setTimeout(async () => {
                    setDateStart((prev) => {
                      return {
                        ...prev,
                        actual: prev?.delay,
                      };
                    });
                  }, 2000);

                  return () => clearTimeout(delayDebounceFn);
                }}
                readOnlyInput
                hideOnRangeSelection
                showButtonBar
                showIcon
              />
            </label>
            <label className="flex w-full flex-col sm:w-auto">
              <span className="text-xs">Pick Time End</span>
              <Calendar
        panelClassName="oxy-overlay-panel"
                className="h-10 w-full rounded border border-line-strong text-fg sm:w-72"
                value={dateEnd?.delay}
                showTime
                hourFormat="24"
                onChange={(e) => {
                  setDateEnd((prev) => ({
                    ...prev,
                    delay: e.value,
                  }));
                  const delayDebounceFn = setTimeout(async () => {
                    setDateEnd((prev) => {
                      return {
                        ...prev,
                        actual: prev?.delay,
                      };
                    });
                  }, 2000);

                  return clearTimeout(delayDebounceFn);
                }}
                readOnlyInput
                hideOnRangeSelection
                showButtonBar
                showIcon
              />
            </label>
          </header>

          <>
            <HistoryTable
              isLoading={history.isLoading}
              records={historyRecords}
            />
            <div className="mt-5 flex w-full flex-col items-center justify-center gap-4 md:flex-row">
              <Pagination
                onChange={(e, newPage) => setPage(newPage)}
                page={page}
                count={totalPage}
                color="primary"
                showFirstButton
                showLastButton
              />
              <form
                onSubmit={handleJumpToPage}
                className="flex items-center gap-2"
              >
                <TextField
                  label="Page"
                  type="number"
                  size="small"
                  variant="outlined"
                  value={jumpToPageInput}
                  onChange={(e) => setJumpToPageInput(e.target.value)}
                  className="w-[100px]"
                />
                <Button type="submit" variant="contained">
                  Go
                </Button>
              </form>
            </div>
          </>
        </main>
      </DashboardLayout>
    </>
  );
}

export default withAuth(Index);
