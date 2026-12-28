import moment from "moment";
import Image from "next/image";
import type { HistoryRecord, User } from "../../../models";
import { getRandomSlateShade, getSlateColorStyle } from "../../../utils/random";
import { getActionDisplay } from "./historyActions";

type Props = {
  isLoading: boolean;
  records: (HistoryRecord & { user: User })[];
};

export default function HistoryTable({ isLoading, records }: Props) {
  return (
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
          {isLoading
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
            : records.map((record, index) => {
                const { icon, className } = getActionDisplay(record.action);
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
                        className={`flex items-center gap-2 ${className}`}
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
  );
}
