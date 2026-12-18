// The upload of the service worker (Background Sync, see lib/pwa/background-sync.ts): pushes the local changes of a
// user's database once the browser has a connection, also when no page of the app is open, e.g. after a workout that
// was finished offline and the app closed. It only pushes (`SyncService.pushPendingChanges`), the pages pull.
//
// It runs in the service worker (bundled by scripts/generate-sw.mjs), so nothing it uses may need window, document
// or localStorage, and it doesn't use the stores of the page (the open database, the session): it opens the database
// itself and checks the account with GET /users/me, since the cookie belongs to whoever logged in last.

import Dexie from "dexie";

import { isApiError } from "@/lib/api";
import { GymDB, getMeta, setMeta, userDbName } from "@/lib/db";
import { hasUnpushedChanges } from "@/lib/repo/queries";
import { t } from "@/lib/i18n";

import { defaultSyncApi, type SyncApi } from "./api";
import { createSyncLock, syncLockName, type SyncLock } from "./lock";
import { logSync } from "./log";
import { SyncService } from "./sync-service";

export type BackgroundPushResult =
  /** The changes were pushed, rejected ones are kept for the "Not saved" alert of the page */
  | "pushed"
  | "nothingToPush"
  /** The database doesn't exist (anymore), e.g. after a logout */
  | "noDatabase"
  /** The cookie belongs to another account: its changes wait for the next login of the database's user */
  | "otherAccount"
  /** 401: the changes wait for the next login */
  | "sessionEnded"
  /** 410: the changes wait for the update of the app */
  | "updateRequired";

/** The push failed (offline, server error): the browser runs the sync again later */
export class BackgroundPushFailedError extends Error {
  constructor(message: string | null) {
    super(message ?? t`The background upload failed.`);
    this.name = "BackgroundPushFailedError";
  }
}

interface BackgroundPushOptions {
  api?: SyncApi;
  /** Default: the lock the tabs use for the sync of the database */
  lock?: SyncLock;
}

/**
 * Pushes the unpushed changes of the user's database. Resolves with what happened, rejects with
 * BackgroundPushFailedError (or the error of the request) when it should be tried again.
 */
export async function backgroundPush(userId: number, options: BackgroundPushOptions = {}): Promise<BackgroundPushResult> {
  const name = userDbName(userId);
  // Opening a database that doesn't exist would create an empty one
  if (!(await Dexie.exists(name))) return "noDatabase";
  const db = new GymDB(name);
  try {
    await db.open();
    if (!(await hasUnpushedChanges(db))) return "nothingToPush";

    const api = options.api ?? defaultSyncApi;
    const account = await checkAccount(db, userId, api);
    if (account !== "ok") return account;

    // Only the push: a pull that fails would make the browser try everything again, the pages pull anyway
    const service = new SyncService({ db, api, lock: options.lock ?? createSyncLock(syncLockName(name)), pushOnly: true });
    try {
      await service.pushPendingChanges();
      const status = service.store.get();
      await keepRejectedChanges(db, status.rejectedChanges);
      if (service.halted === "unauthorized") return "sessionEnded";
      if (service.halted === "updateRequired") return "updateRequired";
      if (status.state === "failed") throw new BackgroundPushFailedError(status.failureMessage);
      logSync.info("Background upload finished");
      return "pushed";
    } finally {
      service.stop();
    }
  } finally {
    db.close();
  }
}

/** Like the session before it syncs (`canSync`, `openAccountDb`): the cookie must belong to the database's account */
async function checkAccount(db: GymDB, userId: number, api: SyncApi): Promise<"ok" | "otherAccount" | "sessionEnded" | "updateRequired"> {
  try {
    const me = await api.users.me();
    const createdAt = await getMeta(db, "accountCreatedAt");
    if (me.id !== userId) return "otherAccount";
    // A former account with the same id (the backend database was reset)
    if (createdAt !== undefined && me.createdAt !== null && me.createdAt !== createdAt) return "otherAccount";
    return "ok";
  } catch (error) {
    if (isApiError(error) && error.kind === "unauthorized") return "sessionEnded";
    if (isApiError(error) && error.kind === "updateRequired") return "updateRequired";
    throw error;
  }
}

async function keepRejectedChanges(db: GymDB, messages: readonly string[]): Promise<void> {
  if (messages.length === 0) return;
  await db.transaction("rw", db.meta, async () => {
    const kept = (await getMeta(db, "backgroundRejectedChanges")) ?? [];
    await setMeta(db, "backgroundRejectedChanges", [...kept, ...messages.filter((message) => !kept.includes(message))]);
  });
}

/** The changes the server rejected during background uploads, removed from the database. For the "Not saved" alert. */
export async function takeBackgroundRejectedChanges(db: GymDB): Promise<string[]> {
  return db.transaction("rw", db.meta, async () => {
    const messages = (await getMeta(db, "backgroundRejectedChanges")) ?? [];
    if (messages.length > 0) await db.meta.delete("backgroundRejectedChanges");
    return messages;
  });
}
