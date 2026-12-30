// Port of ios/Gym 2.0/Core/Domain/PersonalRecords.swift

import { SET_METRICS, type Exercise, type SetMetric, type UnitSystem, type Workout, type WorkoutExercise } from "@/types/models";
import { leftToRight } from "./format";
import { formatIntensity, formatSetTime } from "./stats";
import { formatDistance, formatNumber, formatWeight } from "./units";
import { entryCount } from "./workout-exercise";

/** The metrics an exercise tracks, they decide how its sets are compared */
export type TrackedMetrics = Pick<Exercise, "tracksReps" | "tracksWeights" | "tracksTime" | "tracksIntensity" | "tracksDistance">;

/**
 * The values of one set, null if not entered. Of a unilateral set the average of the right and the left side (of the
 * sides that have a value), so reps can have decimals.
 */
export type SetRecordValues = Record<SetMetric, number | null>;

/** One set of a workout exercise that holds a record */
export interface RecordSet {
  workoutExerciseId: string;
  /** The first entry of the set, of a unilateral set the right side */
  index: number;
  /** 1, or 2 for a unilateral set (right and left) */
  entries: number;
  values: SetRecordValues;
}

export interface PersonalRecords {
  /** The best set, see `recordOrder` */
  best: RecordSet | null;
  /** The set with the highest estimated one-rep max, only of exercises that track reps and weight */
  oneRepMax: (RecordSet & { oneRepMax: number }) | null;
}

interface RecordKey {
  metric: SetMetric;
  higherIsBetter: boolean;
}

/**
 * The order in which the values of two sets are compared, the first that differs decides:
 * - The time is the effort (longer is better) if the exercise tracks neither reps nor distance, e.g. a plank. Then it
 *   comes first, the weight only breaks ties.
 * - Otherwise weight, reps and distance, more is better, then the time as what the set cost (shorter is better), e.g.
 *   5 km in 24 min beat 5 km in 25 min.
 * - The intensity only breaks the last ties.
 */
export function recordOrder(tracks: TrackedMetrics): RecordKey[] {
  const timeIsEffort = tracks.tracksTime && !tracks.tracksReps && !tracks.tracksDistance;
  const keys: RecordKey[] = [];
  if (timeIsEffort) keys.push({ metric: "time", higherIsBetter: true });
  if (tracks.tracksWeights) keys.push({ metric: "weights", higherIsBetter: true });
  if (tracks.tracksReps) keys.push({ metric: "reps", higherIsBetter: true });
  if (tracks.tracksDistance) keys.push({ metric: "distance", higherIsBetter: true });
  if (tracks.tracksTime && !timeIsEffort) keys.push({ metric: "time", higherIsBetter: false });
  if (tracks.tracksIntensity) keys.push({ metric: "intensity", higherIsBetter: true });
  return keys;
}

/** A positive value, null if not entered or 0 (no value counts more than a 0 or less than nothing) */
function positive(value: number | null): number | null {
  return value !== null && value > 0 ? value : null;
}

/** Positive if `a` is the better set, negative if `b` is, 0 if they are equal. A missing value is worse than any. */
export function compareSets(tracks: TrackedMetrics, a: SetRecordValues, b: SetRecordValues): number {
  for (const { metric, higherIsBetter } of recordOrder(tracks)) {
    const valueA = positive(a[metric]);
    const valueB = positive(b[metric]);
    if (valueA === valueB) continue;
    if (valueA === null) return -1;
    if (valueB === null) return 1;
    return higherIsBetter ? valueA - valueB : valueB - valueA;
  }
  return 0;
}

/**
 * The estimated one-rep max after Epley, `weight × (1 + reps / 30)`. A single is its own weight, more than 12 reps count
 * as 12: the formula overrates long sets. Null without weight or reps.
 */
export function estimatedOneRepMax(values: SetRecordValues): number | null {
  const weight = positive(values.weights);
  const reps = positive(values.reps);
  if (weight === null || reps === null) return null;
  if (reps <= 1) return weight;
  return weight * (1 + Math.min(reps, 12) / 30);
}

/** Like `compareSets` by the estimated one-rep max, then the weight, then the reps */
export function compareOneRepMaxes(a: SetRecordValues, b: SetRecordValues): number {
  const difference = (estimatedOneRepMax(a) ?? 0) - (estimatedOneRepMax(b) ?? 0);
  if (difference !== 0) return difference;
  return compareSets({ tracksReps: true, tracksWeights: true, tracksTime: false, tracksIntensity: false, tracksDistance: false }, a, b);
}

/** The values of the set that starts at the entry `index`, both sides of a unilateral set averaged */
export function setRecordValues(workoutExercise: WorkoutExercise, index: number): SetRecordValues {
  const entries = workoutExercise.unilateral ? 2 : 1;
  const average = (metric: SetMetric) => {
    const values = workoutExercise[metric]?.slice(index, index + entries).filter((value) => value !== null) ?? [];
    return values.length === 0 ? null : values.reduce((sum, value) => sum + value, 0) / values.length;
  };
  return Object.fromEntries(SET_METRICS.map((metric) => [metric, average(metric)])) as SetRecordValues;
}

