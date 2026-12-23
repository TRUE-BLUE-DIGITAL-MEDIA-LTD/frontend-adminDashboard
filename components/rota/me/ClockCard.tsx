import { useRef, useState } from "react";
import Swal from "../../ui/swal";
import type { ClockInBody, GeoPoint, RotaJobRole, RotaLocation } from "../../../models";
import { useAttendanceMe, useClockIn, useClockOut, useFinishShift, useStartBreak } from "../../../react-query/rota";
import { isPhone } from "../../../utils/rota/device";
import { GeoError, geoMessage, getPosition, type GeoFailure } from "../../../utils/rota/geolocation";
import { formatAccuracy, formatBreak, timeIn } from "../attendance/attendance.logic";
import { fieldClass, ghostBtn, labelClass, primaryBtn, showRotaError, showRotaSuccess } from "../staff/notify";

type Props = { locations: RotaLocation[]; jobRoles: RotaJobRole[] };
type Action = "in" | "out" | "break";
type Phase = "idle" | "locating" | "saving";

const DONE: Record<Action, string> = { in: "Clocked in", out: "Clocked out", break: "Break started" };
/** A clock-out this close to the shift's end is a finish, not a break (the server's grace). */
const FINISH_GRACE_MS = 5 * 60_000;

/** Zone of a location the page knows; otherwise the device's own zone. */
export function zoneFor(locations: RotaLocation[], locationId: string | undefined): string {
  const known = locations.find((l) => l.id === locationId)?.timezone;
  if (known) return known;
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}

const cardClass = "flex flex-col gap-3 rounded-2xl border border-line bg-panel p-4";

