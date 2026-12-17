// The location messages of the chats ("Current Position" in the + menu of ChatView). The iOS app shows them as a map
// (LocationMessageView.swift), the web as a card that opens the position in a maps app.

import type { Message } from "@/types/models";
import { t } from "@/lib/i18n";

/** The server's preview of a location message, like its `LOCATION_PREVIEW` */
export const LOCATION_PREVIEW = "📍 Location";

/**
 * A position less precise than this isn't sent: it's what browsers give with approximate location only (Chrome on
 * Android, about 1–3 km) or from the IP address. Treated like no access to the location, as on iOS.
 */
export const MAX_LOCATION_ACCURACY_M = 1000;
/** A position at least this precise is taken right away, otherwise the best one after `POSITION_WAIT_MS` */
export const GOOD_LOCATION_ACCURACY_M = 50;
/** How long to wait for a precise position: the first ones often come from Wi-Fi or cell towers */
export const POSITION_WAIT_MS = 10_000;

export interface Coordinates {
  latitude: number;
  longitude: number;
}

/** The position of a location message, null for the other messages (also the ones stored before locations) */
export function messageLocation(message: Message): Coordinates | null {
  if (message.latitude == null || message.longitude == null) return null;
  return { latitude: message.latitude, longitude: message.longitude };
}

/** "47.376900, 8.541700", like the server's fallback text: six decimals are about 10 cm */
export function formatCoordinates({ latitude, longitude }: Coordinates): string {
  return `${latitude.toFixed(6)}, ${longitude.toFixed(6)}`;
}

/** Whether the browser runs on an Apple device (iPadOS reports itself as a Mac), which has Apple Maps */
export function isApplePlatform(userAgent: string): boolean {
  return /iPhone|iPad|iPod|Macintosh/u.test(userAgent);
}

/**
 * The link that opens the position in a maps app: Apple Maps on Apple devices (the app on iPhones and iPads, the
 * website on a Mac), Google Maps everywhere else (the app on Android, the website on a computer). Browsers can't open
 * "the default maps app".
 */
export function mapsUrl({ latitude, longitude }: Coordinates, userAgent: string): string {
  const coordinates = `${latitude},${longitude}`;
  if (isApplePlatform(userAgent)) return `https://maps.apple.com/?ll=${coordinates}&q=${encodeURIComponent("Location")}`;
  return `https://www.google.com/maps/search/?api=1&query=${coordinates}`;
}

/** Why no position can be sent, see `locationProblemAlert` */
export type LocationProblem = "noAccess" | "unavailable";

/** The title and message of the alert for a problem (the alert of LocationPicker.swift) */
export function locationProblemAlert(problem: LocationProblem): { title: string; message: string } {
  switch (problem) {
    case "noAccess":
      return {
        title: t`No access to your location`,
        message: t`Gym 2.0 needs access to your precise location to send it. You can allow it in the settings of your browser.`,
      };
    case "unavailable":
      return { title: t`Location unavailable`, message: t`Your position could not be determined. Try again in a moment.` };
  }
}
