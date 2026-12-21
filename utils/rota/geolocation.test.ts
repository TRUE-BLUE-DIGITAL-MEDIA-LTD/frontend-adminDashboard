import { describe, expect, it, vi } from "vitest";
import { GeoError, WATCHDOG_MS, geoMessage, getPosition } from "./geolocation";

type Coords = { latitude: number; longitude: number; accuracy: number };

function okGeo(coords: Coords) {
  const getCurrentPosition = vi.fn(
    (
      success: PositionCallback,
      _error?: PositionErrorCallback | null,
      _options?: PositionOptions,
    ) => success({ coords, timestamp: 0 } as GeolocationPosition),
  );
  return { geo: { getCurrentPosition } as unknown as Geolocation, getCurrentPosition };
}

function failGeo(code: number) {
  const getCurrentPosition = vi.fn(
    (_success: PositionCallback, error?: PositionErrorCallback | null) =>
      error?.({ code, message: "browser text" } as GeolocationPositionError),
  );
  return { getCurrentPosition } as unknown as Geolocation;
}

async function reasonOf(promise: Promise<unknown>) {
  const err = await promise.then(
    () => null,
    (e) => e,
  );
  expect(err).toBeInstanceOf(GeoError);
  expect(err).toBeInstanceOf(Error);
  return (err as GeoError).reason;
}

describe("getPosition", () => {
  it("resolves a GeoPoint from the browser position", async () => {
    const { geo } = okGeo({ latitude: 13.7563, longitude: 100.5018, accuracy: 12 });
    await expect(getPosition(geo)).resolves.toEqual({
      latitude: 13.7563,
      longitude: 100.5018,
      accuracyMeters: 12,
    });
  });

  it("asks for a fresh, high-accuracy fix with a 15 second timeout", async () => {
    const { geo, getCurrentPosition } = okGeo({ latitude: 1, longitude: 2, accuracy: 3 });
    await getPosition(geo);
    expect(getCurrentPosition).toHaveBeenCalledTimes(1);
    expect(getCurrentPosition.mock.calls[0][2]).toEqual({
      enableHighAccuracy: true,
      maximumAge: 0,
      timeout: 15000,
    });
  });

  it("maps browser error codes to reasons", async () => {
    expect(await reasonOf(getPosition(failGeo(1)))).toBe("denied");
    expect(await reasonOf(getPosition(failGeo(2)))).toBe("unavailable");
    expect(await reasonOf(getPosition(failGeo(3)))).toBe("timeout");
  });

  it("treats an unknown error code as unavailable", async () => {
    expect(await reasonOf(getPosition(failGeo(99)))).toBe("unavailable");
  });

  it("rejects as unsupported when there is no geolocation object", async () => {
    // The test environment has no navigator.geolocation, as in a browser without the API.
    expect(await reasonOf(getPosition())).toBe("unsupported");
    expect(await reasonOf(getPosition(undefined))).toBe("unsupported");
  });

  it("rejects as unavailable when the browser hands back unusable numbers", async () => {
    const { geo } = okGeo({ latitude: NaN, longitude: 2, accuracy: 3 });
    expect(await reasonOf(getPosition(geo))).toBe("unavailable");
  });

  it("rejects as unavailable when the browser throws synchronously", async () => {
    const geo = {
      getCurrentPosition: () => {
        throw new Error("insecure origin");
      },
    } as unknown as Geolocation;
    expect(await reasonOf(getPosition(geo))).toBe("unavailable");
  });
});

describe("geoMessage", () => {
  it("explains each failure", () => {
    expect(geoMessage("denied")).toBe(
      "Location is blocked. Allow location for this site in your browser settings, then try again.",
    );
    const retry =
      "Could not get your location. Switch on location, move near a window, and try again. If it still fails, ask your manager to enter your time.";
    expect(geoMessage("timeout")).toBe(retry);
    expect(geoMessage("unavailable")).toBe(retry);
    expect(geoMessage("unsupported")).toBe(
      "This browser cannot share a location, so you cannot clock in here.",
    );
  });
});

