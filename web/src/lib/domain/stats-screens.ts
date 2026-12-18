import type { Exercise, UnitSystem, WorkoutExercise, WorkoutWithExercises } from "@/types/models";
import { t } from "@/lib/i18n";
import { formatDate } from "./format";
import {
  formatDuration,
  formatIntensity,
  formatTime,
  metricAverage,
  summaryOfWorkoutExercises,
  summaryOfWorkouts,
  type StatsMetric,
} from "./stats";
import { formatRecord, personalRecords } from "./personal-record";
import { formatDistance, formatNumber, formatVolume } from "./units";
import { entryCount, entryDescription } from "./workout-exercise";

export interface StatLine {
  title: string;
  value: string;
}

interface DisplayUnits {
  weightUnit: UnitSystem;
  distanceUnit: UnitSystem;
}

// MARK: - Past workouts

/** Time and sets, and the metrics tracked by at least one of the exercises of the workout (`summaryLines()`) */
export function pastWorkoutSummaryLines(workout: WorkoutWithExercises, units: DisplayUnits): StatLine[] {
  const summary = summaryOfWorkouts([workout]);
  const lines: StatLine[] = [
    { title: t`Date`, value: formatDate(workout.date) },
    { title: t`Time trained`, value: formatDuration(summary.duration) },
    { title: t`Sets`, value: String(summary.sets) },
  ];
  if (summary.reps.isTracked) lines.push({ title: t`Reps`, value: String(Math.trunc(summary.reps.total)) });
  if (workout.workoutExercises.some((we) => we.reps !== null && we.weights !== null)) {
    lines.push({ title: t`Volume`, value: formatVolume(summary.volume, units.weightUnit) });
  }
  if (summary.time.isTracked) lines.push({ title: t`Exercise time`, value: formatTime(summary.time.total) });
  if (summary.intensity.isTracked) {
    const average = metricAverage(summary.intensity);
    lines.push({ title: t`Avg intensity`, value: average === null ? "–" : formatIntensity(average) });
  }
  if (summary.distance.isTracked) {
    lines.push({ title: t`Distance`, value: formatDistance(summary.distance.total, units.distanceUnit) });
  }
  return lines;
}

/** Every entry of the exercise, e.g. "R 10x, 50.0 kg" */
export function entryDescriptions(workoutExercise: WorkoutExercise, units: DisplayUnits): string[] {
  return Array.from({ length: entryCount(workoutExercise) }, (_, index) =>
    entryDescription(workoutExercise, index, units.weightUnit, units.distanceUnit),
  );
}

// MARK: - Interesting facts

export function interestingFactShareText(factText: string): string {
  return `${t`Look at this cool fact the Gym 2.0 app told me about my workouts:`} \n \n${factText}`;
}

// MARK: - Exercises

/** A workout exercise of a finished workout, with the workout it belongs to */
export type HistoryEntry = WorkoutExercise & { workout: { id: string; name: string; date: Date } };

/** The tiles of the totals of an exercise, only the values the exercise tracks (`statTiles`) */
export function exerciseStatsLines(
  exercise: Exercise,
  history: readonly WorkoutExercise[],
  units: DisplayUnits,
): StatLine[] {
  const summary = summaryOfWorkoutExercises(history);
  const { weightUnit, distanceUnit } = units;
  // "–" if no value was entered yet
  const average = (metric: StatsMetric, format: (value: number) => string) => {
    const value = metricAverage(metric);
    return value === null ? "–" : format(value);
  };
  const maximum = (metric: StatsMetric, format: (value: number) => string) =>
    metric.count > 0 ? format(metric.max) : "–";
  const record = personalRecords(exercise, history).best;
  const recordLine = { title: t`Personal record`, value: record ? formatRecord(record.values, units) : "–" };

  const lines: StatLine[] = [
    { title: t`Workouts`, value: String(summary.workouts) },
    { title: t`Sets`, value: String(summary.sets) },
  ];
  if (exercise.tracksReps) {
    lines.push({ title: t`Total reps`, value: String(Math.trunc(summary.reps.total)) });
    lines.push({ title: t`Avg reps per set`, value: average(summary.reps, (value) => formatNumber(value, 1)) });
  }
  if (exercise.tracksWeights) {
    if (exercise.tracksReps) lines.push({ title: t`Volume`, value: formatVolume(summary.volume, weightUnit) });
    lines.push(recordLine);
  }
  if (exercise.tracksTime) {
    lines.push({ title: t`Total time`, value: formatTime(summary.time.total) });
    lines.push({ title: t`Avg time per set`, value: average(summary.time, formatTime) });
    lines.push({ title: t`Longest set`, value: maximum(summary.time, formatTime) });
  }
  if (exercise.tracksIntensity) {
    lines.push({ title: t`Avg intensity`, value: average(summary.intensity, formatIntensity) });
    lines.push({ title: t`Highest intensity`, value: maximum(summary.intensity, formatIntensity) });
  }
  if (exercise.tracksDistance) {
    const distance = (value: number) => formatDistance(value, distanceUnit);
    lines.push({ title: t`Total distance`, value: distance(summary.distance.total) });
    lines.push({ title: t`Avg distance per set`, value: average(summary.distance, distance) });
    lines.push({ title: t`Longest set`, value: maximum(summary.distance, distance) });
  }
  // With the weight tiles if the exercise tracks weights, else last
  if (!exercise.tracksWeights) lines.push(recordLine);
  return lines;
}
