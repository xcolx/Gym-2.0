// The plate sets of the plate calculator: the user's own can be created, changed and deleted offline, the selected one
// is a setting of the current user (PlateSetsView.swift, UserSettings.setPlateSet).

import { sortedPlates } from "@/lib/api/mapping";
import { addPendingDeletion, type GymDB } from "@/lib/db";
import { newUUID } from "@/lib/uuid";
import type { PlateSetValues } from "@/lib/domain/plate-calculator";
import type { LocalId, PlateSet } from "@/types/models";
import { changedState, getOrThrow, write } from "./write";

/** Clears the selection of the users that selected the set (inside a transaction over users), like SwiftData nullifies */
export async function clearPlateSetSelection(db: GymDB, id: LocalId): Promise<void> {
  const users = await db.users.filter((user) => user.plateSetId === id).toArray();
  if (users.length > 0) await db.users.bulkPut(users.map((user) => ({ ...user, plateSetId: null })));
}

/** Creates an own set and selects it: a new set is the one the user wants to train with. Returns the new set. */
export async function createPlateSet(values: PlateSetValues): Promise<PlateSet> {
  const plateSet: PlateSet = {
    id: newUUID(),
    serverId: null,
    syncState: "created",
    clientUUID: newUUID(),
    name: values.name.trim(),
    deadweight: values.deadweight,
    plates: sortedPlates(values.plates),
    isPublic: false,
    createdAt: new Date(),
  };
  await write(
    (db) => [db.plateSets, db.users],
    async (db) => {
      await db.plateSets.add(plateSet);
      await selectIn(db, plateSet.id);
    },
  );
  return plateSet;
}

export async function updatePlateSet(id: LocalId, values: PlateSetValues): Promise<void> {
  await write(
    (db) => [db.plateSets],
    async (db) => {
      const plateSet = await getOrThrow(db.plateSets, id, "plate set");
      if (plateSet.isPublic) return;
      await db.plateSets.put({
        ...plateSet,
        name: values.name.trim(),
        deadweight: values.deadweight,
        plates: sortedPlates(values.plates),
        syncState: changedState(plateSet.syncState),
      });
    },
  );
}

/** Also on the server with the next sync. If it was selected, the default set is used again. */
export async function deletePlateSet(id: LocalId): Promise<void> {
  await write(
    (db) => [db.plateSets, db.users, db.pendingDeletions],
    async (db) => {
      const plateSet = await getOrThrow(db.plateSets, id, "plate set");
      if (plateSet.isPublic) return;
      await addPendingDeletion(db, "plateSet", plateSet.serverId);
      await clearPlateSetSelection(db, id);
      await db.plateSets.delete(id);
    },
  );
}

/**
 * Selects the set of the plate calculator, also one that isn't on the server yet. Always pushed: two sets that aren't
 * on the server look the same in the profile update.
 */
export async function selectPlateSet(id: LocalId): Promise<void> {
  await write(
    (db) => [db.plateSets, db.users],
    (db) => selectIn(db, id),
  );
}

async function selectIn(db: GymDB, id: LocalId): Promise<void> {
  const user = await db.users.filter((entry) => entry.isCurrentUser).first();
  // The settings can't be changed before the first sync loaded the current user
  if (!user || user.plateSetId === id) return;
  await db.users.put({ ...user, plateSetId: id, syncState: "updated" });
}