describe("getPosition edge inputs", () => {
  it("accepts a position whose numbers are all zero", async () => {
    const { geo } = okGeo({ latitude: 0, longitude: 0, accuracy: 0 });
    await expect(getPosition(geo)).resolves.toEqual({ latitude: 0, longitude: 0, accuracyMeters: 0 });
  });

  it("returns only the three contract fields, whatever else the browser reports", async () => {
    const { geo } = okGeo({
      latitude: -33.8688,
      longitude: -151.2093,
      accuracy: 35.5,
      altitude: 10,
      heading: 90,
      speed: 1,
    } as Coords);
    const point = await getPosition(geo);
    expect(Object.keys(point).sort()).toEqual(["accuracyMeters", "latitude", "longitude"]);
    expect(point).toEqual({ latitude: -33.8688, longitude: -151.2093, accuracyMeters: 35.5 });
  });

  it("rejects as unavailable on an infinite or missing accuracy", async () => {
    expect(await reasonOf(getPosition(okGeo({ latitude: 1, longitude: 2, accuracy: Infinity }).geo))).toBe(
      "unavailable",
    );
    expect(
      await reasonOf(
        getPosition(okGeo({ latitude: 1, longitude: 2, accuracy: null as unknown as number }).geo),
      ),
    ).toBe("unavailable");
    expect(await reasonOf(getPosition(okGeo({ latitude: 1, longitude: NaN, accuracy: 3 }).geo))).toBe(
      "unavailable",
    );
  });

  it("rejects as unsupported for a null geolocation or one without getCurrentPosition", async () => {
    expect(await reasonOf(getPosition(null as unknown as Geolocation))).toBe("unsupported");
    expect(await reasonOf(getPosition({} as Geolocation))).toBe("unsupported");
  });

  it("rejects as unavailable when the browser gives no error object", async () => {
    const geo = {
      getCurrentPosition: (_s: PositionCallback, error?: PositionErrorCallback | null) =>
        error?.(undefined as unknown as GeolocationPositionError),
    } as unknown as Geolocation;
    expect(await reasonOf(getPosition(geo))).toBe("unavailable");
  });

  it("uses navigator.geolocation when no object is passed", async () => {
    const { geo, getCurrentPosition } = okGeo({ latitude: 5, longitude: 6, accuracy: 7 });
    vi.stubGlobal("navigator", { geolocation: geo });
    try {
      await expect(getPosition()).resolves.toEqual({ latitude: 5, longitude: 6, accuracyMeters: 7 });
      expect(getCurrentPosition).toHaveBeenCalledTimes(1);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("carries the user-facing message on the error", async () => {
    const err = await getPosition(failGeo(1)).catch((e) => e);
    expect(err.message).toBe(geoMessage("denied"));
    expect(err.message).not.toContain("browser text");
  });
});

describe("getPosition watchdog", () => {
  it("times out after 30 seconds when the browser never answers (ignored permission prompt)", async () => {
    vi.useFakeTimers();
    try {
      const geo = { getCurrentPosition: vi.fn() } as unknown as Geolocation;
      const pending = reasonOf(getPosition(geo));
      expect(WATCHDOG_MS).toBe(30000);
      await vi.advanceTimersByTimeAsync(WATCHDOG_MS);
      expect(await pending).toBe("timeout");
    } finally {
      vi.useRealTimers();
    }
  });

  it("a late browser answer after the watchdog is ignored, and an early one cancels it", async () => {
    vi.useFakeTimers();
    try {
      let succeed: PositionCallback = () => undefined;
      const geo = {
        getCurrentPosition: vi.fn((success: PositionCallback) => {
          succeed = success;
        }),
      } as unknown as Geolocation;
      const late = reasonOf(getPosition(geo));
      await vi.advanceTimersByTimeAsync(WATCHDOG_MS);
      succeed({ coords: { latitude: 1, longitude: 2, accuracy: 3 }, timestamp: 0 } as GeolocationPosition);
      expect(await late).toBe("timeout");

      const early = getPosition(geo);
      succeed({ coords: { latitude: 1, longitude: 2, accuracy: 3 }, timestamp: 0 } as GeolocationPosition);
      await expect(early).resolves.toEqual({ latitude: 1, longitude: 2, accuracyMeters: 3 });
      expect(vi.getTimerCount()).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });
});
