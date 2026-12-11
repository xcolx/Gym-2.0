import { describe, expect, it } from "vitest";

import { makeExercise } from "@/test/fixtures";
import { UnitSystem } from "@/types/models";
import {
  appendEntry,
  convertEntries,
  defaultWeight,
  entryCount,
  entryDescription,
  isEntryEmpty,
  isFailedAttempt,
  numberOfSets,
  removeEntry,
  startSets,
  trackedMetrics,
  volume,
  withValue,
  type SetArrays,
} from "./workout-exercise";

const sets = (overrides: Partial<SetArrays>): SetArrays => ({
  reps: null,
  weights: null,
  time: null,
  intensity: null,
  distance: null,
  ...overrides,
});

describe("set arrays", () => {
  it("starts with one empty entry per tracked metric, two if unilateral", () => {
    const exercise = makeExercise({ tracksReps: true, tracksWeights: true, tracksTime: true });
    expect(startSets(exercise, false, 80)).toEqual(sets({ reps: [null], weights: [80], time: [null] }));
    expect(entryCount(startSets(exercise, true, null))).toBe(2);
  });

  it("appends and removes entries in every tracked metric", () => {
    const start = sets({ reps: [10], weights: [50] });
    expect(appendEntry(start, null)).toEqual(sets({ reps: [10, null], weights: [50, null] }));
    expect(removeEntry(sets({ reps: [1, 2, 3], weights: [4, 5, 6] }), 1)).toEqual(sets({ reps: [1, 3], weights: [4, 6] }));
  });

  it("counts sets, a unilateral set has two entries", () => {
    expect(numberOfSets({ ...sets({ reps: [1, 2, 3, 4] }), unilateral: false })).toBe(4);
    expect(numberOfSets({ ...sets({ reps: [1, 2, 3, 4] }), unilateral: true })).toBe(2);
  });

  it("converts the entries when switching unilateral", () => {
    const bilateral = sets({ reps: [10, 8], weights: [50, 60] });
    const unilateral = convertEntries(bilateral, true);
    expect(unilateral).toEqual(sets({ reps: [10, null, 8, null], weights: [50, null, 60, null] }));
    expect(convertEntries(unilateral, false)).toEqual(bilateral);
  });

  it("rounds reps and time and ignores untracked metrics", () => {
    const start = sets({ reps: [null], weights: [null] });
    expect(withValue(start, "reps", 0, 7.5).reps).toEqual([8]);
    expect(withValue(start, "weights", 0, 7.5).weights).toEqual([7.5]);
    expect(withValue(start, "time", 0, 30)).toBe(start);
  });

  it("rounds weights to two decimals like the server", () => {
    const start = sets({ weights: [null] });
    expect(withValue(start, "weights", 0, 45.359237).weights).toEqual([45.36]);
    expect(withValue(start, "weights", 0, null).weights).toEqual([null]);
  });

  it("stores 0 apart from a value that wasn't entered", () => {
    const start = sets({ reps: [5], weights: [50] });
    expect(withValue(start, "reps", 0, 0).reps).toEqual([0]);
    expect(withValue(start, "reps", 0, null).reps).toEqual([null]);
    expect(isEntryEmpty(sets({ reps: [0], weights: [null] }), 0, false, 0)).toBe(false);
    expect(isEntryEmpty(sets({ reps: [null], weights: [null] }), 0, false, 0)).toBe(true);
  });

  it("knows a failed attempt by its 0 reps", () => {
    const entry = sets({ reps: [0, null, 1], weights: [100, 100, 100] });
    expect([0, 1, 2, 3].map((index) => isFailedAttempt(entry, index))).toEqual([true, false, false, false]);
    expect(isFailedAttempt(sets({ weights: [100] }), 0)).toBe(false);
  });

  it("starts the weight with the bodyweight only if it was entered", () => {
    expect(defaultWeight(true, 80)).toBe(80);
    expect(defaultWeight(true, 0)).toBeNull();
    expect(defaultWeight(false, 80)).toBeNull();
  });

  it("treats the unchanged bodyweight as not entered", () => {
    const entry = sets({ reps: [null], weights: [80] });
    expect(isEntryEmpty(entry, 0, true, 80)).toBe(true);
    expect(isEntryEmpty(entry, 0, false, 80)).toBe(false);
    expect(isEntryEmpty(sets({ reps: [1], weights: [80] }), 0, true, 80)).toBe(false);
  });

  it("knows the tracked metrics and the volume", () => {
    const entry = sets({ reps: [10, 5], weights: [50, 100] });
    expect(trackedMetrics(entry)).toEqual(["reps", "weights"]);
    expect(volume(entry)).toBe(1000);
    expect(volume(sets({ reps: [10] }))).toBe(0);
  });

  it("describes an entry in the units of the user", () => {
    const entry = { ...sets({ reps: [10, 9], weights: [50, 50] }), unilateral: true };
    expect(entryDescription(entry, 0, UnitSystem.metric, UnitSystem.metric)).toBe("R 10x, 50.0 kg");
    expect(entryDescription(entry, 1, UnitSystem.metric, UnitSystem.metric)).toBe("L 9x, 50.0 kg");
    const run = { ...sets({ time: [90], distance: [1500] }), unilateral: false };
    expect(entryDescription(run, 0, UnitSystem.metric, UnitSystem.metric)).toBe("1:30, 1.5 km");
  });

  it("describes an entered 0, and leaves out what wasn't entered", () => {
    const entry = { ...sets({ reps: [0, null, 5, null], weights: [100, 100, null, null] }), unilateral: false };
    const descriptions = [0, 1, 2, 3].map((index) => entryDescription(entry, index, UnitSystem.metric, UnitSystem.metric));
    expect(descriptions).toEqual(["0x, 100.0 kg", "100.0 kg", "5x", "–"]);
  });
});
