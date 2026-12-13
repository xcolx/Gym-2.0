// Web Push, the web counterpart of PushService.swift: the push notifications of new messages, friend requests, groups
// and friends who are working out for this browser. The service worker shows them and opens their chat when one is clicked
// (scripts/sw/worker.js), so they need the worker of a production build. Safari on iOS only has them in the app added
// to the home screen.
//
// - The browser only asks for the permission after a click, so they are turned on in the settings (NotificationsSection).
// - The subscription is registered with the backend after every start and login (`refreshPush()` from the AppShell),
//   since the backend removes the ones that didn't register for 60 days. It belongs to the session, a logout removes
//   it on the server. It carries the browser's time zone, the user's "today" for the notifications of friends who are
//   working out, so it is registered again when the time zone changed.

import { pushApi } from "@/lib/api";
import { createStore, useStore } from "@/lib/store";

/**
 * unknown: not read yet. unsupported: no service worker or Push API. denied: blocked in the browser, which only the
 * browser's settings can change. off / on: whether this browser gets the notifications.
 */
export type PushState = "unknown" | "unsupported" | "denied" | "off" | "on";

const pushStore = createStore<PushState>("unknown");

export function usePushState(): PushState {
  return useStore(pushStore);
}

/** The endpoint and time zone the backend has, since the page loaded or the last login */
let registeredEndpoint: string | null = null;
let registeredTimeZone: string | null = null;

/** The IANA time zone of the browser, undefined if it doesn't know it */
export function browserTimeZone(): string | undefined {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || undefined;
  } catch {
    return undefined;
  }
}

export function isPushSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window &&
    // Only production builds register the service worker
    process.env.NODE_ENV === "production"
  );
}

async function currentSubscription(): Promise<PushSubscription | null> {
  const registration = await navigator.serviceWorker.getRegistration();
  return (await registration?.pushManager.getSubscription()) ?? null;
}

/** Reads the state again, e.g. when the settings are shown */
export async function loadPushState(): Promise<PushState> {
  let state: PushState;
  if (!isPushSupported()) state = "unsupported";
  else if (Notification.permission === "denied") state = "denied";
  else if (Notification.permission === "granted" && (await currentSubscription())) state = "on";
  else state = "off";
  pushStore.set(state);
  return state;
}

/** After every start and login: registers the subscription of this browser, if it has one */
export async function refreshPush(): Promise<void> {
  if (isPushSupported() && Notification.permission === "granted") {
    try {
      const subscription = await currentSubscription();
      if (subscription) await register(subscription);
    } catch (error) {
      // Again with the next start
      console.error("Registering for push notifications failed", error);
    }
  }
  await loadPushState();
}

async function register(subscription: PushSubscription): Promise<void> {
  const { endpoint, keys } = subscription.toJSON();
  const timezone = browserTimeZone();
  if (!endpoint || !keys?.p256dh || !keys.auth) return;
  if (endpoint === registeredEndpoint && (timezone ?? null) === registeredTimeZone) return;
  await pushApi.register({ platform: "web", endpoint, keys: { p256dh: keys.p256dh, auth: keys.auth }, timezone });
  registeredEndpoint = endpoint;
  registeredTimeZone = timezone ?? null;
}

/**
 * Turns the notifications on for this browser: asks for the permission, subscribes and registers. Call it right in the
 * click handler, Safari only asks during the click. Throws if the server can't be reached.
 */
export async function enablePush(): Promise<PushState> {
  if (!isPushSupported()) return loadPushState();
  // Before anything else is awaited
  const permission = Notification.permission === "default" ? await Notification.requestPermission() : Notification.permission;
  if (permission !== "granted") return loadPushState();
  const registration = await navigator.serviceWorker.ready;
  let subscription = await registration.pushManager.getSubscription();
  if (!subscription) {
    const { publicKey } = await pushApi.vapidPublicKey();
    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: bytesFromBase64Url(publicKey),
    });
  }
  registeredEndpoint = null;
  await register(subscription);
  return loadPushState();
}

/** Turns them off for this browser: removed on the server, then unsubscribed. Throws if the server can't be reached. */
export async function disablePush(): Promise<PushState> {
  await pushApi.remove();
  registeredEndpoint = null;
  await (await currentSubscription())?.unsubscribe();
  return loadPushState();
}

/** After the logout, which removed the registration on the server: the user's notifications and badge are removed */
export async function resetPush(): Promise<void> {
  registeredEndpoint = null;
  if (!isPushSupported()) return;
  await closeNotifications();
  setAppBadge(0);
}

/** The chat is shown: its notifications are removed (the backend gives them the tag `chat-<id>`) */
export function closeChatNotifications(chatId: number): Promise<void> {
  return closeNotifications(`chat-${chatId}`);
}

async function closeNotifications(tag?: string): Promise<void> {
  if (!isPushSupported()) return;
  try {
    const registration = await navigator.serviceWorker.getRegistration();
    const notifications = (await registration?.getNotifications(tag ? { tag } : undefined)) ?? [];
    notifications.forEach((notification) => notification.close());
  } catch {
    // Nothing to close
  }
}

/** The badge of the installed app: the number of unread messages, where the browser supports it */
export function setAppBadge(count: number): void {
  if (typeof navigator === "undefined" || !("setAppBadge" in navigator)) return;
  void (count > 0 ? navigator.setAppBadge(count) : navigator.clearAppBadge()).catch(() => {});
}

export function bytesFromBase64Url(value: string): Uint8Array<ArrayBuffer> {
  const base64 = value.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(value.length / 4) * 4, "=");
  return Uint8Array.from(atob(base64), (character) => character.charCodeAt(0));
}
