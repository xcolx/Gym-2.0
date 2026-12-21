import { errorMessage, isApiError } from "@/lib/api";
import { removeSyncTime, type SyncTimeType } from "@/lib/db";
import { clearPlateSetSelection } from "@/lib/repo/plate-sets";
import type { Exercise, LocalId, PlateSet, Workout, WorkoutScheme } from "@/types/models";
import { t } from "@/lib/i18n";
import type { SyncContext } from "./context";
import { logSync } from "./log";
import type { SyncProblem } from "./state";

/** The rows whose changes can be rejected, with what `didReject` needs */
export type RejectedRow =
  | { type: "exercise"; row: Exercise }
  | { type: "workoutScheme"; row: WorkoutScheme }
  | { type: "workout"; row: Workout }
  | { type: "plateSet"; row: PlateSet };

/** `syncTime` is null for the types that load everything with every pull */
const REJECTION_INFO: Record<RejectedRow["type"], { kind: string; notFound: string; syncTime: SyncTimeType | null }> = {
  exercise: { kind: "exercise", notFound: "ExerciseNotFoundError", syncTime: "exercises" },
  workoutScheme: { kind: "workout scheme", notFound: "WorkoutSchemeNotFoundError", syncTime: "workoutSchemes" },
  workout: { kind: "workout", notFound: "WorkoutNotFoundError", syncTime: "workouts" },
  plateSet: { kind: "plate set", notFound: "PlateSetNotFoundError", syncTime: null },
};

/** The messages about a rejected change, a sentence per type so each can be translated as a whole (SyncRejections.Kind) */
const REJECTION_TEXTS: Record<
  RejectedRow["type"],
  {
    notSaved: (name: string, message: string) => string;
    notSavedTitle: (name: string) => string;
    discarded: (name: string) => string;
    undone: (name: string, message: string) => string;
  }
> = {
  exercise: {
    notSaved: (name, message) => t`The exercise “${name}” could not be saved: ${message}`,
    notSavedTitle: (name) => t`The exercise “${name}” is not saved`,
    discarded: (name) => t`The exercise “${name}” doesn't exist anymore, your changes to it were discarded.`,
    undone: (name, message) => t`Your changes to the exercise “${name}” were undone, because they could not be saved: ${message}`,
  },
  workoutScheme: {
    notSaved: (name, message) => t`The workout scheme “${name}” could not be saved: ${message}`,
    notSavedTitle: (name) => t`The workout scheme “${name}” is not saved`,
    discarded: (name) => t`The workout scheme “${name}” doesn't exist anymore, your changes to it were discarded.`,
    undone: (name, message) => t`Your changes to the workout scheme “${name}” were undone, because they could not be saved: ${message}`,
  },
  workout: {
    notSaved: (name, message) => t`The workout “${name}” could not be saved: ${message}`,
    notSavedTitle: (name) => t`The workout “${name}” is not saved`,
    discarded: (name) => t`The workout “${name}” doesn't exist anymore, your changes to it were discarded.`,
    undone: (name, message) => t`Your changes to the workout “${name}” were undone, because they could not be saved: ${message}`,
  },
  plateSet: {
    notSaved: (name, message) => t`The plate set “${name}” could not be saved: ${message}`,
    notSavedTitle: (name) => t`The plate set “${name}” is not saved`,
    discarded: (name) => t`The plate set “${name}” doesn't exist anymore, your changes to it were discarded.`,
    undone: (name, message) => t`Your changes to the plate set “${name}” were undone, because they could not be saved: ${message}`,
  },
};

/**
 * The server rejected a change. A create stays local, an update is replaced by the server's version with the next
 * (full) pull, and an object that doesn't exist on the server anymore is removed. `notFound` is the backend's error
 * for the object itself, a 404 can also be about an object it references.
 */