/**
 * Whether the set can hold a record: something it should have more of (not the time it cost) was entered, and it isn't
 * a failed attempt (0 reps entered, on both sides of a unilateral set).
 */
function canBeRecord(tracks: TrackedMetrics, values: SetRecordValues): boolean {
  if (tracks.tracksReps && values.reps === 0) return false;
  return recordOrder(tracks).some(({ metric, higherIsBetter }) => higherIsBetter && positive(values[metric]) !== null);
}

/**
 * The personal records of an exercise in the times it was done. `history` is the newest first: of equal sets, the first
 * one done holds the record.
 */
export function personalRecords(tracks: TrackedMetrics, history: readonly WorkoutExercise[]): PersonalRecords {
  const records: PersonalRecords = { best: null, oneRepMax: null };
  const tracksOneRepMax = tracks.tracksReps && tracks.tracksWeights;

  for (const workoutExercise of [...history].reverse()) {
    const entries = workoutExercise.unilateral ? 2 : 1;
    for (let index = 0; index < entryCount(workoutExercise); index += entries) {
      const values = setRecordValues(workoutExercise, index);
      if (!canBeRecord(tracks, values)) continue;
      const set: RecordSet = { workoutExerciseId: workoutExercise.id, index, entries, values };

      if (!records.best || compareSets(tracks, values, records.best.values) > 0) records.best = set;

      const oneRepMax = tracksOneRepMax ? estimatedOneRepMax(values) : null;
      if (oneRepMax !== null && (!records.oneRepMax || compareOneRepMaxes(values, records.oneRepMax.values) > 0)) {
        records.oneRepMax = { ...set, oneRepMax };
      }
    }
  }
  return records;
}

/**
 * The personal records as they were right after the workout was done, for looking back at it. `history` has the exercise
 * in the finished workouts in any order: the later workouts are left out. The first time an exercise was done sets its
 * first records.
 */
export function personalRecordsAsOf(
  workout: Pick<Workout, "id" | "date">,
  tracks: TrackedMetrics,
  history: readonly (WorkoutExercise & { workout: Pick<Workout, "id" | "date"> })[],
): PersonalRecords {
  const untilThen = history
    .filter((entry) => entry.workout.id === workout.id || entry.workout.date < workout.date)
    .sort((a, b) => b.workout.date.getTime() - a.workout.date.getTime() || b.index - a.index);
  return personalRecords(tracks, untilThen);
}

/** Which record a set holds, the personal record if it holds both */
export type RecordKind = "record" | "oneRepMax";

/**
 * The record that the entry at `index` of the workout exercise belongs to (both sides of a unilateral set do), null if
 * none. `isFirst` is its first entry, which shows the trophy.
 */
export function recordOfEntry(
  records: PersonalRecords | null | undefined,
  workoutExerciseId: string,
  index: number,
): { kind: RecordKind; isFirst: boolean } | null {
  const contains = (set: RecordSet | null | undefined): set is RecordSet =>
    set?.workoutExerciseId === workoutExerciseId && index >= set.index && index < set.index + set.entries;
  if (contains(records?.best)) return { kind: "record", isFirst: records.best.index === index };
  if (contains(records?.oneRepMax)) return { kind: "oneRepMax", isFirst: records.oneRepMax.index === index };
  return null;
}

/** Whether `records` beat `before`: a better set or a higher estimated one-rep max. Nothing beats no record. */
export function beatsRecords(tracks: TrackedMetrics, records: PersonalRecords, before: PersonalRecords): boolean {
  const best = records.best && before.best && compareSets(tracks, records.best.values, before.best.values) > 0;
  const oneRepMax =
    records.oneRepMax && before.oneRepMax && compareOneRepMaxes(records.oneRepMax.values, before.oneRepMax.values) > 0;
  return Boolean(best || oneRepMax);
}

/**
 * e.g. "10x 100.0 kg", "82.3 kg, 1:00" or "24:00, 5 km", the entered values in the order of the set table. The averaged
 * reps of a unilateral set can have a decimal.
 */
export function formatRecord(values: SetRecordValues, units: { weightUnit: UnitSystem; distanceUnit: UnitSystem }): string {
  const { reps, weights, time, intensity, distance } = values;
  const parts: string[] = [];
  const weight = weights === null ? null : formatWeight(weights, units.weightUnit);
  if (reps !== null && weight !== null && reps > 0) {
    parts.push(`${formatNumber(reps, 1)}x ${weight}`);
  } else {
    if (reps !== null) parts.push(`${formatNumber(reps, 1)}x`);
    if (weight !== null) parts.push(weight);
  }
  if (time !== null) parts.push(formatSetTime(Math.round(time)));
  if (intensity !== null) parts.push(formatIntensity(intensity));
  if (distance !== null) parts.push(formatDistance(distance, units.distanceUnit));
  return parts.length === 0 ? "–" : leftToRight(parts.join(", "));
}
