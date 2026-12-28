import { describe, expect, it } from "vitest";

import { equipment, makeExercise, makeWorkoutWithExercises, muscles } from "@/test/fixtures";
import type { Exercise } from "@/types/models";
import {
  DEFAULT_PACE,
  estimatedWorkoutMinutes,
  focusMuscleIds,
  newExerciseCount,
  suggestedExerciseCount,
  suggestedSetCount,
  suggestExercises,
  suggestionHistory,
  SUGGESTION_FOCUSES,
  workoutPace,
} from "./suggest";

// The same cases as in ios/Gym 2.0Tests/Domain/WorkoutSuggestionTests.swift

/** A deterministic random number generator */
function seeded(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 1_103_515_245 + 12_345) % 2 ** 31;
    return state / 2 ** 31;
  };
}

const now = new Date(2026, 9, 15, 12, 0);
const daysAgo = (days: number) => new Date(now.getTime() - days * 86_400_000);
const sets = (count: number) => ({ reps: Array<number>(count).fill(8), weights: Array<number>(count).fill(50) });

/** Workouts with 3 sets of every exercise, 4 minutes per set */
const workoutsOf = (exercises: Exercise[], days: number[]) =>
  days.map((day) => makeWorkoutWithExercises({ date: daysAgo(day), duration: exercises.length * 12 }, exercises.map((exercise) => [exercise, sets(3)])));

const exercisesOf = (name: string, count: number, overrides: Partial<Exercise> = {}) =>
  Array.from({ length: count }, (_, index) => makeExercise({ name: `${name} ${index}`, primaryMuscleIds: [index + 1], ...overrides }));

const settings = { equipmentIds: [1], minutes: 60, muscleIds: [] };
const seeds = Array.from({ length: 20 }, (_, index) => index + 1);

describe("the number of exercises", () => {
  it("fits the time at the pace of the user", () => {
    expect([15, 30, 45, 60, 90].map((minutes) => suggestedExerciseCount(minutes, DEFAULT_PACE))).toEqual([1, 3, 4, 5, 8]);
    expect(suggestedExerciseCount(60, { ...DEFAULT_PACE, minutesPerExercise: 20 })).toBe(3);
    expect(suggestedExerciseCount(15, { ...DEFAULT_PACE, minutesPerExercise: 40 })).toBe(1);
  });

  it("has about one new exercise of five", () => {
    expect([1, 3, 4, 5, 7, 8, 10].map(newExerciseCount)).toEqual([0, 0, 1, 1, 1, 2, 2]);
  });
});

describe("workoutPace", () => {
  const bench = makeExercise();

  it("is the default until there are three workouts", () => {
    expect(workoutPace(workoutsOf([bench], [1, 2]))).toEqual(DEFAULT_PACE);
  });

  it("averages the time per exercise and per set, without implausible durations", () => {
    const row = makeExercise();
    const done = (duration: number) => makeWorkoutWithExercises({ duration }, [[bench, sets(4)], [row, sets(2)]]);
    // 0 min, and forgotten to end
    expect(workoutPace([done(24), done(0), done(30), done(900), done(36)])).toEqual({ minutesPerExercise: 15, minutesPerSet: 5, isMeasured: true });
  });
});

describe("estimatedWorkoutMinutes", () => {
  it("uses the usual sets, the average for new exercises and the tracked time of long ones", () => {
    const bench = makeExercise();
    const run = makeExercise({ tracksReps: false, tracksWeights: false, tracksTime: true });
    const history = suggestionHistory(
      [1, 3, 5].map((day) => makeWorkoutWithExercises({ date: daysAgo(day), duration: 60 }, [[bench, sets(5)], [run, { time: [1800] }]])),
      3,
      now,
    );
    // 60 min for 2 exercises and 6 sets
    expect(history.pace).toEqual({ minutesPerExercise: 30, minutesPerSet: 10, isMeasured: true });
    expect(estimatedWorkoutMinutes([bench], history)).toBe(50);
    expect(estimatedWorkoutMinutes([run], history)).toBe(30);
    expect(estimatedWorkoutMinutes([makeExercise()], history)).toBe(30);
  });
});

