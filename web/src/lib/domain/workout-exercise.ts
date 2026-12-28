// Port of ios/Gym 2.0/Core/Persistence/Extensions/WorkoutExercise+Helpers.swift. Unlike the Swift methods, which
// mutate the model, these functions are pure and return new arrays.

import { SET_METRICS, type Exercise, type SetMetric, type SetValues, type UnitSystem, type WorkoutExercise } from "@/types/models";
import { leftToRight, roundHalfAwayFromZero } from "./format";
import { formatIntensity, formatSetTime } from "./stats";
import { formatDistance, formatWeight, storedKilograms } from "./units";

export type SetArrays = Pick<WorkoutExercise, SetMetric>;

/** Number of entries in the set arrays, unilateral exercises have two entries (right and left) per set */
export function entryCount(sets: SetArrays): number {
  for (const metric of SET_METRICS) {
    const values = sets[metric];
    if (values) return values.length;
  }
  return 0;
}

/** Number of sets, a right and a left entry of a unilateral exercise are one set (getNumberOfSets) */
export function numberOfSets(workoutExercise: SetArrays & Pick<WorkoutExercise, "unilateral">): number {
  const count = entryCount(workoutExercise);
  return workoutExercise.unilateral ? Math.trunc(count / 2) : count;
}

export function totalReps(sets: SetArrays): number {
  return (sets.reps ?? []).reduce<number>((sum, reps) => sum + (reps ?? 0), 0);
}

/** Sum of reps x weight, 0 if the exercise does not track both */
export function volume(sets: SetArrays): number {
  const { reps, weights } = sets;
  if (!reps || !weights) return 0;
  let total = 0;
  for (let i = 0; i < Math.min(reps.length, weights.length); i++) total += (reps[i] ?? 0) * (weights[i] ?? 0);
  return total;
}

/**
 * 0 reps were entered: the set was tried but no rep succeeded, so its weight wasn't lifted and is no record. False if the
 * reps weren't entered or aren't tracked (isFailedAttempt).
 */
export function isFailedAttempt(sets: SetArrays, index: number): boolean {
  return sets.reps?.[index] === 0;
}

/** The metrics with a set array, in the order they are shown */
export function trackedMetrics(sets: SetArrays): SetMetric[] {
  return SET_METRICS.filter((metric) => sets[metric] !== null);
}

/** The default weight of a new entry: the bodyweight (kg, if the user entered it) for bodyweight exercises, null otherwise */
export function defaultWeight(usesBodyweight: boolean, bodyweight: number): number | null {
  return usesBodyweight && bodyweight !== 0 ? bodyweight : null;
}

/**
 * The set arrays of a new workout exercise: `count` empty sets (with two entries each if unilateral) for every metric the
 * exercise tracks (startSets).
 */
export function startSets(exercise: Exercise, unilateral: boolean, weight: number | null, count = 1): SetArrays {
  let sets: SetArrays = {
    reps: exercise.tracksReps ? [] : null,
    weights: exercise.tracksWeights ? [] : null,
    time: exercise.tracksTime ? [] : null,
    intensity: exercise.tracksIntensity ? [] : null,
    distance: exercise.tracksDistance ? [] : null,
  };
  for (let entry = 0; entry < count * (unilateral ? 2 : 1); entry++) sets = appendEntry(sets, weight);
  return sets;
}

/** Adds one entry without values to every tracked metric, the weight starts with `weight` (see `defaultWeight`) */
export function appendEntry(sets: SetArrays, weight: number | null): SetArrays {
  return {
    reps: sets.reps && [...sets.reps, null],
    weights: sets.weights && [...sets.weights, weight],
    time: sets.time && [...sets.time, null],
    intensity: sets.intensity && [...sets.intensity, null],
    distance: sets.distance && [...sets.distance, null],
  };
}

export function removeEntry(sets: SetArrays, index: number): SetArrays {
  const without = (values: SetValues | null) => values && values.filter((_, i) => i !== index);
  return {
    reps: without(sets.reps),
    weights: without(sets.weights),
    time: without(sets.time),
    intensity: without(sets.intensity),
    distance: without(sets.distance),
  };
}

/**
 * Doubles every entry (right and left, the left one empty) when switching to unilateral, keeps only the right side when
 * switching back. Only called together with the switch: a sync that sets unilateral from the server must not convert
 * them again, they were converted on the device that switched it.
 */
