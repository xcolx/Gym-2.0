import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { currentPosition, LocationProblemError } from "./current-position";

const PERMISSION_DENIED = 1;
const POSITION_UNAVAILABLE = 2;

/** A Geolocation whose watch the test feeds with positions and errors */
function fakeGeolocation() {
  let onPosition: PositionCallback = () => {};
  let onError: PositionErrorCallback | null | undefined = null;
  const geolocation = {
    watchPosition: vi.fn((success: PositionCallback, error?: PositionErrorCallback | null) => {
      onPosition = success;
      onError = error;
      return 1;
    }),
    clearWatch: vi.fn(),
    getCurrentPosition: vi.fn(),
  };
  return {
    geolocation: geolocation as unknown as Geolocation,
    clearWatch: geolocation.clearWatch,
    position: (latitude: number, longitude: number, accuracy: number) =>
      onPosition({ coords: { latitude, longitude, accuracy } } as GeolocationPosition),
    error: (code: number) =>
      onError?.({ code, PERMISSION_DENIED, POSITION_UNAVAILABLE, TIMEOUT: 3, message: "" } as GeolocationPositionError),
  };
}

const problemOf = (promise: Promise<unknown>) =>
  promise.then(
    () => null,
    (error: unknown) => (error instanceof LocationProblemError ? error.problem : error),
  );

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("current position", () => {
  it("takes the first precise position right away", async () => {
    const fake = fakeGeolocation();
    const result = currentPosition(fake.geolocation, 10_000);
    fake.position(47.3769, 8.5417, 20);
    await expect(result).resolves.toEqual({ latitude: 47.3769, longitude: 8.5417 });
    expect(fake.clearWatch).toHaveBeenCalledWith(1);
  });

  it("waits for a better position and takes the most precise one in the end", async () => {
    const fake = fakeGeolocation();
    const result = currentPosition(fake.geolocation, 10_000);
    fake.position(47.1, 8.1, 400);
    fake.position(47.2, 8.2, 120);
    fake.position(47.3, 8.3, 300);
    await vi.advanceTimersByTimeAsync(10_000);
    await expect(result).resolves.toEqual({ latitude: 47.2, longitude: 8.2 });
  });

  it("treats an approximate position like no access", async () => {
    const fake = fakeGeolocation();
    const result = problemOf(currentPosition(fake.geolocation, 10_000));
    fake.position(47.3, 8.5, 2_500);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(await result).toBe("noAccess");
  });

  it("stops right away when the access is denied", async () => {
    const fake = fakeGeolocation();
    const result = problemOf(currentPosition(fake.geolocation, 10_000));
    fake.error(PERMISSION_DENIED);
    expect(await result).toBe("noAccess");
    expect(fake.clearWatch).toHaveBeenCalled();
  });

  it("is unavailable without a position or without geolocation", async () => {
    const fake = fakeGeolocation();
    const result = problemOf(currentPosition(fake.geolocation, 10_000));
    // keeps waiting, a position may still come
    fake.error(POSITION_UNAVAILABLE);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(await result).toBe("unavailable");
    expect(await problemOf(currentPosition(undefined))).toBe("unavailable");
  });
});
