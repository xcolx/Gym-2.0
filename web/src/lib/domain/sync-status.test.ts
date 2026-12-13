import { describe, expect, it } from "vitest";

import { changeCountText, syncStatusLabel, unpushedChangesFooter, type SyncStatusInput } from "./sync-status";

const base: SyncStatusInput = { state: "idle", online: true, sessionConfirmed: true, unpushedChanges: 0 };

describe("syncStatusLabel", () => {
  it("is up to date without changes to upload", () => {
    expect(syncStatusLabel(base)).toEqual({ text: "Up to date", isError: false });
    expect(syncStatusLabel({ ...base, unpushedChanges: undefined }).text).toBe("Up to date");
  });

  it("counts the changes that aren't uploaded yet", () => {
    expect(syncStatusLabel({ ...base, unpushedChanges: 3 })).toEqual({ text: "3 not uploaded", isError: false });
  });

  it("says offline instead of failed or up to date", () => {
    expect(syncStatusLabel({ ...base, online: false }).text).toBe("Offline");
    expect(syncStatusLabel({ ...base, online: false, state: "failed", unpushedChanges: 2 })).toEqual({
      text: "Offline",
      isError: false,
    });
  });

  it("waits for the server while the session isn't confirmed", () => {
    expect(syncStatusLabel({ ...base, sessionConfirmed: false, unpushedChanges: 2 }).text).toBe("Connecting…");
  });

  it("shows a running sync and a failure online", () => {
    expect(syncStatusLabel({ ...base, state: "syncing", online: false }).text).toBe("Syncing…");
    expect(syncStatusLabel({ ...base, state: "failed" })).toEqual({ text: "Failed", isError: true });
  });
});

describe("texts", () => {
  it("counts the changes", () => {
    expect(changeCountText(1)).toBe("1 change");
    expect(changeCountText(4)).toBe("4 changes");
  });

  it("explains when the changes are uploaded", () => {
    expect(unpushedChangesFooter(1, true)).toBe(
      "This change is only on this device. It's uploaded as soon as there's a connection, also when the app is closed.",
    );
    expect(unpushedChangesFooter(2, false)).toBe(
      "These changes are only on this device. They're uploaded the next time the app is open with a connection.",
    );
  });
});
