// Port of ios/Gym 2.0/Features/Workout/Setup/WorkoutSuggestion.swift: picks the exercises of a suggested workout, mostly
// ones the user does often and doesn't dislike, for the muscles that need it the most, and a few new or rarely done
// ones. As many as fit into the time at the pace of the user.

import type { Equipment, Exercise, LocalId, Muscle, WorkoutWithExercises } from "@/types/models";
import { t } from "@/lib/i18n";

import { englishNameOf } from "./exercise";
import { SECONDARY_MUSCLE_SHARE } from "./stats-overview";
import { numberOfSets } from "./workout-exercise";
import { isAlwaysAvailable } from "./workout-setup";

/** The settings of a suggested workout (WorkoutSuggestion.Settings) */
export interface SuggestionSettings {
  /** Server ids of the selected equipment, bodyweight exercises are always possible */
  equipmentIds: readonly number[];
  minutes: number;
  /** Server ids of the muscles to train, empty for the full body */
  muscleIds: readonly number[];
}

/** The presets for the muscles to train, with the English names of their muscles (empty for all) */
export const SUGGESTION_FOCUSES: readonly { name: string; muscleNames: readonly string[] }[] = [
  { name: t`Full body`, muscleNames: [] },
  { name: t`Push`, muscleNames: ["Chest", "Front Deltoid", "Lateral Deltoid", "Triceps"] },
  { name: t`Pull`, muscleNames: ["Lats", "Trapezius", "Rear Deltoid", "Lower Back", "Biceps", "Forearms"] },
  { name: t`Legs`, muscleNames: ["Quads", "Hamstrings", "Glutes", "Calves", "Abductors", "Adductors"] },
];

export function focusMuscleIds(focus: { muscleNames: readonly string[] }, muscles: readonly Muscle[]): number[] {
  return muscles.filter((muscle) => focus.muscleNames.includes(englishNameOf(muscle))).map((muscle) => muscle.serverId);
}

/** An exercise done in this many workouts of the history is a known one, a liked one already after the first */
const KNOWN_AFTER_WORKOUTS = 3;
/** The sets after which the need of a muscle for training is halved */
const SETS_HALVING_NEED = 3;
/** Picked randomly among the exercises with at least this share of the best score */
const RANDOM_SCORE_SHARE = 0.75;

const DAY_MS = 86_400_000;
/** How far back the workouts count */
const HISTORY_DAYS = 365;
/** The days after which a performance only counts half for how often an exercise is done */
const FREQUENCY_HALF_LIFE_DAYS = 90;
/** So many of the newest times decide how many sets an exercise takes */
const NEWEST_TIMES = 5;

const MIN_PACE_WORKOUTS = 3;
const MAX_PACE_WORKOUTS = 30;

// MARK: - Pace

/** How long the user takes on average, the breaks included */
export interface WorkoutPace {
  minutesPerExercise: number;
  minutesPerSet: number;
  /** Whether it was calculated from the workouts of the user, otherwise it's the default */
  isMeasured: boolean;
}

export const DEFAULT_PACE: WorkoutPace = { minutesPerExercise: 12, minutesPerSet: 4, isMeasured: false };

/**
 * The average of the newest workouts (sorted, the newest first), the default if there are too few. Without the ones
 * whose duration can't be right, e.g. because the user forgot to end them or entered them later.
 */
export function workoutPace(workouts: readonly WorkoutWithExercises[]): WorkoutPace {
  let minutes = 0;
  let exercises = 0;
  let sets = 0;
  let count = 0;
  for (const workout of workouts) {
    if (count === MAX_PACE_WORKOUTS) break;
    const workoutSets = workout.workoutExercises.reduce((sum, workoutExercise) => sum + numberOfSets(workoutExercise), 0);
    const minutesPerSet = workout.duration / workoutSets;
    if (workoutSets === 0 || minutesPerSet < 1 || minutesPerSet > 10) continue;
    minutes += workout.duration;
    exercises += workout.workoutExercises.length;
    sets += workoutSets;
    count++;
  }
  if (count < MIN_PACE_WORKOUTS) return DEFAULT_PACE;
  return { minutesPerExercise: minutes / exercises, minutesPerSet: minutes / sets, isMeasured: true };
}

/** The sets of an exercise the user hasn't done yet */
function setsPerExercise(pace: WorkoutPace): number {
  return Math.max(1, Math.round(pace.minutesPerExercise / pace.minutesPerSet));
}

// MARK: - History

interface Performances {
  /** In how many workouts */
  count: number;
  /** The same, but older ones count less */
  frequency: number;
  /** The workouts since the last time, 0 if it was in the last workout */
  workoutsSince: number;
  /** Of the newest times */
  sets: number[];
  /** The tracked time of the newest times, in minutes */
  minutes: number[];
}

/** What the suggestion needs to know about the past workouts */
export interface SuggestionHistory {
  pace: WorkoutPace;
  /** The sets of each muscle by its server id, older ones count less */
  muscleSets: ReadonlyMap<number, number>;
  performances: ReadonlyMap<LocalId, Performances>;
}

