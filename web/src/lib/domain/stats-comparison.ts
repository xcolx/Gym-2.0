// Port of ios/Gym 2.0/Features/Stats/Overview/StatsComparison.swift: how a total of the current user and of another user grew, in
// one chart

import type { StatsPointDTO, UserStatsDTO } from "@/lib/api/dto";
import type { UnitSystem, Workout, WorkoutExercise } from "@/types/models";
import { chartValue, workoutAmount, type TotalChartMode, type TotalMetric } from "./stats-totals";

/** How a total of a user grew: the running total after each workout or day that added to it, oldest first, as stored */
export type TotalSeries = readonly { date: Date; total: number }[];

type Units = { weightUnit: UnitSystem; distanceUnit: UnitSystem };
interface ChartPoint {
  date: Date;
  value: number;
}

/** The series of the current user from the stored workouts */
export function seriesOfWorkouts(
  workouts: readonly (Workout & { workoutExercises: readonly WorkoutExercise[] })[],
  metric: TotalMetric,
): TotalSeries {
  let total = 0;
  return [...workouts]
    .sort((a, b) => a.date.getTime() - b.date.getTime())
    .flatMap((workout) => {
      const amount = workoutAmount(workout, metric);
      if (amount <= 0) return [];
      total += amount;
      return [{ date: workout.date, total }];
    });
}

/** The series of another user from the points of the server. A day is its start in the time zone of this device. */
export function seriesOfStats(stats: UserStatsDTO, metric: TotalMetric): TotalSeries {
  return stats[metric].map((point) => ({ date: localDay(point), total: point.value }));
}

function localDay({ date }: StatsPointDTO): Date {
  const [year, month, day] = date.split("-").map(Number);
  return new Date(year, month - 1, day);
}

export function totalOf(series: TotalSeries): number {
  return series.at(-1)?.total ?? 0;
}

function totalBefore(series: TotalSeries, start: Date): number {
  return series.findLast((point) => point.date < start)?.total ?? 0;
}

/** What was added since `start`, everything without one */
export function addedToSeriesSince(series: TotalSeries, start: Date | null): number {
  return totalOf(series) - (start ? totalBefore(series, start) : 0);
}

/**
 * The points of the period in the unit of the chart, and the line through them. The line also spans the time before the
 * first and after the last point of the period, so the two users can be compared at any time, also without a workout.
 * The increase counts from the start of the period, so every line starts at 0 there.
 */
export function chartSeries(
  series: TotalSeries,
  metric: TotalMetric,
  start: Date | null,
  now: Date,
  units: Units,
  mode: TotalChartMode = "absolute",
): { points: ChartPoint[]; line: ChartPoint[] } {
  if (series.length === 0) return { points: [], line: [] };
  const before = start ? totalBefore(series, start) : 0;
  const base = mode === "increase" ? before : 0;
  const point = (date: Date, total: number) => ({ date, value: chartValue(total - base, metric, units) });
  const points = series.filter(({ date }) => !start || date >= start).map(({ date, total }) => point(date, total));
  const line = [...points];
  if (start && (before > 0 || mode === "increase")) line.unshift(point(start, before));
  // The day of the other user can already be the next one
  if (series[series.length - 1].date < now) line.push(point(now, totalOf(series)));
  return { points, line };
}

/** Tried in this order for a user whose color looks like the one of the current user, e.g. the default one of both */
const FALLBACK_COLORS = ["#8E8E93", "#007AFF"];
/** Of the largest distance between two colors, 441 */
const MIN_COLOR_DISTANCE = 110;

/** The color of the other user's line: their app color, or one that can be told apart from `ownColor` */
export function comparisonColor(ownColor: string, otherColor: string): string {
  return (
    [otherColor, ...FALLBACK_COLORS].find((color) => colorDistance(ownColor, color) >= MIN_COLOR_DISTANCE) ?? FALLBACK_COLORS[0]
  );
}

function colorDistance(a: string, b: string): number {
  const channels = (hex: string) => [1, 3, 5].map((index) => Number.parseInt(hex.slice(index, index + 2), 16));
  const [first, second] = [channels(a), channels(b)];
  return Math.hypot(...first.map((channel, index) => channel - second[index]));
}
