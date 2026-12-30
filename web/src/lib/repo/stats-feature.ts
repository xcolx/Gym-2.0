import { requireDb, type GymDB } from "@/lib/db";
import { planLegacyWorkoutImport, type LegacyWorkoutImportPlan } from "@/lib/domain/legacy-workout-import";
import { personalRecordsAsOf, type PersonalRecords } from "@/lib/domain/personal-record";
import type { HistoryEntry } from "@/lib/domain/stats-screens";
import { planWorkoutImport, type WorkoutFile, type WorkoutImportPlan } from "@/lib/domain/workout-file";
import type { LocalId } from "@/types/models";
import { useDbQuery } from "./hooks";
import { workoutWithExercises } from "./queries";

/** The exercise in the finished workouts, the newest workout first */
export async function exerciseHistory(db: GymDB, exerciseId: LocalId): Promise<HistoryEntry[]> {
  const workoutExercises = await db.workoutExercises.where("exerciseId").equals(exerciseId).toArray();
  if (workoutExercises.length === 0) return [];
  const workouts = await db.workouts.bulkGet([...new Set(workoutExercises.map((we) => we.workoutId))]);
  const finished = new Map(
    workouts.flatMap((workout) => (workout && !workout.inProgress ? [[workout.id, workout] as const] : [])),
  );
  return workoutExercises
    .flatMap((we) => {
      const workout = finished.get(we.workoutId);
      return workout ? [{ ...we, workout: { id: workout.id, name: workout.name, date: workout.date } }] : [];
    })
    .sort((a, b) => b.workout.date.getTime() - a.workout.date.getTime() || a.index - b.index);
}

/** The exercise in the finished workouts, the newest first (ExercisesStatsDetailView) */
export function useExerciseHistory(exerciseId: LocalId | null | undefined): HistoryEntry[] | undefined {
  return useDbQuery(async (db) => (exerciseId ? exerciseHistory(db, exerciseId) : []), [exerciseId]);
}

/**
 * The records of every exercise of the workout as they were right after it (`personalRecordsAsOf`), by the local id of
 * the exercise. Empty if the workout doesn't exist (anymore).
 */
export async function workoutRecords(db: GymDB, workoutId: LocalId): Promise<Map<LocalId, PersonalRecords>> {
  const workout = await workoutWithExercises(db, workoutId);
  const exercises = new Map((workout?.workoutExercises ?? []).flatMap(({ exercise }) => (exercise ? [[exercise.id, exercise] as const] : [])));
  const records = new Map<LocalId, PersonalRecords>();
  if (!workout) return records;
  for (const [id, exercise] of exercises) {
    records.set(id, personalRecordsAsOf(workout, exercise, await exerciseHistory(db, id)));
  }
  return records;
}

/** The records back then of the exercises of a past workout (PastWorkoutDetailView) */
export function useWorkoutRecords(workoutId: LocalId): Map<LocalId, PersonalRecords> | undefined {
  return useDbQuery((db) => workoutRecords(db, workoutId), [workoutId]);
}

/**
 * What importing the file would insert (`WorkoutFile.makeWorkouts(context:)`), checked against the exercises and
 * the workouts of the current user. Insert the result with `importWorkouts(plan.workouts)`.
 */
export async function planImportOfWorkoutFile(file: WorkoutFile, locale?: string): Promise<WorkoutImportPlan> {
  const db = requireDb();
  const [exercises, workouts] = await Promise.all([db.exercises.toArray(), db.workouts.toArray()]);
  return planWorkoutImport(file, exercises, workouts, locale);
}

/**
 * What importing the CSV of an earlier version would insert, with its exercises matched by name
 * (`LegacyWorkoutImport.plan`). Insert the result with `importWorkouts(plan.workouts)`.
 */
export async function planLegacyImportOfWorkoutFile(
  file: WorkoutFile,
  locale?: string,
): Promise<LegacyWorkoutImportPlan> {
  const db = requireDb();
  const [exercises, workouts] = await Promise.all([db.exercises.toArray(), db.workouts.toArray()]);
  return planLegacyWorkoutImport(file, exercises, workouts, locale);
}