const add = (sums: Map<number, number>, id: number, value: number) => sums.set(id, (sums.get(id) ?? 0) + value);

/** The upper one of the two in the middle for an even number of values */
const median = (values: readonly number[]) => [...values].sort((a, b) => a - b)[Math.trunc(values.length / 2)];

/**
 * @param allWorkouts the workouts of the user, the ones in progress and the ones older than a year are ignored
 * @param trainingCycleDays the days after which a set only counts half for its muscles
 */
export function suggestionHistory(
  allWorkouts: readonly WorkoutWithExercises[],
  trainingCycleDays: number,
  now: Date = new Date(),
): SuggestionHistory {
  const start = now.getTime() - HISTORY_DAYS * DAY_MS;
  const workouts = allWorkouts
    .filter((workout) => !workout.inProgress && workout.date.getTime() >= start)
    .sort((a, b) => b.date.getTime() - a.date.getTime());
  const muscleSets = new Map<number, number>();
  const performances = new Map<LocalId, Performances>();

  workouts.forEach((workout, index) => {
    const age = Math.max(0, (now.getTime() - workout.date.getTime()) / DAY_MS);
    const muscleWeight = 0.5 ** (age / Math.max(1, trainingCycleDays));
    const doneExercises = new Set<LocalId>();
    for (const workoutExercise of workout.workoutExercises) {
      const { exercise } = workoutExercise;
      if (!exercise) continue;
      const sets = numberOfSets(workoutExercise);
      for (const id of exercise.primaryMuscleIds) add(muscleSets, id, muscleWeight * sets);
      for (const id of exercise.secondaryMuscleIds) add(muscleSets, id, SECONDARY_MUSCLE_SHARE * muscleWeight * sets);

      let performance = performances.get(exercise.id);
      if (!performance) {
        performance = { count: 0, frequency: 0, workoutsSince: index, sets: [], minutes: [] };
        performances.set(exercise.id, performance);
      }
      if (!doneExercises.has(exercise.id)) {
        doneExercises.add(exercise.id);
        performance.count++;
        performance.frequency += 0.5 ** (age / FREQUENCY_HALF_LIFE_DAYS);
      }
      if (performance.sets.length < NEWEST_TIMES) {
        performance.sets.push(sets);
        performance.minutes.push((workoutExercise.time ?? []).reduce<number>((sum, seconds) => sum + (seconds ?? 0), 0) / 60);
      }
    }
  });
  return { pace: workoutPace(workouts), muscleSets, performances };
}

function isKnown(exercise: Exercise, history: SuggestionHistory): boolean {
  return (history.performances.get(exercise.id)?.count ?? 0) >= (exercise.like === true ? 1 : KNOWN_AFTER_WORKOUTS);
}

/** The sets the user usually does of the exercise */
function usualSets(exercise: Exercise, history: SuggestionHistory): number {
  const performance = history.performances.get(exercise.id);
  return performance ? Math.max(1, median(performance.sets)) : setsPerExercise(history.pace);
}

/**
 * How long the user probably takes for the exercise: its usual sets at the average time per set, or its tracked time if
 * that is longer, e.g. of a run
 */
function exerciseMinutes(exercise: Exercise, history: SuggestionHistory): number {
  const performance = history.performances.get(exercise.id);
  return Math.max(usualSets(exercise, history) * history.pace.minutesPerSet, performance ? median(performance.minutes) : 0);
}

/** The estimated duration of a workout with the exercises, in steps of 5 minutes */
export function estimatedWorkoutMinutes(exercises: readonly Exercise[], history: SuggestionHistory): number {
  const minutes = exercises.reduce((sum, exercise) => sum + exerciseMinutes(exercise, history), 0);
  return Math.max(1, Math.round(minutes / 5)) * 5;
}

// MARK: - Suggestion

/** About how many exercises fit into the time */
export function suggestedExerciseCount(minutes: number, pace: WorkoutPace): number {
  return Math.max(1, Math.round(minutes / pace.minutesPerExercise));
}

/** The empty sets an exercise of a suggested workout starts with: three, or one if only a distance is covered, e.g. a run */
export function suggestedSetCount(exercise: Exercise): number {
  return exercise.tracksDistance && !exercise.tracksReps && !exercise.tracksWeights ? 1 : 3;
}

/** How many of the exercises are new or rarely done ones: about one of five, none in a short workout */
export function newExerciseCount(count: number): number {
  return count < 4 ? 0 : Math.round(count / 5);
}

/** Whether at least half of the main muscles are among the ones to train */
function matchesMuscles(exercise: Exercise, muscleIds: ReadonlySet<number>): boolean {
  if (muscleIds.size === 0) return true;
  const count = exercise.primaryMuscleIds.filter((id) => muscleIds.has(id)).length;
  return count > 0 && count * 2 >= exercise.primaryMuscleIds.length;
}