describe("suggestExercises", () => {
  const known = exercisesOf("Known", 6);
  const fresh = exercisesOf("New", 6);
  const history = suggestionHistory(workoutsOf(known, [4, 8, 12]), 3, now);
  const data = { exercises: [...fresh, ...known], equipment, history };

  it("suggests four known exercises and a new one", () => {
    for (const seed of seeds) {
      const suggested = suggestExercises(settings, data, { random: seeded(seed) });
      expect(suggested.filter((exercise) => known.includes(exercise))).toHaveLength(4);
      expect(suggested.filter((exercise) => fresh.includes(exercise))).toHaveLength(1);
      // every muscle once
      expect(new Set(suggested.flatMap((exercise) => exercise.primaryMuscleIds)).size).toBe(5);
    }
  });

  it("varies", () => {
    const lists = seeds.map((seed) => suggestExercises(settings, data, { random: seeded(seed) }).map((exercise) => exercise.name).join());
    expect(new Set(lists).size).toBeGreaterThan(1);
  });

  it("fills up with new exercises if none is known", () => {
    const suggested = suggestExercises(settings, { ...data, history: suggestionHistory([], 3, now) });
    expect(suggested).toHaveLength(5);
    expect(new Set(suggested).size).toBe(5);
  });

  it("never suggests a disliked exercise or one without the equipment", () => {
    const disliked = makeExercise({ primaryMuscleIds: [1], like: false });
    const pullUp = makeExercise({ primaryMuscleIds: [2], equipmentId: 3 });
    const pushUp = makeExercise({ primaryMuscleIds: [3], equipmentId: 2 });
    const exercises = [disliked, pullUp, pushUp];
    const withDisliked = { exercises, equipment, history: suggestionHistory(workoutsOf(exercises, [1, 2, 3]), 3, now) };
    expect(suggestExercises({ ...settings, equipmentIds: [] }, withDisliked)).toEqual([pushUp]);
  });

  it("counts a liked exercise as known after one workout", () => {
    const [liked, neutral] = [makeExercise({ primaryMuscleIds: [1], like: true }), makeExercise({ primaryMuscleIds: [1] })];
    const once = { exercises: [neutral, liked], equipment, history: suggestionHistory(workoutsOf([liked, neutral], [20]), 3, now) };
    for (const seed of seeds) {
      expect(suggestExercises({ ...settings, minutes: 15 }, once, { random: seeded(seed) })).toEqual([liked]);
    }
  });

  it("prefers the muscles that weren't trained lately", () => {
    const [chest, legs] = known;
    const recent = suggestionHistory([...workoutsOf([chest, legs], [20, 25, 30]), ...workoutsOf([chest], [1])], 3, now);
    for (const seed of seeds) {
      const suggested = suggestExercises({ ...settings, minutes: 15 }, { exercises: [chest, legs], equipment, history: recent }, { random: seeded(seed) });
      expect(suggested).toEqual([legs]);
    }
  });

  it("only trains the muscles of the focus", () => {
    const both = makeExercise({ primaryMuscleIds: [1, 2] });
    const mostlyOther = makeExercise({ primaryMuscleIds: [1, 3, 4] });
    const suggested = suggestExercises({ ...settings, muscleIds: [1] }, { ...data, exercises: [...data.exercises, both, mostlyOther] });
    expect(new Set(suggested)).toEqual(new Set([known[0], fresh[0], both]));
  });

  it("keeps the locked exercises in their place and replaces the others", () => {
    const current = [known[0], known[1], fresh[2], known[3], known[4]];
    for (const seed of seeds) {
      const suggested = suggestExercises(settings, data, { current, locked: new Set([known[1].id, fresh[2].id]), random: seeded(seed) });
      expect(suggested).toHaveLength(5);
      expect(suggested[1]).toBe(known[1]);
      expect(suggested[2]).toBe(fresh[2]);
      // the locked one is the new one already
      expect(suggested.filter((exercise) => fresh.includes(exercise))).toEqual([fresh[2]]);
      expect(new Set(suggested).size).toBe(5);
    }
  });

  it("starts with the exercises for the most muscles", () => {
    const curl = makeExercise({ primaryMuscleIds: [2] });
    const bench = makeExercise({ primaryMuscleIds: [1], secondaryMuscleIds: [2, 3] });
    expect(suggestExercises(settings, { ...data, exercises: [curl, bench] })).toEqual([bench, curl]);
  });
});

describe("suggestedSetCount", () => {
  it("is three, and one for a run", () => {
    const timed = { tracksReps: false, tracksWeights: false, tracksTime: true };
    expect(suggestedSetCount(makeExercise())).toBe(3);
    expect(suggestedSetCount(makeExercise(timed))).toBe(3);
    expect(suggestedSetCount(makeExercise({ ...timed, tracksDistance: true }))).toBe(1);
  });
});

describe("focusMuscleIds", () => {
  it("finds the muscles by their English names", () => {
    const translated = muscles.map((muscle) => ({ ...muscle, name: "Muskel", englishName: muscle.name }));
    expect(SUGGESTION_FOCUSES.map((focus) => focusMuscleIds(focus, translated))).toEqual([[], [1, 2, 3], [], [4]]);
  });
});
