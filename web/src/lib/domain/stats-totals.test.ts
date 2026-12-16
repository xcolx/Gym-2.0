import { describe, expect, it } from "vitest";

import { makeExercise, makeWorkoutWithExercises } from "@/test/fixtures";
import { UnitSystem } from "@/types/models";
import { addedSince, formatAdded, formatTotal, isTotalMetric, totalChartUnit, totalPoints, workoutAmount } from "./stats-totals";

const metric = { weightUnit: UnitSystem.metric, distanceUnit: UnitSystem.metric };
const imperial = { weightUnit: UnitSystem.imperial, distanceUnit: UnitSystem.imperial };
const bench = makeExercise({ name: "Bench Press" });
const run = makeExercise({ name: "Run", tracksReps: false, tracksWeights: false, tracksTime: true, tracksDistance: true });

// newest first, like the finished workouts
const workouts = [
  makeWorkoutWithExercises({ date: new Date(2026, 10, 3), duration: 30 }, [[run, { time: [1200], distance: [5000] }]]),
  makeWorkoutWithExercises({ date: new Date(2026, 10, 1), duration: 60 }, [[bench, { reps: [10, 8], weights: [50, 60] }]]),
  makeWorkoutWithExercises({ date: new Date(2026, 8, 1), duration: 90 }, [[bench, { reps: [5], weights: [100] }]]),
];

describe("totals (TotalsMetric)", () => {
  it("takes what each workout adds, in the units it is stored in", () => {
    const [running, pushing] = workouts;
    expect(workoutAmount(pushing, "workouts")).toBe(1);
    expect(workoutAmount(pushing, "trained")).toBe(60);
    expect(workoutAmount(pushing, "sets")).toBe(2);
    expect(workoutAmount(pushing, "reps")).toBe(18);
    expect(workoutAmount(pushing, "volume")).toBe(980);
    expect(workoutAmount(pushing, "distance")).toBe(0);
    expect(workoutAmount(running, "distance")).toBe(5000);
  });

  it("sums the workouts up to each point, also those before the period, and skips those that add nothing", () => {
    const start = new Date(2026, 9, 1);
    expect(totalPoints(workouts, "reps", null, metric)).toEqual([
      { date: new Date(2026, 8, 1), value: 5 },
      { date: new Date(2026, 10, 1), value: 23 },
    ]);
    expect(totalPoints(workouts, "workouts", start, metric).map((point) => point.value)).toEqual([2, 3]);
    expect(totalPoints(workouts, "trained", null, metric).map((point) => point.value)).toEqual([1.5, 2.5, 3]);
    expect(totalPoints(workouts, "distance", null, metric)).toEqual([{ date: new Date(2026, 10, 3), value: 5 }]);
    expect(totalPoints(workouts, "distance", null, imperial)[0].value).toBeCloseTo(3.107, 3);
    expect(totalPoints(workouts, "volume", null, imperial)[0].value).toBeCloseTo(1102.31, 1);
  });

  it("adds up the period and formats it like the tiles", () => {
    const start = new Date(2026, 9, 1);
    expect(addedSince(workouts, "workouts", start)).toBe(2);
    expect(formatAdded(2, "workouts", metric)).toBe("+2 workouts");
    expect(formatAdded(1, "sets", metric)).toBe("+1 set");
    expect(formatAdded(addedSince(workouts, "trained", start), "trained", metric)).toBe("+1.5 h");
    expect(formatTotal(1480, "volume", metric)).toBe("1.5k kg");
    expect(formatTotal(5000, "distance", metric)).toBe("5 km");
    expect(totalChartUnit("distance", imperial)).toBe("mi");
  });

  it("knows its metrics", () => {
    expect(isTotalMetric("volume")).toBe(true);
    expect(isTotalMetric("heaviest")).toBe(false);
  });
});
