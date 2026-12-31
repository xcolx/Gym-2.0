import { describe, expect, it } from "vitest";

import type { UserStatsDTO } from "@/lib/api/dto";
import { makeExercise, makeWorkoutWithExercises } from "@/test/fixtures";
import { UnitSystem } from "@/types/models";
import { addedToSeriesSince, chartSeries, comparisonColor, seriesOfStats, seriesOfWorkouts, totalOf } from "./stats-comparison";

const metric = { weightUnit: UnitSystem.metric, distanceUnit: UnitSystem.metric };
const imperial = { weightUnit: UnitSystem.imperial, distanceUnit: UnitSystem.imperial };
const now = new Date(2026, 11, 24, 12);
const start = new Date(2026, 9, 1);

const stats: UserStatsDTO = {
  workouts: [
    { date: "2026-08-01", value: 2 },
    { date: "2026-11-05", value: 3 },
    { date: "2026-12-24", value: 5 },
  ],
  trained: [{ date: "2026-08-01", value: 90 }],
  sets: [],
  reps: [],
  volume: [{ date: "2026-11-05", value: 1000 }],
  distance: [],
};

describe("the series of the users", () => {
  it("sums up the own workouts, which come newest first, without those that add nothing", () => {
    const bench = makeExercise({ name: "Bench Press" });
    const workouts = [
      makeWorkoutWithExercises({ date: new Date(2026, 10, 3) }, []),
      makeWorkoutWithExercises({ date: new Date(2026, 10, 1) }, [[bench, { reps: [10, 8], weights: [50, 60] }]]),
      makeWorkoutWithExercises({ date: new Date(2026, 8, 1) }, [[bench, { reps: [5], weights: [100] }]]),
    ];
    expect(seriesOfWorkouts(workouts, "reps")).toEqual([
      { date: new Date(2026, 8, 1), total: 5 },
      { date: new Date(2026, 10, 1), total: 23 },
    ]);
    expect(totalOf(seriesOfWorkouts(workouts, "workouts"))).toBe(3);
  });

  it("takes the days of the server as local days", () => {
    expect(seriesOfStats(stats, "trained")).toEqual([{ date: new Date(2026, 7, 1), total: 90 }]);
    expect(totalOf(seriesOfStats(stats, "workouts"))).toBe(5);
    expect(totalOf(seriesOfStats(stats, "sets"))).toBe(0);
  });

  it("knows what a period added", () => {
    const series = seriesOfStats(stats, "workouts");
    expect(addedToSeriesSince(series, start)).toBe(3);
    expect(addedToSeriesSince(series, new Date(2026, 0, 1))).toBe(5);
    expect(addedToSeriesSince(series, null)).toBe(5);
    expect(addedToSeriesSince([], start)).toBe(0);
  });
});

describe("chartSeries", () => {
  it("draws the line over the whole period", () => {
    const { points, line } = chartSeries(seriesOfStats(stats, "workouts"), "workouts", start, now, metric);
    expect(points.map((point) => point.value)).toEqual([3, 5]);
    expect(line).toEqual([{ date: start, value: 2 }, ...points, { date: now, value: 5 }]);
  });

  it("starts at the first point for everything and for a user who started in the period", () => {
    const all = chartSeries(seriesOfStats(stats, "workouts"), "workouts", null, now, metric);
    expect(all.line[0]).toEqual({ date: new Date(2026, 7, 1), value: 2 });
    expect(chartSeries(seriesOfStats(stats, "volume"), "volume", start, now, metric).line[0].date).toEqual(new Date(2026, 10, 5));
  });

  it("is a flat line without a workout in the period, in the unit of the chart", () => {
    const { points, line } = chartSeries(seriesOfStats(stats, "trained"), "trained", start, now, metric);
    expect(points).toEqual([]);
    expect(line).toEqual([
      { date: start, value: 1.5 },
      { date: now, value: 1.5 },
    ]);
    expect(chartSeries(seriesOfStats(stats, "volume"), "volume", start, now, imperial).points[0].value).toBeCloseTo(2204.62, 1);
  });

  it("starts the increase at 0 at the start of the period", () => {
    const { points, line } = chartSeries(seriesOfStats(stats, "workouts"), "workouts", start, now, metric, "increase");
    expect(points.map((point) => point.value)).toEqual([1, 3]);
    expect(line).toEqual([{ date: start, value: 0 }, ...points, { date: now, value: 3 }]);
    // a user who started in the period, and one without a workout in it
    const volume = chartSeries(seriesOfStats(stats, "volume"), "volume", start, now, metric, "increase");
    expect(volume.line.map((point) => point.value)).toEqual([0, 1000, 1000]);
    const trained = chartSeries(seriesOfStats(stats, "trained"), "trained", start, now, metric, "increase");
    expect(trained.line).toEqual([
      { date: start, value: 0 },
      { date: now, value: 0 },
    ]);
  });

  it("increases by the whole total over everything", () => {
    const series = seriesOfStats(stats, "workouts");
    expect(chartSeries(series, "workouts", null, now, metric, "increase")).toEqual(chartSeries(series, "workouts", null, now, metric));
  });

  it("has nothing for a total of 0, and no point after a day that hasn't started here yet", () => {
    expect(chartSeries([], "sets", start, now, metric)).toEqual({ points: [], line: [] });
    const { line } = chartSeries(seriesOfStats(stats, "workouts"), "workouts", start, new Date(2026, 11, 23), metric);
    expect(line.at(-1)?.date).toEqual(new Date(2026, 11, 24));
  });
});

describe("comparisonColor", () => {
  it("is the color of the other user if the lines can be told apart", () => {
    expect(comparisonColor("#FF0000", "#34C759")).toBe("#34C759");
  });

  it("is another one for similar colors, also for a gray one", () => {
    expect(comparisonColor("#FF0000", "#FF0000")).toBe("#8E8E93");
    expect(comparisonColor("#FF0000", "#FF2D55")).toBe("#8E8E93");
    expect(comparisonColor("#8E8E93", "#909090")).toBe("#007AFF");
  });
});
