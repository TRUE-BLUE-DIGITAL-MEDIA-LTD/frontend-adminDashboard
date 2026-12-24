"use client";

import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import {
  MdChevronLeft,
  MdChevronRight,
  MdExpandLess,
  MdExpandMore,
} from "react-icons/md";
import {
  MONTHS,
  WEEK_DAYS,
  addDays,
  addMonths,
  getMonthWeeks,
  isSameDay,
  isValidDate,
  selectRangeDay,
  setTimePart,
  startOfDay,
  stepTime,
  withTime,
  type RangeValue,
  type TimeUnit,
} from "./calendar.logic";
import type { Nullable } from "./types";

type PanelProps = {
  value: Nullable<Date | RangeValue>;
  isRange: boolean;
  view: "date" | "month";
  showTime: boolean;
  timeOnly: boolean;
  showButtonBar: boolean;
  autoFocus: boolean;
  /** `isDone` is true when the pick completes the value. */
  onSelect: (value: Date | RangeValue | null, isDone: boolean) => void;
};

const FOCUS_RING =
  "outline-none focus-visible:ring-2 focus-visible:ring-main-color";
const BUTTON = `flex h-10 items-center justify-center rounded-lg text-sm ${FOCUS_RING}`;
const NAV_BUTTON = `${BUTTON} w-10 shrink-0 text-lg text-fg-muted hover:bg-hover hover:text-fg`;
const SELECTED = "bg-main-color font-semibold text-white";
const YEARS_SHOWN = 12;

