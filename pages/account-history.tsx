import { Button } from "../components/ui/button";
import { Pagination } from "../components/ui/pagination";
import { TextField } from "../components/ui/textField";
import { useQuery } from "@tanstack/react-query";
import moment from "moment";
import { GetServerSideProps, GetServerSidePropsContext } from "next";
import Head from "next/head";
import Image from "next/image";
import { parseCookies } from "nookies";
import { Calendar } from "../components/ui/calendar";
import { Dropdown } from "../components/ui/dropdown";
import { MultiSelect } from "../components/ui/multiSelect";
import { Nullable } from "../components/ui/types";
import { FormEvent, ReactNode, useEffect, useState } from "react";
import { IconType } from "react-icons";
import { BiCategoryAlt, BiImages } from "react-icons/bi";
import { BsDeviceSsdFill } from "react-icons/bs";
import { FaSms, FaUserFriends } from "react-icons/fa";

import {
  FaListCheck,
  FaMoneyBillTrendUp,
  FaPager,
  FaTags,
  FaUser,
} from "react-icons/fa6";
import { FcSms } from "react-icons/fc";
import { GiPayMoney } from "react-icons/gi";
import { GrDomain } from "react-icons/gr";
import { IoSearchCircleSharp } from "react-icons/io5";
import {
  MdDomain,
  MdEmail,
  MdOutlineConnectWithoutContact,
  MdOutlineMoneyOff,
  MdSimCard,
} from "react-icons/md";
import DashboardLayout from "../layouts/dashboardLayout";
import { HistoryRecord, Partner, User } from "../models";
import { useGetHistories } from "../react-query/account-history";
import { GetAllAccountByPageService } from "../services/admin/account";
import { GetUser } from "../services/admin/user";
import { getRandomSlateShade, getSlateColorStyle } from "../utils/random";

const actionsWithIcons = [
  { title: "user", icon: <FaUser /> },
  { title: "partner", icon: <FaUserFriends /> },
  { title: "bonus-rate", icon: <FaMoneyBillTrendUp /> },
  { title: "responsibility-on-partner", icon: <MdDomain /> },
  { title: "simcard", icon: <MdSimCard /> },
  { title: "smspva", icon: <FaSms /> },
  { title: "sms-text", icon: <FaSms /> },
  { title: "sms-pin", icon: <FaSms /> },
  { title: "sms-day", icon: <FaSms /> },
  { title: "smspool", icon: <FaSms /> },
  { title: "landing-page", icon: <FaPager /> },
  { title: "domain", icon: <GrDomain /> },
  { title: "category", icon: <BiCategoryAlt /> },
  { title: "email", icon: <MdEmail /> },
  { title: "payslip", icon: <GiPayMoney /> },
  { title: "deduction-on-payslip", icon: <MdOutlineMoneyOff /> },
  { title: "device-user", icon: <BsDeviceSsdFill /> },
  { title: "message-on-simcard", icon: <FcSms /> },
  { title: "tag-on-simcard", icon: <FaTags /> },
  { title: "simcard-on-partner", icon: <MdOutlineConnectWithoutContact /> },
  { title: "category-on-partner", icon: <FaListCheck /> },
  { title: "image-library", icon: <BiImages /> },
] as const;

const timePeriods = [
  "Last 30 Days",
  "Today",
  "Yesterday",
  "This Month",
  "Last Month",
  "Custom Range",
] as const;
type ActionListKey = (typeof actionsWithIcons)[number]["title"];
type TimePeriod = (typeof timePeriods)[number];

