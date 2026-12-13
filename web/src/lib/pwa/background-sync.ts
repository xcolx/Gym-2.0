// Uploads the local changes from the service worker once there is a connection again, also when the app is closed
// (Background Sync: Chrome, Edge and Samsung Internet on Android and desktop, not Safari or Firefox). The page
// registers a one-off sync with a tag per user when it is hidden with changes that aren't on the server yet, the
// worker then runs `backgroundPush` (lib/sync/background-push.ts) when the browser has a connection, also several
// times if it fails. See "Background upload" in ARCHITECTURE.md.
//
// Only plain functions without browser globals at the top level: the service worker bundles this file too.

const TAG_PREFIX = "gym2-push-";

/** The tag of the sync that uploads the changes of the user's database */
export function backgroundPushTag(userId: number): string {
  return `${TAG_PREFIX}${userId}`;
}

/** The user of a sync tag, null if the tag isn't one of `backgroundPushTag` */
export function userIdOfBackgroundPushTag(tag: string): number | null {
  const match = /^gym2-push-(\d+)$/.exec(tag);
  return match ? Number(match[1]) : null;
}

interface SyncManager {
  register(tag: string): Promise<void>;
}

/** Whether the browser can upload the changes in the background. Only production builds have a service worker. */
export function isBackgroundPushSupported(): boolean {
  return (
    process.env.NODE_ENV === "production" &&
    typeof window !== "undefined" &&
    "serviceWorker" in navigator &&
    "SyncManager" in window
  );
}

/**
 * Asks the browser to run the background upload of the user once it has a connection (right away if it has one).
 * Registering the same tag again while it is waiting does nothing. Resolves to whether it was registered.
 */
export async function requestBackgroundPush(userId: number): Promise<boolean> {
  if (!isBackgroundPushSupported()) return false;
  try {
    const registration = (await navigator.serviceWorker.getRegistration()) as
      | (ServiceWorkerRegistration & { sync?: SyncManager })
      | undefined;
    if (!registration?.active || !registration.sync) return false;
    await registration.sync.register(backgroundPushTag(userId));
    return true;
  } catch (error) {
    // E.g. the permission is blocked by the browser settings
    console.error("Registering the background upload failed", error);
    return false;
  }
}