export async function didReject(ctx: SyncContext, target: RejectedRow, error: unknown): Promise<void> {
  const { kind, notFound, syncTime } = REJECTION_INFO[target.type];
  const { row } = target;
  const texts = REJECTION_TEXTS[target.type];
  const message = errorMessage(error);
  logSync.error(`The server rejected the ${kind} ${row.name}: ${message}`);

  if (row.serverId === null) {
    const key = row.clientUUID.toLowerCase();
    const existing = ctx.status().rejectedCreates[key];
    // A rejected create is sent again with every sync, it's only reported once
    if (!existing) ctx.report(texts.notSaved(row.name, message));
    const problem: SyncProblem = {
      id: key,
      title: texts.notSavedTitle(row.name),
      message: `${message}\n\n${t`It only exists on this device and is sent again with every sync. Change or delete it to fix this.`}`,
      date: existing?.date ?? new Date(),
    };
    ctx.setStatus((status) => ({ ...status, rejectedCreates: { ...status.rejectedCreates, [key]: problem } }));
  } else if (isApiError(error) && error.kind === "server" && error.status === 404 && error.code === notFound) {
    ctx.report(texts.discarded(row.name));
    await ctx.transaction(() => deleteLocally(ctx, target.type, row.id));
  } else {
    ctx.report(texts.undone(row.name, message));
    await ctx.transaction(async () => {
      await markSynced(ctx, target.type, row.id);
      if (syncTime) await removeSyncTime(ctx.db, syncTime);
    });
  }
}

async function markSynced(ctx: SyncContext, type: RejectedRow["type"], id: LocalId): Promise<void> {
  const { db } = ctx;
  switch (type) {
    case "exercise": {
      const current = await db.exercises.get(id);
      if (current) await db.exercises.put({ ...current, syncState: "synced" });
      return;
    }
    case "workoutScheme": {
      const current = await db.workoutSchemes.get(id);
      if (current) await db.workoutSchemes.put({ ...current, syncState: "synced" });
      return;
    }
    case "plateSet": {
      const current = await db.plateSets.get(id);
      if (current) await db.plateSets.put({ ...current, syncState: "synced" });
      return;
    }
    case "workout": {
      const current = await db.workouts.get(id);
      if (!current) return;
      await db.workouts.put({ ...current, syncState: "synced" });
      // Restored by the full pull together with the workout
      const rows = await db.workoutExercises.where("workoutId").equals(id).toArray();
      await db.workoutExercises.bulkPut(rows.map((row) => ({ ...row, syncState: "synced" as const })));
      return;
    }
  }
}

/** Removes a row the server doesn't have anymore, with what SwiftData deletes or nullifies with it (inside a transaction) */
export async function deleteLocally(ctx: SyncContext, type: RejectedRow["type"], id: LocalId): Promise<void> {
  const { db } = ctx;
  switch (type) {
    case "exercise": {
      // Nullified in the workouts, removed from the schemes (like `deleteExercise` of lib/repo)
      const rows = await db.workoutExercises.where("exerciseId").equals(id).toArray();
      await db.workoutExercises.bulkPut(rows.map((row) => ({ ...row, exerciseId: null })));
      // Unpushed rows of it are removed by the next push, which lets their workouts be pushed: push once more
      if (rows.some((row) => row.serverId === null || row.syncState !== "synced")) ctx.syncAgain();
      await db.workoutSchemeExercises.where("exerciseId").equals(id).delete();
      await db.exercises.delete(id);
      return;
    }
    case "workoutScheme":
      await db.workoutSchemeExercises.where("schemeId").equals(id).delete();
      await db.workoutSchemes.delete(id);
      return;
    case "workout":
      await db.workoutExercises.where("workoutId").equals(id).delete();
      await db.workouts.delete(id);
      return;
    case "plateSet":
      // The users that selected it get the default set again (SwiftData nullifies User.plateSet)
      await clearPlateSetSelection(ctx.db, id);
      await db.plateSets.delete(id);
      return;
  }
}
