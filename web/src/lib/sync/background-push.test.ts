import "fake-indexeddb/auto";

import Dexie from "dexie";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@/lib/api";
import { getMeta, setMeta, userDbName } from "@/lib/db";
import { createExercise, createScheme } from "@/lib/repo";
import { hasUnpushedChanges } from "@/lib/repo/queries";
import { BackgroundPushFailedError, backgroundPush, takeBackgroundRejectedChanges } from "./background-push";
import { inTabLock } from "./lock";
import { offline, rejected } from "./testing/fake-server";
import { db, input, server, service, setupSyncTest, USER_ID } from "./testing/harness";

setupSyncTest();

const push = (userId = USER_ID) => backgroundPush(userId, { api: server.api, lock: inTabLock() });

describe("backgroundPush", () => {
  beforeEach(() => service.sync());

  it("pushes the changes made offline without pulling", async () => {
    vi.mocked(server.api.exercises.all).mockClear();
    vi.mocked(server.api.exercises.changes).mockClear();
    const scheme = await createScheme("Legs", []);

    expect(await push()).toBe("pushed");
    expect(server.api.schemes.create).toHaveBeenCalledTimes(1);
    expect(await db.workoutSchemes.get(scheme.id)).toMatchObject({ syncState: "synced", serverId: expect.any(Number) });
    expect(await hasUnpushedChanges(db)).toBe(false);
    expect(server.api.exercises.all).not.toHaveBeenCalled();
    expect(server.api.exercises.changes).not.toHaveBeenCalled();
  });

  it("doesn't pull, also when a sync time is missing", async () => {
    await db.meta.delete("syncTime.exercises");
    vi.mocked(server.api.exercises.all).mockClear();
    vi.mocked(server.api.exercises.muscles).mockClear();
    await createScheme("Legs", []);
    expect(await push()).toBe("pushed");
    expect(server.api.exercises.all).not.toHaveBeenCalled();
    expect(server.api.exercises.muscles).not.toHaveBeenCalled();
  });

  it("does nothing without changes", async () => {
    expect(await push()).toBe("nothingToPush");
    expect(server.api.users.me).toHaveBeenCalledTimes(1); // only by the first sync
  });

  it("doesn't create the database of a user who logged out", async () => {
    expect(await push(7)).toBe("noDatabase");
    expect(await Dexie.exists(userDbName(7))).toBe(false);
  });

  it("only pushes into the account of the database", async () => {
    await createScheme("Legs", []);
    server.me = { ...server.me, id: USER_ID + 1 };
    expect(await push()).toBe("otherAccount");

    server.me = { ...server.me, id: USER_ID, createdAt: "2026-11-01T10:00:00+00:00" };
    await setMeta(db, "accountCreatedAt", "2026-10-01T10:00:00+00:00");
    expect(await push()).toBe("otherAccount");

    expect(server.api.schemes.create).not.toHaveBeenCalled();
    expect(await hasUnpushedChanges(db)).toBe(true);
  });

  it("keeps the changes when the session ended or the app needs an update", async () => {
    await createScheme("Legs", []);
    vi.mocked(server.api.users.me).mockRejectedValueOnce(new ApiError("unauthorized"));
    expect(await push()).toBe("sessionEnded");
    vi.mocked(server.api.users.me).mockRejectedValueOnce(new ApiError("updateRequired"));
    expect(await push()).toBe("updateRequired");
    vi.mocked(server.api.schemes.create).mockRejectedValueOnce(new ApiError("unauthorized"));
    expect(await push()).toBe("sessionEnded");
    expect(await hasUnpushedChanges(db)).toBe(true);
  });

  it("fails offline, so the browser tries again later", async () => {
    await createScheme("Legs", []);
    vi.mocked(server.api.users.me).mockRejectedValueOnce(offline());
    await expect(push()).rejects.toMatchObject({ kind: "transport" });

    vi.mocked(server.api.schemes.create).mockRejectedValueOnce(offline());
    await expect(push()).rejects.toBeInstanceOf(BackgroundPushFailedError);
    expect(await hasUnpushedChanges(db)).toBe(true);

    expect(await push()).toBe("pushed");
    expect(await hasUnpushedChanges(db)).toBe(false);
  });

  it("keeps the rejected changes for the page, once each", async () => {
    vi.mocked(server.api.exercises.create).mockRejectedValue(rejected(422, "Name too long"));
    await createExercise(input);
    expect(await push()).toBe("pushed");
    expect(await push()).toBe("pushed");

    const message = "The exercise “Cable Fly” could not be saved: Name too long";
    expect(await getMeta(db, "backgroundRejectedChanges")).toEqual([message]);
    expect(await takeBackgroundRejectedChanges(db)).toEqual([message]);
    expect(await takeBackgroundRejectedChanges(db)).toEqual([]);
    expect(await getMeta(db, "backgroundRejectedChanges")).toBeUndefined();
  });
});
