import React, { useEffect, useState } from "react";
import { useGetSummaryTransacntionOxypoint } from "../../react-query";
import { Partner, User } from "../../models";
import { Nullable } from "../ui/types";
import { useQuery } from "@tanstack/react-query";
import { GetAllAccountByPageService } from "../../services/admin/account";
import Image from "next/image";
import { MultiSelect } from "../ui/multiSelect";
import { Calendar } from "../ui/calendar";
import { Button } from "../ui/button";
import * as XLSX from "xlsx-js-style";

type Props = {
  user: User;
};
type SimSummary = {
  type: string;
  usage: number;
  number: number;
};

const timePeriods = [
  "Last 30 Days",
  "Today",
  "Yesterday",
  "This Month",
  "Last Month",
  "Custom Range",
] as const;
type TimePeriod = (typeof timePeriods)[number];

function SummaryTransaction({ user }: Props) {
  const [selectUser, setSelectUser] = useState<User[]>([]);
  const [timePeriod, setTimePeriod] = useState<TimePeriod>("Today");

  const [dateStart, setDateStart] = useState<{
    actual?: Nullable<Date | null>;
    delay?: Nullable<Date | null>;
  }>();
  const [dateEnd, setDateEnd] = useState<{
    actual?: Nullable<Date | null>;
    delay?: Nullable<Date | null>;
  }>();

  const account = useQuery({
    queryKey: ["account", { page: 1, limit: 100 }],
    queryFn: () => GetAllAccountByPageService({ page: 1, limit: 100 }),
    enabled: user.role === "admin",
  });

  const data = useGetSummaryTransacntionOxypoint({
    endDate: dateEnd?.actual?.toISOString() as string,
    startDate: dateStart?.actual?.toISOString() as string,
    ...(user.role === "admin" && selectUser
      ? { partnerIds: selectUser.map((user) => user.partnerId) }
      : user.role === "admin" &&
        !selectUser && { partnerIds: [user.partnerId] }),
    ...(user.role === "manager" && { managerId: user.id }),
    ...(user.role === "partner" && { partnerIds: [user.partnerId] }),
  });

  useEffect(() => {
    const delayDebounceFn = setTimeout(async () => {
      setDateStart((prev) => {
        return {
          ...prev,
          actual: prev?.delay,
        };
      });
    }, 2000);

    return () => clearTimeout(delayDebounceFn);
  }, [dateStart]);

  useEffect(() => {
    const delayDebounceFn = setTimeout(async () => {
      setDateEnd((prev) => {
        return {
          ...prev,
          actual: prev?.delay,
        };
      });
    }, 2000);

    return () => clearTimeout(delayDebounceFn);
  }, [dateEnd]);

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

  const getSimTypeColor = (simType: string) => {
    if (simType.includes("DAISY")) return "bg-cyan-400";
    if (simType.includes("POOL")) return "bg-green-400";
    if (simType.includes("TEXT")) return "bg-orange-400";
    if (simType.includes("PIN")) return "bg-indigo-400";
    if (simType.includes("PVA")) return "bg-yellow-400";
    return "bg-panel-raised";
  };

  // Calculates the rate for a single SIM
  const getSimRate = (sim: SimSummary) => {
    if (!sim.number || sim.number === 0) return 0;
    return sim.usage / sim.number;
  };

  // Calculates totals for a user
  const getUserTotals = (sims: SimSummary[]) => {
    const totalNumber = sims.reduce((acc, sim) => acc + sim.number, 0);
    const totalUsage = sims.reduce((acc, sim) => acc + sim.usage, 0);
    const avgRate = totalNumber === 0 ? 0 : totalUsage / totalNumber;

    return { totalNumber, totalUsage, avgRate };
  };

  const handleDownloadExcel = () => {
    if (!data.data) return;

    // Flatten data and prepare merges
    const excelData: any[] = [];
    const merges: {
      s: { r: number; c: number };
      e: { r: number; c: number };
    }[] = [];
    let currentRow = 1; // Start at row 1 (0 is header)

    data.data.forEach((transaction) => {
      const { user, sims } = transaction;
      const { totalNumber, totalUsage, avgRate } = getUserTotals(sims);

      // If no sims, just add one row
      if (sims.length === 0) {
        excelData.push({
          "Partner Name": user.name,
          "Partner Email": user.email,
          "SMS System": "No transactions",
          "# Messages": 0,
          "$ Cost": 0,
          "$ Rate (Avg)": 0,
          "Total Number": 0,
          "Total Usage": 0,
          "Total Avg Rate": 0,
        });
        currentRow++;
        return;
      }

      // Add merge ranges for Partner Name (col 0) and Email (col 1) and Totals (cols 6,7,8)
      // They span from currentRow to currentRow + sims.length - 1
      if (sims.length > 1) {
        merges.push(
          {
            s: { r: currentRow, c: 0 },
            e: { r: currentRow + sims.length - 1, c: 0 },
          }, // Partner Name
          {
            s: { r: currentRow, c: 1 },
            e: { r: currentRow + sims.length - 1, c: 1 },
          }, // Partner Email
          {
            s: { r: currentRow, c: 6 },
            e: { r: currentRow + sims.length - 1, c: 6 },
          }, // Total Number
          {
            s: { r: currentRow, c: 7 },
            e: { r: currentRow + sims.length - 1, c: 7 },
          }, // Total Usage
          {
            s: { r: currentRow, c: 8 },
            e: { r: currentRow + sims.length - 1, c: 8 },
          }, // Total Avg Rate
        );
      }

      sims.forEach((sim) => {
        excelData.push({
          "Partner Name": user.name,
          "Partner Email": user.email,
          "SMS System": sim.type,
          "# Messages": sim.number,
          "$ Cost": sim.usage,
          "$ Rate (Avg)": getSimRate(sim),
          "Total Number": totalNumber,
          "Total Usage": totalUsage,
          "Total Avg Rate": avgRate,
        });
      });
      currentRow += sims.length;
    });

    // Create worksheet
    const worksheet = XLSX.utils.json_to_sheet(excelData);

    // Apply merges
    worksheet["!merges"] = merges;

    // Apply column widths
    const colWidths = [
      { wch: 25 }, // Partner Name
      { wch: 30 }, // Partner Email
      { wch: 15 }, // SMS System
      { wch: 12 }, // # Messages
      { wch: 12 }, // $ Cost
      { wch: 15 }, // $ Rate (Avg)
      { wch: 15 }, // Total Number
      { wch: 15 }, // Total Usage
      { wch: 15 }, // Total Avg Rate
    ];
    worksheet["!cols"] = colWidths;

    // Style Headers (Bold) and Alignments
    if (worksheet["!ref"]) {
      const range = XLSX.utils.decode_range(worksheet["!ref"]);

      for (let R = range.s.r; R <= range.e.r; ++R) {
        for (let C = range.s.c; C <= range.e.c; ++C) {
          const address = XLSX.utils.encode_cell({ r: R, c: C });
          if (!worksheet[address]) continue;

          if (R === 0) {
            // Header Styling
            worksheet[address].s = {
              font: {
                bold: true,
              },
              alignment: {
                horizontal: "center",
                vertical: "center",
              },
            };
          } else {
            // Body Styling
            worksheet[address].s = {
              alignment: {
                vertical: "center",
                horizontal: C >= 3 ? "right" : "left", // Right align numbers
              },
            };
          }
        }
      }
    }

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Summary Transactions");

    // Generate Excel file
    XLSX.writeFile(workbook, "SummaryTransactions.xlsx");
  };

  const grandTotalMessages =
    data.data?.reduce(
      (acc, item) => acc + getUserTotals(item.sims).totalNumber,
      0,
    ) ?? 0;
  const grandTotalUsage =
    data.data?.reduce(
      (acc, item) => acc + getUserTotals(item.sims).totalUsage,
      0,
    ) ?? 0;
  const grandAvgRate =
    grandTotalMessages === 0 ? 0 : grandTotalUsage / grandTotalMessages;
  return (
    <div className="mt-10 rounded-xl bg-panel p-4 shadow-md sm:p-6">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-xl font-semibold text-fg">
          Summary Transactions
        </h2>
      </div>
      <header className="flex flex-wrap gap-3">
        {user.role === "admin" && (
          <div className={`flex w-full flex-col sm:w-auto`}>
            <label className="text-xs ">Select User</label>
            <MultiSelect
        panelClassName="oxy-overlay-panel"
              value={selectUser}
              onChange={(e) => {
                setSelectUser(() => e.value);
              }}
              options={account?.data?.accounts}
              placeholder="Select User"
              showClear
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
              className={`h-10 w-full rounded border border-line-strong text-fg sm:w-60`}
            />
          </div>
        )}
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
            className="h-10 w-full rounded border border-line-strong text-fg sm:w-48"
            value={dateStart?.delay}
            showTime
            hourFormat="24"
            onChange={(e) =>
              setDateStart((prev) => ({
                ...prev,
                delay: e.value,
              }))
            }
            readOnlyInput
            hideOnRangeSelection
            showButtonBar
            showIcon
            disabled={timePeriod !== "Custom Range"}
          />
        </label>
        <label className="flex w-full flex-col sm:w-auto">
          <span className="text-xs">Pick Time End</span>
          <Calendar
        panelClassName="oxy-overlay-panel"
            className="h-10 w-full rounded border border-line-strong text-fg sm:w-48"
            value={dateEnd?.delay}
            showTime
            hourFormat="24"
            onChange={(e) => {
              setDateEnd((prev) => ({
                ...prev,
                delay: e.value,
              }));
            }}
            readOnlyInput
            hideOnRangeSelection
            showButtonBar
            showIcon
            disabled={timePeriod !== "Custom Range"}
          />
        </label>
        <div className="flex w-full flex-col justify-end sm:w-auto">
          <Button
            label="Download Excel"
            className="h-10 border-green-600 bg-green-600 px-2 text-white hover:bg-green-700"
            onClick={handleDownloadExcel}
            disabled={!data.data || data.data.length === 0}
          />
        </div>
      </header>
      <main className="relative mt-5 h-96  overflow-x-auto bg-panel text-fg ">
        <table className="w-full min-w-[1200px] text-left text-sm">
          {/* --- Table Header --- */}
          <thead className="sticky  top-0 z-10 border-b border-line bg-panel-raised text-xs uppercase text-fg-muted">
            <tr className="">
              <th scope="col" className="px-3 py-3 sm:px-6">
                Partner Name
              </th>
              <th scope="col" className="px-6 py-3">
                SMS System
              </th>
              <th scope="col" className="px-6 py-3 text-right">
                # Messages
              </th>
              <th scope="col" className="px-6 py-3 text-right">
                $ Cost
              </th>
              <th scope="col" className="px-6 py-3 text-right">
                $ Rate (Avg)
              </th>
              <th scope="col" className="px-6 py-3">
                Totals
              </th>
            </tr>
          </thead>

          {/* --- Table Body --- */}
          <tbody>
            {data.isLoading ? (
              <tr>
                <td colSpan={7} className="p-6 text-center text-fg-muted">
                  Loading data...
                </td>
              </tr>
            ) : data.data?.length === 0 ? (
              <tr>
                <td colSpan={7} className="p-6 text-center text-fg-muted">
                  No summary data.data? found for the selected criteria.
                </td>
              </tr>
            ) : (
              data.data
                ?.sort((a, b) => b.sims.length - a.sims.length)
                .map((transaction) => {
                  const { user, sims } = transaction;
                  const { totalNumber, totalUsage, avgRate } =
                    getUserTotals(sims);

                  return (
                    <tr
                      key={user.id}
                      className="group border-b border-line align-top hover:bg-hover"
                    >
                      {/* 1. User Info */}
                      <td className="sticky left-0 bg-panel px-3 py-4 group-hover:bg-panel-raised sm:px-6">
                        <div className="flex w-28 items-center gap-3 sm:w-40">
                          <img
                            src={user.image || "/default-avatar.png"}
                            alt={user.name || "avatar"}
                            className="hidden h-10 w-10 shrink-0 rounded-full object-cover sm:block"
                          />
                          <div className="min-w-0 [overflow-wrap:anywhere]">
                            <div className="font-semibold text-fg">
                              {user.name}
                            </div>
                            <div className="text-xs text-fg-muted">
                              {user.email}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* --- Cells with nested SIM data --- */}
                      {sims.length === 0 ? (
                        <td
                          colSpan={4}
                          className="px-6 py-4 text-center italic text-fg-subtle"
                        >
                          No transactions
                        </td>
                      ) : (
                        <>
                          {/* 2. SMS System */}
                          <td className="px-6 py-4">
                            <div className="flex flex-col gap-1">
                              {sims.map((sim) => (
                                <div
                                  key={sim.type}
                                  className="flex items-center gap-2"
                                >
                                  <span
                                    className={`h-2 w-2 rounded-full ${getSimTypeColor(
                                      sim.type,
                                    )}`}
                                  ></span>
                                  {sim.type}
                                </div>
                              ))}
                            </div>
                          </td>

                          {/* 3. # Messages */}
                          <td className="px-6 py-4 text-right">
                            <div className="flex flex-col gap-1 font-mono">
                              {sims.map((sim) => (
                                <div key={sim.type}>
                                  {sim.number.toLocaleString()}
                                </div>
                              ))}
                            </div>
                          </td>

                          {/* 4. $ Cost */}
                          <td className="px-6 py-4 text-right">
                            <div className="flex flex-col gap-1 font-mono font-medium text-green-700 dark:text-green-400">
                              {sims.map((sim) => (
                                <div key={sim.type}>
                                  ${sim.usage.toFixed(2)}
                                </div>
                              ))}
                            </div>
                          </td>

                          {/* 5. $ Rate (Avg) */}
                          <td className="px-6 py-4 text-right">
                            <div className="flex flex-col gap-1 font-mono text-fg-muted">
                              {sims.map((sim) => (
                                <div key={sim.type}>
                                  ${getSimRate(sim).toFixed(3)}
                                </div>
                              ))}
                            </div>
                          </td>
                        </>
                      )}

                      {/* 6. Totals */}
                      <td className="px-6 py-4">
                        <div className="flex flex-col gap-0.5">
                          <div className="text-fg">
                            Total:{" "}
                            <span className="font-semibold">
                              {totalNumber.toLocaleString()}
                            </span>
                          </div>
                          <div className="font-semibold text-green-700 dark:text-green-400">
                            ${totalUsage.toFixed(2)}
                          </div>
                          <div className="text-xs text-fg-muted">
                            Avg: ${avgRate.toFixed(3)}
                          </div>
                        </div>
                      </td>
                    </tr>
                  );
                })
            )}
          </tbody>

          {/* --- Table Footer --- */}
          <tfoot>
            <tr className="border-t-2 border-line bg-panel-raised font-semibold text-fg">
              <td className="px-6 py-4" colSpan={2}>
                Grand Total
              </td>
              <td className="px-6 py-4 text-right">
                {grandTotalMessages.toLocaleString()}
              </td>
              <td className="px-6 py-4 text-right text-green-700 dark:text-green-400">
                ${grandTotalUsage.toFixed(2)}
              </td>
              <td className="px-6 py-4 text-right text-fg-muted">
                ${grandAvgRate.toFixed(3)}
              </td>
              <td className="px-6 py-4" colSpan={2}>
                {/* Empty footer cells */}
              </td>
            </tr>
          </tfoot>
        </table>
      </main>
    </div>
  );
}

export default SummaryTransaction;
