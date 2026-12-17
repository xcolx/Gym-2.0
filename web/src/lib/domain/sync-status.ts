// The status of the sync as the settings show it (`syncStatusText` in SettingsView.swift, which only knows "Up to
// date", "Syncing…" and "Failed"). The web app also tells when it is offline, when it waits for the server to confirm
// the session (the app was opened offline, the sync only starts then) and how many changes aren't uploaded yet.

import type { SyncRunState } from "@/lib/sync/state";
import { t } from "@/lib/i18n";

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
  if (state === "syncing") return { text: t`Syncing…`, isError: false };
  // A sync that failed offline isn't an error the user can do anything about
  if (!online) return { text: t`Offline`, isError: false };
  if (state === "failed") return { text: t`Failed`, isError: true };
  if (!sessionConfirmed) return { text: t`Connecting…`, isError: false };
  if (unpushedChanges) return { text: t`${unpushedChanges} not uploaded`, isError: false };
  return { text: t`Up to date`, isError: false };
}

/** "1 change", "3 changes" */
export function changeCountText(count: number): string {
  return t`${count} changes`;
}

/** The footer below the status while changes aren't on the server yet */
export function unpushedChangesFooter(count: number, canUploadInBackground: boolean): string {
  if (count === 1) {
    return canUploadInBackground
      ? t`This change is only on this device. It's uploaded as soon as there's a connection, also when the app is closed.`
      : t`This change is only on this device. It's uploaded the next time the app is open with a connection.`;
  }
  return canUploadInBackground
    ? t`These changes are only on this device. They're uploaded as soon as there's a connection, also when the app is closed.`
    : t`These changes are only on this device. They're uploaded the next time the app is open with a connection.`;
}