export default function ClockCard({ locations, jobRoles }: Props) {
  const meQuery = useAttendanceMe();
  const clockIn = useClockIn();
  const clockOut = useClockOut();
  const startBreak = useStartBreak();
  const finishShift = useFinishShift();
  const [phase, setPhase] = useState<Phase>("idle");
  const [pressed, setPressed] = useState<Action>("in");
  const [failure, setFailure] = useState<{ reason: GeoFailure; action: Action } | null>(null);
  const [chosenLocationId, setChosenLocationId] = useState("");
  // State updates are async; the ref stops a double tap from starting two clockings.
  const busy = useRef(false);

  const me = meQuery.data;
  if (!me) {
    return (
      <section aria-label="Clock in and out" className={cardClass}>
        {meQuery.error ? (
          <div role="alert" className="flex items-center justify-between gap-3 text-sm text-rose-500">
            <span>Could not load your attendance.</span>
            <button type="button" className={`${ghostBtn} min-h-[44px]`} onClick={() => meQuery.refetch()}>
              Retry
            </button>
          </div>
        ) : (
          <p className="text-sm text-fg-muted">Loading…</p>
        )}
      </section>
    );
  }

  const { open, shift } = me;
  const breakSince = open ? null : me.breakSince ?? null;
  const main: Action = open ? "out" : "in";
  const ownLocations = locations.filter((l) => me.locationIds.includes(l.id));
  const mustChoose = !open && me.needsLocation;
  const locationId = mustChoose && me.locationIds.includes(chosenLocationId) ? chosenLocationId : "";

  const shiftLine = () => {
    if (!shift) return "No shift scheduled";
    const tz = zoneFor(locations, shift.locationId);
    const parts = [
      "Today",
      `${timeIn(shift.startAt, tz)}–${timeIn(shift.endAt, tz)}`,
      locations.find((l) => l.id === shift.locationId)?.name,
      jobRoles.find((r) => r.id === shift.jobRoleId)?.name,
    ];
    return parts.filter(Boolean).join(" · ");
  };

  const clockInBody = (point: GeoPoint): ClockInBody => {
    if (shift) return point;
    if (mustChoose) return { ...point, locationId };
    // Unscheduled with a single location: filled in without asking.
    return me.locationIds.length === 1 ? { ...point, locationId: me.locationIds[0] } : point;
  };

  /** What a press on Clock out should do: finish, a break instead, or nothing. */
  const confirmOut = async (): Promise<Action | null> => {
    if (shift && Date.now() < new Date(shift.endAt).getTime() - FINISH_GRACE_MS) {
      const answer = await Swal.fire({
        title: "Taking a break?",
        text: `Your shift ends at ${timeIn(shift.endAt, zoneFor(locations, shift.locationId))}.`,
        icon: "question",
        confirmButtonText: "Start break",
        showDenyButton: true,
        denyButtonText: "Finish shift",
        showCancelButton: true,
        cancelButtonText: "Not yet",
      });
      if (answer.isConfirmed) return "break";
      return answer.isDenied ? "out" : null;
    }
    const answer = await Swal.fire({
      title: "Clock out now?",
      icon: "question",
      showCancelButton: true,
      confirmButtonText: "Clock out",
      cancelButtonText: "Not yet",
    });
    return answer.isConfirmed ? "out" : null;
  };

  /** Not coming back from the break: no position needed, the break's start is the finish. */
  const finishFromBreak = async () => {
    if (busy.current || !breakSince) return;
    busy.current = true;
    try {
      const at = timeIn(breakSince, zoneFor(locations, shift?.locationId));
      const answer = await Swal.fire({
        title: "Finish your shift?",
        text: `Your finish time will be ${at}, when your break started.`,
        icon: "question",
        showCancelButton: true,
        confirmButtonText: "Finish shift",
        cancelButtonText: "Not yet",
      });
      if (!answer.isConfirmed) return;
      setFailure(null);
      setPhase("saving");
      try {
        await finishShift.mutateAsync();
        showRotaSuccess("Shift finished");
      } catch (err) {
        showRotaError(err);
        meQuery.refetch();
      }
    } finally {
      busy.current = false;
      setPhase("idle");
    }
  };

  const run = async (asked: Action, confirmFirst: boolean) => {
    let which = asked;
    if (busy.current) return;
    if (which === "in" && mustChoose && !locationId) return;
    busy.current = true;
    try {
      if (which === "out" && confirmFirst) {
        const chosen = await confirmOut();
        if (!chosen) return;
        which = chosen;
      }
      setPressed(which);
      setFailure(null);
      setPhase("locating");
      let point: GeoPoint;
      try {
        point = await getPosition();
      } catch (err) {
        // No position, no request: the server would refuse it anyway.
        setFailure({ reason: err instanceof GeoError ? err.reason : "unavailable", action: which });
        return;
      }
      setPhase("saving");
      try {
        if (which === "in") await clockIn.mutateAsync(clockInBody(point));
        else if (which === "break") await startBreak.mutateAsync(point);
        else await clockOut.mutateAsync(point);
        showRotaSuccess(which === "in" && breakSince ? "Break ended" : DONE[which]);
      } catch (err) {
        showRotaError(err);
        // The card may be out of date (already clocked in elsewhere, shift window passed).
        meQuery.refetch();
      }
    } finally {
      busy.current = false;
      setPhase("idle");
    }
  };

  const onPhone = isPhone();
  const working = phase !== "idle";
  // A failure belongs to the action that failed. If the card has since flipped (a manager
  // entered the clock-in), it is stale: showing its "Try again" would clock the other way.
  const shownFailure = failure && (failure.action === "in") === (main === "in") ? failure : null;
  const canBreak = !!open && !!shift;
  const busyLabel = phase === "locating" ? "Getting your location…" : "Saving…";
  const idleLabel = main === "out" ? "Clock out" : breakSince ? "End break" : "Clock in";
  // Progress shows on the button for what is being done, which the prompt may have changed.
  const breakBusy = working && canBreak && pressed === "break";
  const label = working && !breakBusy ? busyLabel : idleLabel;

  return (
    <section aria-label="Clock in and out" className={cardClass}>
      <p className="text-sm font-semibold text-fg">{shiftLine()}</p>
      {open && (
        <p className="text-sm text-fg-muted">
          Clocked in {timeIn(open.clockInAt, zoneFor(locations, open.locationId))} ·{" "}
          {open.clockIn ? `location saved ${formatAccuracy(open.clockIn)}` : "entered by manager"}
        </p>
      )}
      {breakSince && (
        <p className="text-sm text-fg-muted">
          On break since {timeIn(breakSince, zoneFor(locations, shift?.locationId))}
          {shift?.breakMinutes ? ` · ${formatBreak(shift.breakMinutes)} planned` : ""}
        </p>
      )}
      {!onPhone && (
        <p data-phone-only className="rounded-xl border border-line p-3 text-sm text-fg">
          Clocking in and out only works on a phone, because a computer cannot give your exact location. Open this
          page on your phone. Already on your phone? Turn off “Desktop site” in your browser menu.
        </p>
      )}
      {onPhone && mustChoose && (
        <div className="flex flex-col gap-1">
          <label htmlFor="clock-location" className={labelClass}>
            Where are you working?
          </label>
          <select
            id="clock-location"
            className={`${fieldClass} min-h-[44px]`}
            value={locationId}
            disabled={working}
            onChange={(e) => setChosenLocationId(e.target.value)}
          >
            <option value="">Choose a location</option>
            {ownLocations.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </select>
        </div>
      )}
      {onPhone && canBreak && (
        <button
          type="button"
          data-break
          className={`${primaryBtn} min-h-[48px] w-full text-base`}
          disabled={working}
          onClick={() => run("break", false)}
        >
          {breakBusy ? busyLabel : "Start break"}
        </button>
      )}
      {onPhone && (
        <button
          type="button"
          data-clock={main}
          className={`${canBreak ? ghostBtn : primaryBtn} min-h-[48px] w-full text-base`}
          disabled={working || (mustChoose && !locationId)}
          onClick={() => run(main, true)}
        >
          {label}
        </button>
      )}
      {onPhone && breakSince && (
        <button
          type="button"
          data-finish
          className={`${ghostBtn} min-h-[48px] w-full text-base`}
          disabled={working}
          onClick={finishFromBreak}
        >
          Finish shift
        </button>
      )}
      <p aria-live="polite" className="sr-only">
        {phase === "locating" ? "Getting your location" : ""}
      </p>
      {shownFailure && !working && (
        <div role="alert" className="flex flex-col gap-3 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-sm text-fg">
          <p>{geoMessage(shownFailure.reason)}</p>
          {shownFailure.reason !== "unsupported" && (
            <button
              type="button"
              data-retry
              className={`${ghostBtn} min-h-[44px] self-start`}
              // Same action as the one that failed (see shownFailure): a failed clock-out was
              // already confirmed, and a retry can never clock the other way.
              onClick={() => run(shownFailure.action, false)}
            >
              Try again
            </button>
          )}
        </div>
      )}
    </section>
  );
}
