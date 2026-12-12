import moment from "moment-timezone";
import { formatHours } from "./gridModel";

type Props = {
  date: string;
  today: boolean;
  weekend?: boolean;
  compact?: boolean;
  /** Paid hours scheduled that day across everyone shown. */
  hours: number;
};

export default function DayHeader({ date, today, weekend, compact, hours }: Props) {
  const d = moment.utc(date, "YYYY-MM-DD", true);
  return (
    <th
      scope="col"
      data-date={date}
      data-today={today ? "true" : undefined}
      className={`border-b border-l border-line px-2 py-2 text-left align-top font-normal ${
        today ? "bg-main-color/10" : weekend ? "bg-surface/60" : "bg-panel"
      }`}
    >
      <div className={`flex ${compact ? "flex-col items-start gap-0.5" : "items-center justify-between gap-2"}`}>
        <div className="flex items-center gap-2">
          <span
            className={`flex h-7 min-w-7 items-center justify-center rounded-full px-1 text-sm font-semibold tabular-nums ${
              today ? "bg-main-color text-white" : "text-fg"
            }`}
          >
            {d.format("D")}
          </span>
          <span className={`text-xs font-semibold uppercase tracking-wide ${today ? "text-main-color" : "text-fg-muted"}`}>
            {d.format("ddd")}
          </span>
        </div>
        <span
          data-testid={`day-hours-${date}`}
          title="Paid hours scheduled"
          className={`text-xs tabular-nums ${compact ? "pl-1.5" : ""} ${hours > 0 ? "font-semibold text-fg-muted" : "text-fg-subtle"}`}
        >
          {hours > 0 ? formatHours(hours) : "–"}
        </span>
      </div>
    </th>
  );
}
