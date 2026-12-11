import moment from "moment-timezone";

type Props = { date: string; today: boolean; compact?: boolean };

export default function DayHeader({ date, today, compact }: Props) {
  const d = moment.utc(date, "YYYY-MM-DD", true);
  return (
    <th
      scope="col"
      data-date={date}
      data-today={today ? "true" : undefined}
      className={`border-b border-l border-line px-2 py-2 text-center text-xs font-semibold ${
        today ? "bg-main-color/10 text-main-color" : "bg-panel text-fg-muted"
      } ${compact ? "min-w-[6.5rem]" : "min-w-[9rem]"}`}
    >
      <div>{d.format("ddd")}</div>
      <div className={today ? "text-main-color" : "text-fg"}>{d.format("D MMM")}</div>
    </th>
  );
}
