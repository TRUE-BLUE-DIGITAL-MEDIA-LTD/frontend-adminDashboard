import React, { ReactNode } from "react";
import { Announcement } from "../../models";
import {
  FiAlertCircle,
  FiAlertTriangle,
  FiCheckCircle,
  FiInfo,
} from "react-icons/fi";

type Props = {
  announcement: Announcement;
};
function AnnoucementShow({ announcement }: Props) {
  let icon: ReactNode = <FiInfo />;
  switch (announcement.status) {
    case "info":
      icon = <FiInfo />;
      break;
    case "success":
      icon = <FiCheckCircle />;
      break;
    case "warning":
      icon = <FiAlertTriangle />;
      break;
    case "error":
      icon = <FiAlertCircle />;
      break;
  }
  return (
    <div
      className={`fixed bottom-0 z-50 flex h-14 w-full items-center justify-start gap-2 
        ${announcement.status === "info" ? "bg-blue-500/10" : announcement.status === "success" ? "bg-green-500/10" : announcement.status === "warning" ? "bg-yellow-500/10" : "bg-red-500/10"}
        `}
    >
      <div
        className={`h-full w-3 shrink-0 ${announcement.status === "info" ? "bg-blue-700" : announcement.status === "success" ? "bg-green-700" : announcement.status === "warning" ? "bg-yellow-700" : "bg-red-700"}
        `}
      />
      <div
        className={`flex shrink-0 items-center justify-center ${announcement.status === "info" ? "text-blue-700 dark:text-blue-400" : announcement.status === "success" ? "text-green-700 dark:text-green-400" : announcement.status === "warning" ? "text-yellow-700 dark:text-yellow-400" : "text-red-700 dark:text-red-400"}`}
      >
        {icon}
      </div>
      <div className="flex max-h-full min-w-0 flex-1 flex-wrap items-center gap-x-2 overflow-y-auto break-words py-1 pr-3 text-sm sm:text-base">
        <h1
          className={`font-semibold ${announcement.status === "info" ? "text-blue-700 dark:text-blue-400" : announcement.status === "success" ? "text-green-700 dark:text-green-400" : announcement.status === "warning" ? "text-yellow-700 dark:text-yellow-400" : "text-red-700 dark:text-red-400"}`}
        >
          {announcement.title}
        </h1>
        <p
          className={`font-normal ${announcement.status === "info" ? "text-blue-500" : announcement.status === "success" ? "text-green-500" : announcement.status === "warning" ? "text-yellow-500" : "text-red-500"}`}
        >
          {announcement.description}
        </p>
      </div>
    </div>
  );
}

export default AnnoucementShow;