type ActionMethodKey = "create" | "update" | "delete" | "get";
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
      <Head>
        <title>Account History</title>
        <meta name="description" content="Account History" />
      </Head>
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
            <div
              className="min-h-60 w-full max-w-7xl overflow-auto rounded-2xl  border border-line
           bg-panel text-fg shadow-none  "
            >
              <table className="block w-full border-collapse md:table md:w-max md:min-w-full">
                <thead className="hidden md:table-header-group">
                  <tr className="sticky top-0 z-20 h-10 bg-hover text-xs font-semibold uppercase tracking-wide text-fg-muted">
                    <td className="pl-5">Account</td>
                    <td>Create At</td>
                    <td>Action</td>
                    <td>Description</td>
                  </tr>
                </thead>
                <tbody className="block md:table-row-group">
                  {history.isLoading
                    ? [...Array(10)].map((list, index) => {
                        const randomShade = getRandomSlateShade();
                        return (
                          <tr
                            key={index}
                            className="flex flex-col gap-2 border-b border-line p-4 transition hover:bg-hover md:table-row md:h-14 md:p-0"
                          >
                            <td
                              className="block h-4 animate-pulse md:table-cell md:h-auto"
                              style={getSlateColorStyle(randomShade)}
                            ></td>
                            <td
                              className="block h-4 animate-pulse md:table-cell md:h-auto"
                              style={getSlateColorStyle(randomShade)}
                            ></td>
                            <td
                              className="block h-4 animate-pulse md:table-cell md:h-auto"
                              style={getSlateColorStyle(randomShade)}
                            ></td>
                            <td
                              className="block h-4 animate-pulse md:table-cell md:h-auto"
                              style={getSlateColorStyle(randomShade)}
                            ></td>
                          </tr>
                        );
                      })
                    : historyRecords.map((record, index) => {
                        const action: ActionListKey = record.action.split(
                          ".",
                        )[0] as ActionListKey;

                        const method: ActionMethodKey = record.action.split(
                          ".",
                        )[1] as ActionMethodKey;

                        let icon: ReactNode = <FaUser />;
                        if (action === "user") {
                          icon = <FaUser />;
                        } else if (action === "partner") {
                          icon = <FaUserFriends />;
                        } else if (action === "bonus-rate") {
                          icon = <FaMoneyBillTrendUp />;
                        } else if (action === "responsibility-on-partner") {
                          icon = <MdDomain />;
                        } else if (action === "category") {
                          icon = <BiCategoryAlt />;
                        } else if (action === "category-on-partner") {
                          icon = <FaListCheck />;
                        } else if (action === "deduction-on-payslip") {
                          icon = <MdOutlineMoneyOff />;
                        } else if (action === "device-user") {
                          icon = <BsDeviceSsdFill />;
                        } else if (action === "domain") {
                          icon = <GrDomain />;
                        } else if (action === "email") {
                          icon = <MdEmail />;
                        } else if (action === "image-library") {
                          icon = <BiImages />;
                        } else if (action === "landing-page") {
                          icon = <FaPager />;
                        } else if (action === "message-on-simcard") {
                          icon = <FcSms />;
                        } else if (action === "payslip") {
                          icon = <GiPayMoney />;
                        } else if (action === "simcard") {
                          icon = <MdSimCard />;
                        } else if (action === "simcard-on-partner") {
                          icon = <MdOutlineConnectWithoutContact />;
                        } else if (action === "tag-on-simcard") {
                          icon = <FaTags />;
                        }
                        return (
                          <tr
                            key={index}
                            className="flex flex-col gap-2 border-b border-line p-4 transition hover:bg-hover md:table-row md:h-14 md:p-0"
                          >
                            <td className="block md:table-cell md:pl-5">
                              <section className="flex items-center gap-2">
                                <span>{index + 1}</span>
                                <div className="relative h-10 w-10 shrink-0 rounded-lg">
                                  <Image
                                    src={record.user.image}
                                    layout="fill"
                                    alt="user image"
                                    objectFit="cover"
                                    className="rounded-lg"
                                  />
                                </div>
                                <div className="flex min-w-0 flex-col gap-1 [overflow-wrap:anywhere] md:[overflow-wrap:normal]">
                                  <span className="font-semibold leading-none">
                                    {record.user.name}
                                  </span>
                                  <span className="text-xs text-fg-muted">
                                    {record.user.email}
                                  </span>
                                </div>
                              </section>
                            </td>
                            <td className="block md:table-cell">
                              <div className="flex flex-col gap-1">
                                <span className="font-semibold leading-none">
                                  {moment(record.createAt).format(
                                    "DD MMMM YYYY",
                                  )}
                                </span>
                                <span className="text-xs text-fg-muted">
                                  At {moment(record.createAt).format("HH:mm")}
                                </span>
                              </div>
                            </td>
                            <td className="block md:table-cell">
                              <section
                                className={`flex items-center gap-2
                            ${method === "create" ? "text-green-800 dark:text-green-400" : method === "get" ? "text-blue-800 dark:text-blue-400" : method === "update" ? "text-yellow-600" : "text-red-800 dark:text-red-400"} 
                            `}
                              >
                                {icon} <span>{record.action}</span>
                              </section>
                            </td>
                            <td className="block text-wrap text-sm [overflow-wrap:anywhere] md:table-cell md:max-w-40 md:break-words md:p-2 md:[overflow-wrap:normal]">
                              {record.data}
                            </td>
                          </tr>
                        );
                      })}
                </tbody>
              </table>
            </div>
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

export default Index;

export const getServerSideProps: GetServerSideProps = async (
  context: GetServerSidePropsContext,
) => {
  try {
    const cookies = parseCookies(context);
    const accessToken = cookies.access_token;
    const user = await GetUser({ access_token: accessToken });
    if (user.TOTPenable === false) {
      return {
        redirect: {
          permanent: false,
          destination: "/auth/setup-totp",
        },
      };
    }
    return {
      props: {
        user,
      },
    };
  } catch (err) {
    return {
      redirect: {
        permanent: false,
        destination: "https://home.oxyclick.com",
      },
    };
  }
};