/**
 * The exercises of a suggested workout, partly random, so that every call can give other ones.
 *
 * @param current the exercises shown before a shuffle, the ones that aren't locked are less likely to be picked again
 * @param locked the ids of the exercises in `current` that keep their place
 */
export function suggestExercises(
  settings: SuggestionSettings,
  { exercises, equipment, history }: { exercises: readonly Exercise[]; equipment: readonly Equipment[]; history: SuggestionHistory },
  { current = [], locked = new Set(), random = Math.random }: { current?: readonly Exercise[]; locked?: ReadonlySet<LocalId>; random?: () => number } = {},
): Exercise[] {
  const available = new Set(
    equipment.filter((item) => isAlwaysAvailable(item) || settings.equipmentIds.includes(item.serverId)).map((item) => item.serverId),
  );
  const focus = new Set(settings.muscleIds);
  const possible = exercises.filter(
    (exercise) => available.has(exercise.equipmentId) && exercise.like !== false && !locked.has(exercise.id) && matchesMuscles(exercise, focus),
  );
  const known = possible.filter((exercise) => isKnown(exercise, history));
  const fresh = possible.filter((exercise) => !isKnown(exercise, history));

  const lockedExercises = current.flatMap((exercise, index) => (locked.has(exercise.id) ? [{ exercise, index }] : []));
  const replaced = new Set(current.map((exercise) => exercise.id).filter((id) => !locked.has(id)));
  const frequencyOf = (exercise: Exercise) => history.performances.get(exercise.id)?.frequency ?? 0;
  const highestFrequency = Math.max(0, ...known.map(frequencyOf));

  const muscleSets = new Map(history.muscleSets);
  let remainingMinutes = settings.minutes;
  const picked: Exercise[] = [];

  const plan = (exercise: Exercise) => {
    remainingMinutes -= exerciseMinutes(exercise, history);
    const sets = usualSets(exercise, history);
    for (const id of exercise.primaryMuscleIds) add(muscleSets, id, sets);
    for (const id of exercise.secondaryMuscleIds) add(muscleSets, id, SECONDARY_MUSCLE_SHARE * sets);
  };

  const scoreOf = (exercise: Exercise) => {
    // the need of the muscles for training, from 1 (not trained lately) towards 0
    const needs = exercise.primaryMuscleIds
      .filter((id) => focus.size === 0 || focus.has(id))
      .map((id) => 1 / (1 + (muscleSets.get(id) ?? 0) / SETS_HALVING_NEED));
    let score = needs.length === 0 ? 0.3 : needs.reduce((sum, need) => sum + need, 0) / needs.length;
    if (isKnown(exercise, history) && highestFrequency > 0) score *= 0.5 + (0.5 * frequencyOf(exercise)) / highestFrequency;
    if (exercise.like === true) score *= 1.3;
    const workoutsSince = history.performances.get(exercise.id)?.workoutsSince;
    if (workoutsSince === 0) score *= 0.8;
    else if (workoutsSince === 1) score *= 0.9;
    if (replaced.has(exercise.id)) score *= 0.5;
    return score;
  };

  /** Picks from the pool until the time without the reserve is used or the limit is reached */
  const pick = (pool: Exercise[], { reservedMinutes = 0, limit = Infinity } = {}) => {
    for (let count = 0; count < limit && pool.length > 0; count++) {
      const scores = pool.map(scoreOf);
      const best = Math.max(...scores);
      const candidates = scores.flatMap((score, index) => (score >= best * RANDOM_SCORE_SHARE ? [index] : []));
      let value = random() * candidates.reduce((sum, index) => sum + scores[index], 0);
      const index = candidates.find((candidate) => (value -= scores[candidate]) < 0) ?? candidates[candidates.length - 1];
      const exercise = pool[index];
      // it may take a bit longer, if that is closer to the time than without the exercise
      const fits = remainingMinutes - reservedMinutes >= exerciseMinutes(exercise, history) / 2;
      if (!fits && (picked.length > 0 || lockedExercises.length > 0)) return;
      pool.splice(index, 1);
      picked.push(exercise);
      plan(exercise);
    }
  };

  for (const { exercise } of lockedExercises) plan(exercise);
  const lockedNewCount = lockedExercises.filter(({ exercise }) => !isKnown(exercise, history)).length;
  const newCount = Math.max(0, newExerciseCount(suggestedExerciseCount(settings.minutes, history.pace)) - lockedNewCount);
  pick(known, { reservedMinutes: fresh.length === 0 ? 0 : newCount * setsPerExercise(history.pace) * history.pace.minutesPerSet });
  pick(fresh, { limit: newCount });
  // there may be too few of one kind
  pick(known);
  pick(fresh);

  // the exercises for the most muscles first, while the user is fresh
  const muscleCount = (exercise: Exercise) => exercise.primaryMuscleIds.length + exercise.secondaryMuscleIds.length;
  const result = [...picked].sort((a, b) => muscleCount(b) - muscleCount(a));
  for (const { exercise, index } of lockedExercises) result.splice(index, 0, exercise);
  return result;
}
