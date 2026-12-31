// Port of ios/Gym 2.0/Features/Stats/Overview/TotalsView.swift (TotalsMetric): the totals at the top of the stats
// overview, and how they grew workout by workout

import { UnitSystem, type Workout, type WorkoutExercise } from "@/types/models";
import { t } from "@/lib/i18n";
import { formatHours } from "./home";
import { summaryOfWorkouts } from "./stats";
import type { ExerciseChartRange } from "./stats-overview";
import { formatDistance, formatVolume, weightFromKilograms, weightSymbol } from "./units";

const METERS_PER_KILOMETER = 1000;
const METERS_PER_MILE = 1609.344;

/** One of the totals at the top of the stats overview, in the order of the tiles */
export const TOTAL_METRICS = ["workouts", "trained", "sets", "reps", "volume", "distance"] as const;
export type TotalMetric = (typeof TOTAL_METRICS)[number];

export const TOTAL_METRIC_TITLES: Record<TotalMetric, string> = {
  workouts: t`Workouts`,
  trained: t`Trained`,
  sets: t`Sets`,
  reps: t`Reps`,
  volume: t`Volume`,
  distance: t`Distance`,
};

/**
 * Whether the chart of a total shows the total itself, or what was added to it since the start of the period
 * (TotalsChartMode)
 */
export const TOTAL_CHART_MODES = ["absolute", "increase"] as const;
export type TotalChartMode = (typeof TOTAL_CHART_MODES)[number];

export const TOTAL_CHART_MODE_TITLES: Record<TotalChartMode, string> = {
  absolute: t`Absolute`,
  increase: t`Increase`,
};

export function isTotalMetric(value: string): value is TotalMetric {
  return (TOTAL_METRICS as readonly string[]).includes(value);
}

type WorkoutWithSets = Workout & { workoutExercises: readonly WorkoutExercise[] };
type Units = { weightUnit: UnitSystem; distanceUnit: UnitSystem };

/** What one workout adds to the total, in the units it is stored in: minutes, kg and m */
export function workoutAmount(workout: WorkoutWithSets, metric: TotalMetric): number {
  if (metric === "workouts") return 1;
  if (metric === "trained") return workout.duration;
  const summary = summaryOfWorkouts([workout]);
  switch (metric) {
    case "sets":
      return summary.sets;
    case "reps":
      return summary.reps.total;
    case "volume":
      return summary.volume;
    case "distance":
      return summary.distance.total;
  }
}

/** The total as on its tile, e.g. "12", "2.5 h" or "12.5k kg" */
export function formatTotal(amount: number, metric: TotalMetric, units: Units): string {
  switch (metric) {
    case "workouts":
    case "sets":
    case "reps":
      return String(Math.trunc(amount));
    case "trained":
      return formatHours(amount);
    case "volume":
      return formatVolume(amount, units.weightUnit);
    case "distance":
      return formatDistance(amount, units.distanceUnit);
  }
}

/** The unit of the chart: totals get large, so the time is in hours and the distance in km or miles */
export function totalChartUnit(metric: TotalMetric, units: Units): string {
  switch (metric) {
    case "workouts":
      return "workouts";
    case "trained":
      return "h";
    case "sets":
      return "sets";
    case "reps":
      return "reps";
    case "volume":
      return weightSymbol(units.weightUnit);
    case "distance":
      return units.distanceUnit === UnitSystem.metric ? "km" : "mi";
  }
}

/** The total in the unit of the chart (`totalChartUnit`) */
export function chartValue(amount: number, metric: TotalMetric, units: Units): number {
  switch (metric) {
    case "trained":
      return amount / 60;
    case "volume":
      return weightFromKilograms(amount, units.weightUnit);
    case "distance":
      return amount / (units.distanceUnit === UnitSystem.metric ? METERS_PER_KILOMETER : METERS_PER_MILE);
    default:
      return amount;
  }
}

/**
 * The total after each workout that added to it, oldest first, in the unit of the chart. Only from `start` on, but
 * the workouts before count too, so the line keeps growing from where it was.
 */
export function totalPoints(
  workouts: readonly WorkoutWithSets[],
  metric: TotalMetric,
  start: Date | null,
  units: Units,
): { date: Date; value: number }[] {
  let total = 0;
  return [...workouts]
    .sort((a, b) => a.date.getTime() - b.date.getTime())
    .flatMap((workout) => {
      const amount = workoutAmount(workout, metric);
      // a workout without it, e.g. without distance, would only repeat the last point
      if (amount <= 0) return [];
      total += amount;
      return [{ date: workout.date, value: chartValue(total, metric, units) }];
    })
    .filter((point) => !start || point.date >= start);
}

/** What the workouts since `start` added, in the units it is stored in */
export function addedSince(workouts: readonly WorkoutWithSets[], metric: TotalMetric, start: Date): number {
  return workouts
    .filter((workout) => workout.date >= start)
    .reduce((sum, workout) => sum + workoutAmount(workout, metric), 0);
}

/** e.g. "in the last 6 months", null for all */
export function periodText(range: ExerciseChartRange): string | null {
  switch (range) {
    case "3M":
      return t`in the last 3 months`;
    case "6M":
      return t`in the last 6 months`;
    case "1Y":
      return t`in the last year`;
    case "All":
      return null;
  }
}

/** With a plus, and the unit for a count, e.g. "+12 workouts" or "+2.5 h" */
export function formatAdded(amount: number, metric: TotalMetric, units: Units): string {
  const text = formatTotal(amount, metric, units);
  const one = Math.trunc(amount) === 1;
  switch (metric) {
    case "workouts":
      return `+${text} ${one ? "workout" : "workouts"}`;
    case "sets":
      return `+${text} ${one ? "set" : "sets"}`;
    case "reps":
      return `+${text} ${one ? "rep" : "reps"}`;
    default:
      return `+${text}`;
  }
}
