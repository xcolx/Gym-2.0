// The status of the sync as the settings show it (`syncStatusText` in SettingsView.swift, which only knows "Up to
// date", "Syncing…" and "Failed"). The web app also tells when it is offline, when it waits for the server to confirm
// the session (the app was opened offline, the sync only starts then) and how many changes aren't uploaded yet.

import type { SyncRunState } from "@/lib/sync/state";

export interface SyncStatusInput {
  state: SyncRunState;
  /** `navigator.onLine` */
  online: boolean;
  /** The session was confirmed by the server (`signedIn`): only then the sync runs */
  sessionConfirmed: boolean;
  /** `countUnpushedChanges()`, undefined while it loads */
  unpushedChanges: number | undefined;
}

export interface SyncStatusLabel {
  text: string;
  /** Shown in red */
  isError: boolean;
}

export function syncStatusLabel({ state, online, sessionConfirmed, unpushedChanges }: SyncStatusInput): SyncStatusLabel {
  if (state === "syncing") return { text: "Syncing…", isError: false };
  // A sync that failed offline isn't an error the user can do anything about
  if (!online) return { text: "Offline", isError: false };
  if (state === "failed") return { text: "Failed", isError: true };
  if (!sessionConfirmed) return { text: "Connecting…", isError: false };
  if (unpushedChanges) return { text: `${unpushedChanges} not uploaded`, isError: false };
  return { text: "Up to date", isError: false };
}

/** "1 change", "3 changes" */
export function changeCountText(count: number): string {
  return count === 1 ? "1 change" : `${count} changes`;
}

/** The footer below the status while changes aren't on the server yet */
export function unpushedChangesFooter(count: number, canUploadInBackground: boolean): string {
  const [subject, pronoun] = count === 1 ? ["This change is", "It's"] : ["These changes are", "They're"];
  return canUploadInBackground
    ? `${subject} only on this device. ${pronoun} uploaded as soon as there's a connection, also when the app is closed.`
    : `${subject} only on this device. ${pronoun} uploaded the next time the app is open with a connection.`;
}
