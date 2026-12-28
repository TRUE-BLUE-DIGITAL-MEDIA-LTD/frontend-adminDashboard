import type { ReactNode } from "react";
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
import {
  FiBriefcase,
  FiCalendar,
  FiClock,
  FiMapPin,
  FiSun,
  FiUsers,
} from "react-icons/fi";
import { GiPayMoney } from "react-icons/gi";
import { GrDomain } from "react-icons/gr";
import {
  MdDomain,
  MdEmail,
  MdMarkEmailRead,
  MdOutlineConnectWithoutContact,
  MdOutlineMoneyOff,
  MdSimCard,
} from "react-icons/md";

export const actionsWithIcons = [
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
  { title: "sms-bower", icon: <FaSms /> },
  { title: "sms-berry", icon: <FaSms /> },
  { title: "sms-getatext", icon: <FaSms /> },
  { title: "sms-virtual", icon: <FaSms /> },
  { title: "sms-bulk", icon: <FaSms /> },
  { title: "sms-bulk-email", icon: <MdMarkEmailRead /> },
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
  { title: "rota.location", icon: <FiMapPin /> },
  { title: "rota.job-role", icon: <FiBriefcase /> },
  { title: "rota.staff", icon: <FiUsers /> },
  { title: "rota.shift", icon: <FiCalendar /> },
  { title: "rota.leave", icon: <FiSun /> },
  { title: "rota.attendance", icon: <FiClock /> },
] as const;

export type ActionListKey = (typeof actionsWithIcons)[number]["title"];

const methodColors: Record<string, string> = {
  create: "text-green-800 dark:text-green-400",
  get: "text-blue-800 dark:text-blue-400",
  update: "text-yellow-600",
  delete: "text-red-800 dark:text-red-400",
};

/** Icon and text colour for a recorded action such as "rota.staff.create". */
export function getActionDisplay(action: string): {
  icon: ReactNode;
  className: string;
} {
  const separator = action.lastIndexOf(".");
  const title = action.slice(0, separator);
  const method = action.slice(separator + 1);

  return {
    icon: actionsWithIcons.find((item) => item.title === title)?.icon ?? (
      <FaUser />
    ),
    className: methodColors[method] ?? "text-fg",
  };
}
