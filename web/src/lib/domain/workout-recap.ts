// Port of ios/Gym 2.0/Core/Domain/WorkoutRecap.swift: what the recap of a past workout shows, seen from one of its
// exercises: a long press on a row of the history of an exercise while doing it in a workout. It answers why that time
// went like it did: the notes of the workout, where the exercise was in it and which exercises before it trained the
// same muscles. Drawn by components/workout/PastWorkoutRecap.tsx.

import type { LocalId, ReferenceData, UnitSystem, WorkoutWithExercises } from "@/types/models";
import { t } from "@/lib/i18n";
import { appLocale } from "./format";
import { formatDuration } from "./stats";
import { entryDescriptions } from "./stats-screens";
import { trimmedNotes } from "./workout";

export interface RecapExercise {
  /** The position in the workout, from 1 */
  number: number;
  name: string;
  verified: boolean;
  /** Its sets, e.g. "10x, 60.0 kg" */
  sets: string[];
  /** The exercise the recap was opened from */
  isFocused: boolean;
  /** The primary muscles it shares with the focused exercise, only for the exercises before it */
  sharedMuscles: string[];
}

export interface WorkoutRecapContent {
  name: string;
  /** e.g. "Mon, 12 Oct 2026" */
  date: string;
  /** e.g. "1 h 15 min" */
  duration: string;
  /** Trimmed, null if the workout has none */
  notes: string | null;
  /** All exercises in the order of the workout */
  exercises: RecapExercise[];
  /** e.g. "Exercise 6 of 9" */
  position: string;
  /** How many exercises before it trained the same muscles, null for the first exercise or one without muscles */
  earlierExercises: string | null;
}

/** The recap of `workout` seen from its workout exercise `focusedId` */
export function workoutRecapContent(
  workout: WorkoutWithExercises,
  focusedId: LocalId,
  reference: Pick<ReferenceData, "muscles">,
  units: { weightUnit: UnitSystem; distanceUnit: UnitSystem },
  locale: string = appLocale(),
): WorkoutRecapContent {
  const sorted = [...workout.workoutExercises].sort((a, b) => a.index - b.index);
  const focusedIndex = Math.max(0, sorted.findIndex((workoutExercise) => workoutExercise.id === focusedId));
  const shared = sharedPrimaryMuscleIds(
    sorted.map((workoutExercise) => workoutExercise.exercise?.primaryMuscleIds ?? []),
    focusedIndex,
  );
  const focusedMuscles = sorted[focusedIndex]?.exercise?.primaryMuscleIds ?? [];

  return {
    name: workout.name,
    date: workout.date.toLocaleDateString(locale, { weekday: "short", day: "numeric", month: "short", year: "numeric" }),
    duration: formatDuration(workout.duration),
    notes: trimmedNotes(workout.notes),
    exercises: sorted.map((workoutExercise, index) => ({
      number: index + 1,
      name: workoutExercise.exercise?.name ?? "",
      verified: workoutExercise.exercise?.verified ?? false,
      sets: entryDescriptions(workoutExercise, units),
      isFocused: index === focusedIndex,
      sharedMuscles: (shared[index] ?? []).flatMap((id) => {
        const muscle = reference.muscles.get(id);
        return muscle ? [muscle.name] : [];
      }),
    })),
    position: t`Exercise ${focusedIndex + 1} of ${sorted.length}`,
    earlierExercises:
      focusedMuscles.length === 0
        ? null
        : earlierExercisesText(shared.filter((ids) => ids.length > 0).length, focusedIndex),
  };
}

/**
 * For each exercise before the focused one, the ids of its primary muscles that are primary muscles of the focused one
 * too, in the order of the focused exercise. Secondary muscles don't count, almost every exercise has some.
 */
export function sharedPrimaryMuscleIds(primaryMuscleIds: readonly (readonly number[])[], focusedIndex: number): number[][] {
  const focused = primaryMuscleIds[focusedIndex];
  if (focused === undefined) return [];
  return primaryMuscleIds.slice(0, focusedIndex).map((ids) => focused.filter((id) => ids.includes(id)));
}

/**
 * e.g. "3 of the 5 exercises before trained the same muscles", null for the first exercise. A sentence per case, so
 * that a translation can say each in its own words (e.g. a verb that agrees with the count).
 */
export function earlierExercisesText(sameMuscles: number, earlier: number): string | null {
  if (earlier === 0) return null;
  if (sameMuscles === 0) {
    return earlier === 1 ? t`The exercise before trained other muscles` : t`None of the ${earlier} exercises before trained the same muscles`;
  }
  if (sameMuscles === earlier) {
    return earlier === 1 ? t`The exercise before trained the same muscles` : t`All ${earlier} exercises before trained the same muscles`;
  }
  return t`${sameMuscles} of the ${earlier} exercises before trained the same muscles`;
}
