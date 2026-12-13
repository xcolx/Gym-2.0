// The endpoints of the push notifications (ios/Gym 2.0/Core/Services/PushService.swift)

import { send, sendVoid } from "../client";

export interface WebPushSubscriptionRequest {
  platform: "web";
  /** `PushSubscription.endpoint`, the URL of the browser's push service */
  endpoint: string;
  /** The keys of `PushSubscription.toJSON()`, base64url */
  keys: { p256dh: string; auth: string };
  /** The IANA time zone of the browser, e.g. "Europe/Zurich": the user's "today" for the notifications of friends' workouts */
  timezone?: string;
}

export const pushApi = {
  /** The VAPID public key (base64url), the applicationServerKey of `pushManager.subscribe()` */
  vapidPublicKey: () => send<{ publicKey: string }>({ method: "GET", path: "/push/vapid-public-key" }),

  /** Registers the browser for the session. Replaces the session's earlier registration. */
  register: (subscription: WebPushSubscriptionRequest) =>
    sendVoid({ method: "PUT", path: "/users/me/push-subscription", json: subscription }),

  /** Removes the registration of the session */
  remove: () => sendVoid({ method: "DELETE", path: "/users/me/push-subscription" }),
};
