import type { GeoPoint } from "../../models/rota.model";

export type GeoFailure = "unsupported" | "denied" | "unavailable" | "timeout";

export class GeoError extends Error {
  reason: GeoFailure;
  constructor(reason: GeoFailure) {
    super(geoMessage(reason));
    this.name = "GeoError";
    this.reason = reason;
    // Keeps `instanceof GeoError` true when compiled to ES5-style classes.
    Object.setPrototypeOf(this, GeoError.prototype);
  }
}

// GeolocationPositionError codes; spelled out because the constants are not on every error object.
const PERMISSION_DENIED = 1;
const TIMEOUT = 3;

const OPTIONS: PositionOptions = {
  enableHighAccuracy: true,
  maximumAge: 0,
  timeout: 15000,
};

/**
 * The browser's own timeout only starts once permission is granted, so a prompt
 * that is ignored or dismissed without an answer would never settle. This caps
 * the whole wait, prompt included.
 */
export const WATCHDOG_MS = 30000;

function browserGeolocation(): Geolocation | undefined {
  if (typeof navigator === "undefined") return undefined;
  return navigator.geolocation ?? undefined;
}

/**
 * One fresh position from the browser. Rejects with a GeoError and never
 * resolves without usable coordinates, so callers can refuse to clock.
 */
export function getPosition(
  geo: Geolocation | undefined = browserGeolocation(),
): Promise<GeoPoint> {
  return new Promise<GeoPoint>((resolveOnce, rejectOnce) => {
    let settled = false;
    let watchdog: ReturnType<typeof setTimeout> | undefined;
    const settle = (fn: () => void) => {
      if (settled) return;
      settled = true;
      if (watchdog !== undefined) clearTimeout(watchdog);
      fn();
    };
    const resolve = (point: GeoPoint) => settle(() => resolveOnce(point));
    const reject = (error: GeoError) => settle(() => rejectOnce(error));
    if (!geo || typeof geo.getCurrentPosition !== "function") {
      reject(new GeoError("unsupported"));
      return;
    }
    watchdog = setTimeout(() => reject(new GeoError("timeout")), WATCHDOG_MS);
    try {
      geo.getCurrentPosition(
        (position) => {
          const { latitude, longitude, accuracy } = position.coords;
          if (
            !Number.isFinite(latitude) ||
            !Number.isFinite(longitude) ||
            !Number.isFinite(accuracy)
          ) {
            reject(new GeoError("unavailable"));
            return;
          }
          resolve({ latitude, longitude, accuracyMeters: accuracy });
        },
        (error) => {
          if (error?.code === PERMISSION_DENIED) reject(new GeoError("denied"));
          else if (error?.code === TIMEOUT) reject(new GeoError("timeout"));
          else reject(new GeoError("unavailable"));
        },
        OPTIONS,
      );
    } catch {
      reject(new GeoError("unavailable"));
    }
  });
}

export function geoMessage(reason: GeoFailure): string {
  switch (reason) {
    case "denied":
      return "Location is blocked. Allow location for this site in your browser settings, then try again.";
    case "unsupported":
      return "This browser cannot share a location, so you cannot clock in here.";
    case "timeout":
    case "unavailable":
    default:
      return "Could not get your location. Switch on location, move near a window, and try again. If it still fails, ask your manager to enter your time.";
  }
}
