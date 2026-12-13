"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

import { useSession } from "@/lib/auth/session";
import { refreshPush, setAppBadge } from "@/lib/pwa/push";
import { useCurrentUserId, useUnreadMessageCount } from "@/lib/repo";

/**
 * The push notifications while signed in (PushService in RootView and MainView.swift): registers this browser again
 * once the session is confirmed, opens the chat of a clicked notification in this window (the service worker sends
 * `OPEN_URL`) and keeps the badge of the installed app at the number of unread messages.
 */
export function PushNotifications() {
  const session = useSession();
  const router = useRouter();
  const unread = useUnreadMessageCount(useCurrentUserId());

  useEffect(() => {
    if (session.status === "signedIn") void refreshPush();
  }, [session.status]);

  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    const onMessage = (event: MessageEvent) => {
      const url = event.data?.type === "OPEN_URL" ? event.data.url : null;
      if (typeof url === "string" && url.startsWith("/")) router.push(url);
    };
    navigator.serviceWorker.addEventListener("message", onMessage);
    return () => navigator.serviceWorker.removeEventListener("message", onMessage);
  }, [router]);

  useEffect(() => {
    if (unread !== undefined) setAppBadge(unread);
  }, [unread]);

  return null;
}
