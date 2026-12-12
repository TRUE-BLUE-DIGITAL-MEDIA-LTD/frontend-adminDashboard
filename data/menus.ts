import { BiSolidCategory } from "react-icons/bi";
import { BsTools } from "react-icons/bs";
import { FcCustomerSupport } from "react-icons/fc";
import {
  MdAdminPanelSettings,
  MdEditNote,
  MdEmail,
  MdEventNote,
  MdInsights,
  MdLinkOff,
  MdOutlineDomain,
  MdWeb,
} from "react-icons/md";

export const menusSidebar = [
  { title: "Landing Pages", url: "/", icon: MdWeb },
  { title: "Domains Library", url: "/domain", icon: MdOutlineDomain },
  { title: "Submissions", url: "/customer", icon: FcCustomerSupport },
  {
    title: "Control Center",
    url: "/manage-account",
    icon: MdAdminPanelSettings,
  },
  { title: "Link Audit", url: "/link-audit", icon: MdLinkOff },
  { title: "Analytics", url: "/analytics", icon: MdInsights },
  { title: "Inbox", url: "/inbox", icon: MdEmail },
  // Visible per role / rota profile (see isMenuVisible in sidebarDashboard.tsx).
  { title: "Rota", url: "/rota", icon: MdEventNote },
  // Admin only (see isMenuVisible in sidebarDashboard.tsx).
  { title: "Site Content", url: "/site-content", icon: MdEditNote },
  {
    title: "Oxy Tools",
    url: "/tools",
    icon: BsTools,
    childs: [
      { title: "Performance", params: "partners-performance" },
      { title: "Sales", params: "league-table" },
      { title: "SMS Report", params: "sms-report" },
      { title: "Cloud Phone", params: "cloud-phone" },
      { title: "Oxy PVA", params: "sms-pva" },
      { title: "Oxy Berry", params: "sms-berry" },
      { title: "OxyGT", params: "sms-getatext" },
      { title: "Oxy Pool", params: "sms-pool" },
      { title: "Oxy Text", params: "sms-textverified" },
      { title: "Oxy Pin", params: "sms-pinverify" },
      { title: "Oxy Bow", params: "sms-bower" },
      { title: "Oxy V", params: "sms-virtualsms" },
      { title: "Oxy Bulk", params: "sms-bulk" },
      { title: "Oxy SMS", params: "sms-etms" },
      { title: "IntimateInfo Content", params: "intimate-info-content" },

      {
        title: "Website Builder",
        url: "https://sitestudio.oxyclick.com",
        params: "",
      },
      { title: "Payslip Generator", params: "payslip" },
    ] as const,
  },
] as const;

// The one entry with a submenu ("Oxy Tools"), wherever it sits in the list.
type MenuWithChilds = Extract<
  (typeof menusSidebar)[number],
  { childs: readonly unknown[] }
>;
export type MenuSidebar = (typeof menusSidebar)[number] & {
  childs?: MenuWithChilds["childs"];
};
export type OxyClickTools = MenuWithChilds["childs"][number]["params"];