export function convertEntries(sets: SetArrays, toUnilateral: boolean): SetArrays {
  const convert = (values: SetValues | null) => {
    if (!values) return null;
    if (toUnilateral) return values.flatMap((value) => [value, null]);
    return values.filter((_, i) => i % 2 === 0);
  };
  return {
    reps: convert(sets.reps),
    weights: convert(sets.weights),
    time: convert(sets.time),
    intensity: convert(sets.intensity),
    distance: convert(sets.distance),
  };
}

/**
 * The sets of a past workout of the exercise taken over (copySets): as many sets, unilateral if they were, and the values
 * of the metrics tracked now. A metric that wasn't tracked then stays empty, the weight starts with `weight` (see
 * `defaultWeight`) as in a new set. At least one set is kept.
 */
export function copiedSets(
  sets: SetArrays,
  past: SetArrays & Pick<WorkoutExercise, "unilateral">,
  weight: number | null,
): SetArrays & Pick<WorkoutExercise, "unilateral"> {
  let count = Math.max(entryCount(past), 1);
  // A set of a unilateral exercise has two entries, an imported one can have an odd count
  if (past.unilateral && count % 2 === 1) count += 1;
  const copy = (current: SetValues | null, values: SetValues | null, empty: number | null = null) =>
    current && Array.from({ length: count }, (_, index) => values?.[index] ?? empty);
  return {
    reps: copy(sets.reps, past.reps),
    weights: copy(sets.weights, past.weights, weight),
    time: copy(sets.time, past.time),
    intensity: copy(sets.intensity, past.intensity),
    distance: copy(sets.distance, past.distance),
    unilateral: past.unilateral,
  };
}

/** Reps and time are stored as integers, all metrics are read as numbers. Null if not entered, not tracked or out of range. */
export function valueOf(sets: SetArrays, metric: SetMetric, index: number): number | null {
  return sets[metric]?.[index] ?? null;
}

/**
 * Sets the value of an entry, reps and time are rounded to integers, weights to two decimals. Null removes it. Does
 * nothing if the metric is not tracked (setValue).
 */
export function withValue(sets: SetArrays, metric: SetMetric, index: number, value: number | null): SetArrays {
  const values = sets[metric];
  if (!values) return sets;
  let stored = value;
  if (value !== null && (metric === "reps" || metric === "time")) stored = roundHalfAwayFromZero(value);
  if (value !== null && metric === "weights") stored = storedKilograms(value);
  return { ...sets, [metric]: values.map((old, i) => (i === index ? stored : old)) };
}

/**
 * An entry is empty if no value was entered, an entered 0 counts. The weight of a bodyweight exercise starts with the
 * bodyweight (in kilograms), so it counts as not entered as long as it wasn't changed.
 */
export function isEntryEmpty(sets: SetArrays, index: number, usesBodyweight: boolean, bodyweight: number): boolean {
  return trackedMetrics(sets).every((metric) => {
    const value = valueOf(sets, metric, index);
    return value === null || (metric === "weights" && usesBodyweight && value === bodyweight);
  });
}

/** A value was entered in a set, the unchanged bodyweight of a bodyweight exercise doesn't count (hasEnteredValues) */
export function hasEnteredValues(sets: SetArrays, usesBodyweight: boolean, bodyweight: number): boolean {
  return Array.from({ length: entryCount(sets) }, (_, index) => index).some(
    (index) => !isEntryEmpty(sets, index, usesBodyweight, bodyweight),
  );
}

/**
 * e.g. "R 10x, 50.0 kg" for the entry at the index, in the units the user picked. A value that wasn't entered is left
 * out, "0x, 50.0 kg" is a failed attempt. "–" if nothing was entered.
 */
export function entryDescription(
  workoutExercise: SetArrays & Pick<WorkoutExercise, "unilateral">,
  index: number,
  weightUnit: UnitSystem,
  distanceUnit: UnitSystem,
): string {
  const value = (metric: SetMetric) => valueOf(workoutExercise, metric, index);
  const [reps, weight, time, intensity, distance] = SET_METRICS.map(value);
  const parts: string[] = [];
  if (reps !== null) parts.push(`${reps}x`);
  if (weight !== null) parts.push(formatWeight(weight, weightUnit));
  if (time !== null) parts.push(formatSetTime(time));
  if (intensity !== null) parts.push(formatIntensity(intensity));
  if (distance !== null) parts.push(formatDistance(distance, distanceUnit));

  const description = parts.length === 0 ? "–" : parts.join(", ");
  if (workoutExercise.unilateral) {
    return leftToRight((index % 2 === 0 ? "R " : "L ") + description);
  }
  return leftToRight(description);
}