/** Mounted only while open, so it always starts at the current value. */
export function CalendarPanel({
  value,
  isRange,
  view,
  showTime,
  timeOnly,
  showButtonBar,
  autoFocus,
  onSelect,
}: PanelProps) {
  const [now] = useState(() => new Date());
  const [start, end] = Array.isArray(value) ? value : [value, null];
  const selected = isValidDate(start) ? start : null;
  const rangeEnd = isValidDate(end) ? end : null;

  // The month on screen is the month of the active day, month or year.
  const [active, setActive] = useState(() => startOfDay(selected ?? now));
  const [mode, setMode] = useState<"date" | "month" | "year">(view);
  const rootRef = useRef<HTMLDivElement>(null);
  const shouldFocus = useRef(autoFocus);

  useEffect(() => {
    if (!shouldFocus.current) return;
    shouldFocus.current = false;
    rootRef.current?.querySelector<HTMLElement>("[data-active]")?.focus();
  }, [active, mode]);

  const moveTo = (date: Date) => {
    shouldFocus.current = true;
    setActive(date);
  };
  const changeMode = (next: "date" | "month" | "year", date = active) => {
    shouldFocus.current = true;
    setActive(date);
    setMode(next);
  };

  const pickDay = (day: Date) => {
    setActive(startOfDay(day));
    if (isRange) {
      const next = selectRangeDay(value as Nullable<RangeValue>, day);
      onSelect(next, next[1] !== null);
    } else {
      onSelect(showTime ? withTime(day, selected ?? now) : day, !showTime);
    }
  };
  const pickMonth = (date: Date) => {
    if (view === "month") onSelect(startOfFirstDay(date), true);
    else changeMode("date", date);
  };

  const year = active.getFullYear();
  const month = active.getMonth();
  const firstYear = Math.floor(year / YEARS_SHOWN) * YEARS_SHOWN;
  const stepMonths = { date: 1, month: 12, year: 12 * YEARS_SHOWN }[mode];
  const stepName = { date: "month", month: "year", year: "years" }[mode];
  const title = {
    date: `${MONTHS[month]} ${year}`,
    month: String(year),
    year: `${firstYear} - ${firstYear + YEARS_SHOWN - 1}`,
  }[mode];

  const handleGridKeyDown = (event: KeyboardEvent) => {
    const isDays = mode === "date";
    const unit = mode === "year" ? 12 : 1;
    const move = (days: number, cells: number) =>
      isDays ? addDays(active, days) : addMonths(active, cells * unit);
    const target = {
      ArrowLeft: () => move(-1, -1),
      ArrowRight: () => move(1, 1),
      ArrowUp: () => move(-7, -3),
      ArrowDown: () => move(7, 3),
      Home: () => (isDays ? addDays(active, -active.getDay()) : active),
      End: () => (isDays ? addDays(active, 6 - active.getDay()) : active),
      PageUp: () => addMonths(active, -stepMonths),
      PageDown: () => addMonths(active, stepMonths),
    }[event.key];
    if (!target) return;
    event.preventDefault();
    moveTo(target());
  };

  if (timeOnly) {
    return (
      <div ref={rootRef}>
        <TimePicker
          value={selected ?? withTime(now, now)}
          onChange={(date) => onSelect(date, false)}
        />
      </div>
    );
  }

  return (
    <div ref={rootRef}>
      <div className="mb-2 flex items-center justify-between gap-1">
        <button
          type="button"
          aria-label={`Previous ${stepName}`}
          onClick={() => setActive(addMonths(active, -stepMonths))}
          className={NAV_BUTTON}
        >
          <MdChevronLeft aria-hidden />
        </button>
        {mode === "year" ? (
          <span className="text-sm font-semibold">{title}</span>
        ) : (
          <button
            type="button"
            aria-label={`${title}, choose ${mode === "date" ? "month" : "year"}`}
            onClick={() => changeMode(mode === "date" ? "month" : "year")}
            className={`${BUTTON} px-3 font-semibold hover:bg-hover`}
          >
            {title}
          </button>
        )}
        <button
          type="button"
          aria-label={`Next ${stepName}`}
          onClick={() => setActive(addMonths(active, stepMonths))}
          className={NAV_BUTTON}
        >
          <MdChevronRight aria-hidden />
        </button>
      </div>

      {mode === "date" && (
        <table
          role="grid"
          aria-label={title}
          aria-multiselectable={isRange || undefined}
          onKeyDown={handleGridKeyDown}
          className="w-full table-fixed border-collapse"
        >
          <thead>
            <tr>
              {WEEK_DAYS.map((day) => (
                <th
                  key={day}
                  scope="col"
                  className="h-8 text-center text-xs font-medium text-fg-subtle"
                >
                  {day}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {getMonthWeeks(year, month).map((week) => (
              <tr key={week[0].getTime()}>
                {week.map((day) => {
                  if (day.getMonth() !== month) {
                    return (
                      <td
                        key={day.getTime()}
                        aria-disabled
                        className="h-10 text-center text-sm text-fg-subtle opacity-50"
                      >
                        {day.getDate()}
                      </td>
                    );
                  }
                  const isEnd =
                    isSameDay(day, selected) || isSameDay(day, rangeEnd);
                  const isBetween =
                    selected !== null &&
                    rangeEnd !== null &&
                    day >= startOfDay(selected) &&
                    day <= startOfDay(rangeEnd);
                  const isActive = isSameDay(day, active);
                  return (
                    <td
                      key={day.getTime()}
                      role="gridcell"
                      aria-selected={isEnd || isBetween}
                      className={`p-0 ${isBetween ? "bg-main-color/15 first:rounded-l-lg last:rounded-r-lg" : ""}`}
                    >
                      <button
                        type="button"
                        tabIndex={isActive ? 0 : -1}
                        data-active={isActive || undefined}
                        aria-label={`${MONTHS[month]} ${day.getDate()}, ${year}`}
                        aria-current={isSameDay(day, now) ? "date" : undefined}
                        onClick={() => pickDay(day)}
                        className={`${BUTTON} w-full ${dayStyle(isEnd, isSameDay(day, now))}`}
                      >
                        {day.getDate()}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {mode !== "date" && (
        <div
          role="group"
          aria-label={title}
          onKeyDown={handleGridKeyDown}
          className="grid grid-cols-3 gap-1"
        >
          {Array.from({ length: 12 }, (_, index) => {
            const isMonths = mode === "month";
            const cellYear = isMonths ? year : firstYear + index;
            const isActive = isMonths ? index === month : cellYear === year;
            const isSelected =
              selected?.getFullYear() === cellYear &&
              (!isMonths || selected.getMonth() === index);
            const date = addMonths(
              active,
              isMonths ? index - month : (cellYear - year) * 12,
            );
            return (
              <button
                key={index}
                type="button"
                tabIndex={isActive ? 0 : -1}
                data-active={isActive || undefined}
                aria-label={isMonths ? `${MONTHS[index]} ${year}` : undefined}
                aria-pressed={isSelected}
                onClick={() =>
                  isMonths ? pickMonth(date) : changeMode("month", date)
                }
                className={`${BUTTON} ${dayStyle(isSelected, false)}`}
              >
                {isMonths ? MONTHS[index].slice(0, 3) : cellYear}
              </button>
            );
          })}
        </div>
      )}

      {showTime && mode === "date" && (
        <div className="mt-2 border-t border-line pt-2">
          <TimePicker
            value={selected ?? withTime(active, now)}
            onChange={(date) => onSelect(date, false)}
          />
        </div>
      )}

      {showButtonBar && (
        <div className="mt-2 flex justify-between border-t border-line pt-2">
          <BarButton
            onClick={() => {
              const today = new Date();
              setActive(startOfDay(today));
              onSelect(
                showTime ? withTime(today, today) : startOfDay(today),
                !showTime,
              );
            }}
          >
            Today
          </BarButton>
          <BarButton onClick={() => onSelect(null, true)}>Clear</BarButton>
        </div>
      )}
    </div>
  );
}

const startOfFirstDay = (date: Date) =>
  new Date(date.getFullYear(), date.getMonth(), 1);

const dayStyle = (isSelected: boolean, isToday: boolean) => {
  if (isSelected) return SELECTED;
  return isToday
    ? "font-semibold text-main-color hover:bg-hover"
    : "text-fg hover:bg-hover";
};

function BarButton({
  onClick,
  children,
}: {
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`${BUTTON} px-3 font-medium text-main-color hover:bg-hover`}
    >
      {children}
    </button>
  );
}

type TimePickerProps = { value: Date; onChange: (value: Date) => void };

function TimePicker({ value, onChange }: TimePickerProps) {
  return (
    <div className="flex items-center justify-center gap-2">
      <TimeField unit="hour" value={value} onChange={onChange} />
      <span aria-hidden className="text-lg font-semibold">
        :
      </span>
      <TimeField unit="minute" value={value} onChange={onChange} />
    </div>
  );
}

function TimeField({
  unit,
  value,
  onChange,
}: TimePickerProps & { unit: TimeUnit }) {
  const [draft, setDraft] = useState<string | null>(null);
  const isHour = unit === "hour";
  const amount = isHour ? value.getHours() : value.getMinutes();
  const max = isHour ? 23 : 59;

  const step = (direction: 1 | -1) => {
    setDraft(null);
    onChange(stepTime(value, unit, direction));
  };
  const type = (text: string) => {
    if (!/^\d{0,2}$/.test(text) || Number(text) > max) return;
    setDraft(text);
    if (text !== "") onChange(setTimePart(value, unit, Number(text)));
  };

  return (
    <div className="flex flex-col items-center">
      <button
        type="button"
        tabIndex={-1}
        aria-label={`Next ${unit}`}
        onClick={() => step(1)}
        className={NAV_BUTTON}
      >
        <MdExpandLess aria-hidden />
      </button>
      <input
        type="text"
        inputMode="numeric"
        role="spinbutton"
        aria-label={isHour ? "Hour" : "Minute"}
        aria-valuenow={amount}
        aria-valuemin={0}
        aria-valuemax={max}
        data-active={isHour || undefined}
        value={draft ?? String(amount).padStart(2, "0")}
        onFocus={(event) => event.currentTarget.select()}
        onChange={(event) => type(event.target.value)}
        onBlur={() => setDraft(null)}
        onKeyDown={(event) => {
          if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
          event.preventDefault();
          step(event.key === "ArrowUp" ? 1 : -1);
        }}
        className={`h-10 w-12 rounded-lg border border-line bg-surface text-center text-fg ${FOCUS_RING}`}
      />
      <button
        type="button"
        tabIndex={-1}
        aria-label={`Previous ${unit}`}
        onClick={() => step(-1)}
        className={NAV_BUTTON}
      >
        <MdExpandMore aria-hidden />
      </button>
    </div>
  );
}
