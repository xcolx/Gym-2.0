// The current position of the device for a location message (LocationPicker.swift on iOS)

import {
  GOOD_LOCATION_ACCURACY_M,
  MAX_LOCATION_ACCURACY_M,
  POSITION_WAIT_MS,
  type Coordinates,
  type LocationProblem,
} from "@/lib/domain/location";

/** Rejects `currentPosition` with why no position can be sent */
export class LocationProblemError extends Error {
  constructor(readonly problem: LocationProblem) {
    super(problem);
    this.name = "LocationProblemError";
  }
}

/**
 * The position of the device: the first one that is precise to `GOOD_LOCATION_ACCURACY_M`, otherwise the most precise
 * one within `POSITION_WAIT_MS`. Asks for access the first time. Rejects with a `LocationProblemError`: "noAccess" if
 * the access is denied or the best position is less precise than `MAX_LOCATION_ACCURACY_M` (only approximate location
 * allowed), "unavailable" if there is no position at all.
 */
export function currentPosition(
  geolocation: Geolocation | undefined = typeof navigator === "undefined" ? undefined : navigator.geolocation,
  waitMs = POSITION_WAIT_MS,
): Promise<Coordinates> {
  return new Promise((resolve, reject) => {
    if (!geolocation) {
      reject(new LocationProblemError("unavailable"));
      return;
    }
    let best: GeolocationPosition | null = null;
    let done = false;

    const finish = () => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      geolocation.clearWatch(watchId);
      if (best === null) reject(new LocationProblemError("unavailable"));
      else if (best.coords.accuracy > MAX_LOCATION_ACCURACY_M) reject(new LocationProblemError("noAccess"));
      else resolve({ latitude: best.coords.latitude, longitude: best.coords.longitude });
    };

    const watchId = geolocation.watchPosition(
      (position) => {
        if (best === null || position.coords.accuracy < best.coords.accuracy) best = position;
        if (position.coords.accuracy <= GOOD_LOCATION_ACCURACY_M) finish();
      },
      (error) => {
        if (error.code !== error.PERMISSION_DENIED || done) return;
        // Denied (also later in the settings): nothing to wait for
        done = true;
        clearTimeout(timer);
        geolocation.clearWatch(watchId);
        reject(new LocationProblemError("noAccess"));
      },
      // No cached position, the user is sending where they are now
      { enableHighAccuracy: true, maximumAge: 0, timeout: waitMs },
    );
    const timer = setTimeout(finish, waitMs);
  });
}
