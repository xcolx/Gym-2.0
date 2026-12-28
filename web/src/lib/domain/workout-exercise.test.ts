import { describe, expect, it } from "vitest";

import { makeExercise } from "@/test/fixtures";
import { UnitSystem } from "@/types/models";
import {
  appendEntry,
  convertEntries,
  copiedSets,
  defaultWeight,
  entryCount,
  entryDescription,
  hasEnteredValues,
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
    expect(startSets(exercise, false, 80, 3).weights).toEqual([80, 80, 80]);
    expect(entryCount(startSets(exercise, true, null, 3))).toBe(6);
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

  it("copies the sets of a past workout", () => {
    const past = { ...sets({ reps: [10, 8, 6], weights: [50, 60, 70] }), unilateral: false };
    expect(copiedSets(sets({ reps: [12], weights: [null] }), past, null)).toEqual({ ...past });
    // fewer sets than now
    const fewer = { ...sets({ reps: [5], weights: [80] }), unilateral: false };
    expect(copiedSets(sets({ reps: [1, 2], weights: [3, 4] }), fewer, null)).toEqual(fewer);
    // at least one set
    const none = { ...sets({ reps: [], weights: [] }), unilateral: false };
    expect(copiedSets(sets({ reps: [1], weights: [2] }), none, null)).toEqual({ ...sets({ reps: [null], weights: [null] }), unilateral: false });
  });

  it("copies unilateral from the past workout", () => {
    const start = sets({ reps: [null], weights: [null] });
    const unilateral = { ...sets({ reps: [10, 9], weights: [20, 20] }), unilateral: true };
    expect(copiedSets(start, unilateral, null)).toEqual(unilateral);
    // an odd count is filled up to whole sets
    expect(copiedSets(sets({ reps: [null] }), { ...sets({ reps: [10, 9, 8] }), unilateral: true }, null)).toEqual({
      ...sets({ reps: [10, 9, 8, null] }),
      unilateral: true,
    });
    expect(copiedSets(sets({ reps: [1, 2] }), { ...sets({ reps: [10] }), unilateral: false }, null).unilateral).toBe(false);
  });

  it("copies only the metrics tracked now", () => {
    const past = { ...sets({ reps: [8, 6], time: [30, 30] }), unilateral: false };
    // not tracked then: the weight starts with the bodyweight like a new set
    expect(copiedSets(sets({ reps: [null], weights: [80] }), past, 80)).toEqual({
      ...sets({ reps: [8, 6], weights: [80, 80] }),
      unilateral: false,
    });
  });

  it("knows whether values were entered", () => {
    expect(hasEnteredValues(sets({ reps: [null, null], weights: [80, 80] }), true, 80)).toBe(false);
    expect(hasEnteredValues(sets({ reps: [null, 0], weights: [80, 80] }), true, 80)).toBe(true);
    expect(hasEnteredValues(sets({ reps: [null], weights: [50] }), false, 80)).toBe(true);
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
