"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

import { Alert } from "@/components/ui/Alert";
import { canSync, isSessionActive, useSession } from "@/lib/auth/session";
import { useDb } from "@/lib/db";
import { pollsChats } from "@/lib/domain/chat-feature";
import { isBackgroundPushSupported, requestBackgroundPush } from "@/lib/pwa/background-sync";
import { useUnpushedChangeCount } from "@/lib/repo/hooks";
import { t } from "@/lib/i18n";
import { CHAT_LIST_POLL_INTERVAL_MS, useChatPolling } from "./chat-polling";
import { dismissRejectedChanges, startSyncEngine } from "./engine";
import { useRejectedChanges } from "./state";

/**
 * Runs the sync while the session is confirmed and the database of the user is open (the SyncService of MainView.swift),
 * polls the chats on the chat routes and shows the changes the server rejected ("Not saved" alert of MainView).
 * Mounted once by the AppShell.
 */
export function SyncRunner() {
  const session = useSession();
  const db = useDb();
  const pathname = usePathname();
  // Only once GET /users/me confirmed the user of the cookie, and not the database of another user that is still open
  // while the session switches
  const active = canSync(session, db?.name);

  useEffect(() => {
    if (!active || !db) return;
    return startSyncEngine(db);
  }, [active, db]);

  // Not on the AI chats: their conversations are server-only, the polls would only use the rate limits
  useChatPolling(CHAT_LIST_POLL_INTERVAL_MS, { enabled: active && pollsChats(pathname) });

  // Also while the session is restoring (opened offline): the worker checks the account itself
  useBackgroundPush(db && isSessionActive(session) ? session.userId : null);

  return <RejectedChangesAlert />;
}

/**
 * When the page is hidden (the app is closed or switched) with changes that aren't on the server, asks the browser
 * to upload them from the service worker once it has a connection (lib/pwa/background-sync.ts). Not on every change:
 * online the sync of the page pushes them 3 s later.
 */
function useBackgroundPush(userId: number | null) {
  const unpushedChanges = useUnpushedChangeCount();
  // Read synchronously when the page is hidden, it may be frozen right after
  const hasUnpushedChanges = useRef(false);
  useEffect(() => {
    hasUnpushedChanges.current = (unpushedChanges ?? 0) > 0;
  }, [unpushedChanges]);

  useEffect(() => {
    if (userId === null || !isBackgroundPushSupported()) return;
    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden" && hasUnpushedChanges.current) void requestBackgroundPush(userId);
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => document.removeEventListener("visibilitychange", onVisibilityChange);
  }, [userId]);
}

/** `.alert("Not saved", ...) { Button("OK", role: .cancel) }` of MainView.swift */
function RejectedChangesAlert() {
  const messages = useRejectedChanges();
  return (
    <Alert
      open={messages.length > 0}
      title={t`Not saved`}
      message={messages.join("\n\n")}
      buttons={[{ label: "OK", role: "cancel" }]}
      onClose={dismissRejectedChanges}
    />
  );
}
