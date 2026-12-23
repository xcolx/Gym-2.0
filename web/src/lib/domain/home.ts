// Ports of the helpers in ios/Gym 2.0/Features/Home/HomeView.swift

import type { Muscle, Workout } from "@/types/models";
import { leftToRight } from "./format";
import { formatFixed } from "./units";

/** The total time of the workouts, compact for the home screen cards: "45 min", "2.5 h" or "12 h" */
export function timeWorkedOutShort(workouts: readonly Workout[]): string {
  return formatHours(workouts.reduce((sum, workout) => sum + workout.duration, 0));
}

/** Short for the totals, e.g. "45 min", "2.5 h" or "168 h" (StatsSummary.formatHours) */
export function formatHours(minutes: number, locale?: string): string {
  if (minutes < 60) return leftToRight(`${minutes} min`);
  // 598 and 599 would be rounded up to 10.0, which is ugly
  if (minutes < 598) return leftToRight(`${formatFixed(minutes / 60, 1, locale)} h`);
  return leftToRight(`${formatFixed(minutes / 60, 0, locale)} h`);
}

/**
 * How much of the body was trained in the last days, 0 to 100. A muscle only trained as secondary muscle counts a third.
 * `allMuscles`: every muscle of the reference data, none before the first sync (0 then).
 */
export function progressPercentage([primary, secondary]: [Muscle[], Muscle[]], allMuscles: readonly Muscle[]): number {
  if (allMuscles.length === 0) return 0;
  return Math.trunc(((primary.length + 0.33 * secondary.length) / allMuscles.length) * 100);
}

/**
 * The muscles shown as not trained yet on Home (RecentMusclesView): those not trained at all first, then those only
 * trained slightly as secondary muscle, which are orange on the body as well. Both in the order of `allMuscles`
 * (sorted by name).
 */
export function notTrainedMuscles(
  [primary, secondary]: [Muscle[], Muscle[]],
  allMuscles: readonly Muscle[],
): { muscles: Muscle[]; slightlyTrained: Set<number> } {
  const trained = new Set(primary.map((muscle) => muscle.serverId));
  const slightlyTrained = new Set(secondary.map((muscle) => muscle.serverId));
  const notTrained = allMuscles.filter((muscle) => !trained.has(muscle.serverId) && !slightlyTrained.has(muscle.serverId));
  return {
    muscles: [...notTrained, ...allMuscles.filter((muscle) => slightlyTrained.has(muscle.serverId))],
    slightlyTrained,
  };
}
