import { describe, expect, it } from "vitest";

import { makeExercise, makeWorkoutExercise } from "@/test/fixtures";
import { UnitSystem, type WorkoutExercise } from "@/types/models";
import {
  beatsRecords,
  estimatedOneRepMax,
  formatRecord,
  personalRecords,
  personalRecordsAsOf,
  recordOfEntry,
  recordOrder,
  type SetRecordValues,
} from "./personal-record";

const metric = { weightUnit: UnitSystem.metric, distanceUnit: UnitSystem.metric };
const tracksNothing = { tracksReps: false, tracksWeights: false, tracksTime: false, tracksIntensity: false, tracksDistance: false };

const bench = makeExercise({ name: "Bench Press" });
const plank = makeExercise({ name: "Plank", ...tracksNothing, tracksWeights: true, tracksTime: true });
const run = makeExercise({ name: "Run", ...tracksNothing, tracksTime: true, tracksDistance: true });
const burpees = makeExercise({ name: "Burpees", ...tracksNothing, tracksReps: true, tracksTime: true });
const bike = makeExercise({ name: "Bike", ...tracksNothing, tracksTime: true, tracksIntensity: true });

const values = (overrides: Partial<SetRecordValues>): SetRecordValues => ({
  reps: null,
  weights: null,
  time: null,
  intensity: null,
  distance: null,
  ...overrides,
});

/** The workout exercises with ids, the newest first */
const history = (...sets: Partial<WorkoutExercise>[]) =>
  sets.map((set, index) => makeWorkoutExercise({ id: `we${index}`, reps: null, weights: null, ...set }));

const recordAt = (records: ReturnType<typeof personalRecords>["best"]) => records && [records.workoutExerciseId, records.index];

describe("recordOrder", () => {
  it("puts the time first if it's the effort, last if it's what the set cost", () => {
    expect(recordOrder(plank).map((key) => key.metric)).toEqual(["time", "weights"]);
    expect(recordOrder(bench).map((key) => key.metric)).toEqual(["weights", "reps"]);
    expect(recordOrder(run)).toEqual([
      { metric: "distance", higherIsBetter: true },
      { metric: "time", higherIsBetter: false },
    ]);
    expect(recordOrder(burpees).map((key) => key.metric)).toEqual(["reps", "time"]);
    expect(recordOrder(bike).map((key) => key.metric)).toEqual(["time", "intensity"]);
  });
});

describe("personalRecords", () => {
  it("finds the longest plank, not the first one with the same bodyweight", () => {
    // 18.11., 13.11. and 11.11. of the bug report
    const plankHistory = history(
      { weights: [82.3, 82.3], time: [60, 35] },
      { weights: [82.3], time: [60] },
      { weights: [82.3, 82.3], time: [40, 40] },
    );
    const records = personalRecords(plank, plankHistory);
    expect(recordAt(records.best)).toEqual(["we1", 0]);
    expect(records.oneRepMax).toBeNull();
  });

  it("doesn't count more bodyweight as a longer plank", () => {
    const records = personalRecords(plank, history({ weights: [84], time: [59] }, { weights: [82.3], time: [60] }));
    expect(recordAt(records.best)).toEqual(["we1", 0]);
    // the weight breaks a tie
    expect(recordAt(personalRecords(plank, history({ weights: [84], time: [60] }, { weights: [82.3], time: [60] })).best)).toEqual(["we0", 0]);
  });

  it("finds the heaviest weight with the most reps, and the highest estimated one-rep max", () => {
    const records = personalRecords(bench, history({ reps: [10], weights: [95] }, { reps: [1, 1], weights: [100, 100] }));
    // the first single with 100 kg
    expect(recordAt(records.best)).toEqual(["we1", 0]);
    // 95 × (1 + 10 / 30)
    expect(recordAt(records.oneRepMax)).toEqual(["we0", 0]);
    expect(records.oneRepMax?.oneRepMax).toBeCloseTo(126.67, 2);

    const moreReps = personalRecords(bench, history({ reps: [6], weights: [100] }, { reps: [5], weights: [100] }));
    expect(recordAt(moreReps.best)).toEqual(["we0", 0]);
    expect(recordAt(moreReps.oneRepMax)).toEqual(["we0", 0]);
  });

  it("holds the record with the first of equal sets", () => {
    const records = personalRecords(bench, history({ reps: [5], weights: [100] }, { reps: [3, 5], weights: [100, 100] }));
    expect(recordAt(records.best)).toEqual(["we1", 1]);
    expect(recordAt(records.oneRepMax)).toEqual(["we1", 1]);
  });

  it("doesn't count a failed attempt, but a set whose reps weren't entered", () => {
    expect(recordAt(personalRecords(bench, history({ reps: [5, 0], weights: [100, 120] })).best)).toEqual(["we0", 0]);
    expect(personalRecords(bench, history({ reps: [0], weights: [120] }))).toEqual({ best: null, oneRepMax: null });
    const notEntered = personalRecords(bench, history({ reps: [5, null], weights: [100, 120] }));
    expect(recordAt(notEntered.best)).toEqual(["we0", 1]);
    // no one-rep max without reps
    expect(recordAt(notEntered.oneRepMax)).toEqual(["we0", 0]);
  });

  it("ranks by reps if no weight was entered", () => {
    expect(recordAt(personalRecords(bench, history({ reps: [12, 15], weights: [null, null] })).best)).toEqual(["we0", 1]);
    expect(personalRecords(bench, history({ reps: [12], weights: [null] })).oneRepMax).toBeNull();
  });

  it("averages the right and the left side of a unilateral set", () => {
    const records = personalRecords(
      bench,
      history(
        { unilateral: true, reps: [10, 8, 12, 6], weights: [20, 20, 20, 20] },
        { unilateral: true, reps: [9, 9], weights: [20, 20] },
      ),
    );
    // 9 reps on average, all three times: the first one holds it
    expect(records.best).toMatchObject({ workoutExerciseId: "we1", index: 0, entries: 2, values: { reps: 9, weights: 20 } });

    const sides = personalRecords(bench, history({ unilateral: true, reps: [10, 8, 10, 9], weights: [20, 20, 20, 22.5] }));
    expect(sides.best).toMatchObject({ index: 2, values: { reps: 9.5, weights: 21.25 } });
  });

  it("takes the side with a value of a unilateral set, and a failed attempt only on both sides", () => {
    const records = personalRecords(bench, history({ unilateral: true, reps: [8, null, 0, 0, 10, 0], weights: [20, null, 30, 30, 25, 25] }));
    // 8 reps on the right only, both sides failed with 30 kg, 5 reps on average with 25 kg
    expect(records.best).toMatchObject({ index: 4, values: { reps: 5, weights: 25 } });
    expect(records.oneRepMax).toMatchObject({ index: 4 });
    const oneSide = personalRecords(bench, history({ unilateral: true, reps: [8, null], weights: [20, null] }));
    expect(oneSide.best).toMatchObject({ index: 0, entries: 2, values: { reps: 8, weights: 20 } });
  });

  it("finds the longest distance, then the fastest time", () => {
    const records = (...sets: Partial<WorkoutExercise>[]) => recordAt(personalRecords(run, history(...sets)).best);
    expect(records({ distance: [5000], time: [1440] }, { distance: [5000], time: [1500] })).toEqual(["we0", 0]);
    expect(records({ distance: [5000], time: [1440] }, { distance: [5100], time: [2100] })).toEqual(["we1", 0]);
    // a time without distance is no record
    expect(records({ distance: [null], time: [600] })).toBeNull();
    // a distance without time beats nothing with the same distance
    expect(records({ distance: [5000], time: [null] }, { distance: [5000], time: [1500] })).toEqual(["we1", 0]);
  });

  it("finds the most reps, then the shortest time", () => {
    const records = (...sets: Partial<WorkoutExercise>[]) => recordAt(personalRecords(burpees, history(...sets)).best);
    expect(records({ reps: [20], time: [55] }, { reps: [20], time: [60] })).toEqual(["we0", 0]);
    expect(records({ reps: [20], time: [55] }, { reps: [21], time: [70] })).toEqual(["we1", 0]);
  });

  it("breaks ties with the intensity", () => {
    const records = personalRecords(bike, history({ time: [600], intensity: [8] }, { time: [600], intensity: [6] }));
    expect(recordAt(records.best)).toEqual(["we0", 0]);
  });
});

describe("estimatedOneRepMax", () => {
  it("is the weight of a single and caps long sets at 12 reps", () => {
    expect(estimatedOneRepMax(values({ reps: 1, weights: 100 }))).toBe(100);
    expect(estimatedOneRepMax(values({ reps: 5, weights: 100 }))).toBeCloseTo(116.67, 2);
    expect(estimatedOneRepMax(values({ reps: 50, weights: 20 }))).toBeCloseTo(28, 5);
    expect(estimatedOneRepMax(values({ reps: 50, weights: 20 }))).toBe(estimatedOneRepMax(values({ reps: 12, weights: 20 })));
    expect(estimatedOneRepMax(values({ reps: null, weights: 20 }))).toBeNull();
    expect(estimatedOneRepMax(values({ reps: 5, weights: 0 }))).toBeNull();
  });

  it("ranks capped sets by their reps", () => {
    const records = personalRecords(bench, history({ reps: [30], weights: [20] }, { reps: [20], weights: [20] }));
    expect(recordAt(records.oneRepMax)).toEqual(["we0", 0]);
  });
});

describe("personalRecordsAsOf", () => {
  const workout = (id: string, day: number) => ({ id, date: new Date(2026, 9, day) });
  const first = { ...makeWorkoutExercise({ id: "first", reps: [5], weights: [80] }), workout: workout("w1", 1) };
  const second = { ...makeWorkoutExercise({ id: "second", reps: [1, 12], weights: [90, 85] }), workout: workout("w2", 2) };
  const worse = { ...makeWorkoutExercise({ id: "worse", reps: [5], weights: [70] }), workout: workout("w3", 3) };
  const latest = { ...makeWorkoutExercise({ id: "latest", reps: [8], weights: [100] }), workout: workout("w4", 4) };
  // in any order
  const all = [worse, latest, first, second];
  const asOf = ({ workout }: typeof first, entries = all) => {
    const records = personalRecordsAsOf(workout, bench, entries);
    return [recordAt(records.best), recordAt(records.oneRepMax)];
  };

  it("gives the records back then, also if they were beaten since", () => {
    expect(asOf(first)).toEqual([["first", 0], ["first", 0]]);
    expect(asOf(second)).toEqual([["second", 0], ["second", 1]]);
    expect(asOf(latest)).toEqual([["latest", 0], ["latest", 0]]);
  });

  it("stays with the earlier workout if the workout beat nothing", () => {
    expect(asOf(worse)).toEqual([["second", 0], ["second", 1]]);
  });

  it("holds the record with the first of equal sets of an exercise done twice in the workout", () => {
    const again = { ...first, id: "again", index: 1 };
    expect(asOf(first, [first, again])).toEqual([["first", 0], ["first", 0]]);
    expect(asOf(first, [again, first])).toEqual([["first", 0], ["first", 0]]);
  });
});

describe("recordOfEntry", () => {
  it("finds the record of an entry, the personal record if the set holds both", () => {
    const records = personalRecords(bench, history({ reps: [1, 12, 3], weights: [90, 85, 50] }));
    expect(recordOfEntry(records, "we0", 0)).toEqual({ kind: "record", isFirst: true });
    expect(recordOfEntry(records, "we0", 1)).toEqual({ kind: "oneRepMax", isFirst: true });
    expect(recordOfEntry(records, "we0", 2)).toBeNull();
    expect(recordOfEntry(records, "other", 0)).toBeNull();
    expect(recordOfEntry(null, "we0", 0)).toBeNull();

    const both = personalRecords(bench, history({ unilateral: true, reps: [8, 8], weights: [20, 20] }));
    expect(recordOfEntry(both, "we0", 0)).toEqual({ kind: "record", isFirst: true });
    expect(recordOfEntry(both, "we0", 1)).toEqual({ kind: "record", isFirst: false });
  });
});

describe("beatsRecords", () => {
  const before = personalRecords(bench, history({ reps: [5], weights: [100] }));

  it("is beaten by a better set or a higher estimated one-rep max", () => {
    expect(beatsRecords(bench, personalRecords(bench, history({ reps: [6], weights: [100] })), before)).toBe(true);
    // fewer reps with more weight, but more reps with less weight: 95 × 8 is 120.3 against 116.7
    expect(beatsRecords(bench, personalRecords(bench, history({ reps: [8], weights: [95] })), before)).toBe(true);
    expect(beatsRecords(bench, personalRecords(bench, history({ reps: [5], weights: [100] })), before)).toBe(false);
    expect(beatsRecords(bench, personalRecords(bench, history({ reps: [5], weights: [90] })), before)).toBe(false);
  });

  it("needs a record to beat", () => {
    const records = personalRecords(bench, history({ reps: [5], weights: [100] }));
    expect(beatsRecords(bench, records, { best: null, oneRepMax: null })).toBe(false);
  });
});

describe("formatRecord", () => {
  it("shows the entered values like the set table", () => {
    // 21.25 rounds to the even digit like everywhere (printf)
    expect(formatRecord(values({ reps: 10, weights: 100 }), metric)).toBe("10x 100.0 kg");
    expect(formatRecord(values({ weights: 100 }), metric)).toBe("100.0 kg");
    expect(formatRecord(values({ reps: 9.5, weights: 21.25 }), metric)).toBe("9.5x 21.2 kg");
    expect(formatRecord(values({ weights: 82.3, time: 60 }), metric)).toBe("82.3 kg, 1:00");
    expect(formatRecord(values({ time: 1440, distance: 5000 }), metric)).toBe("24:00, 5 km");
    expect(formatRecord(values({ reps: 20 }), metric)).toBe("20x");
    expect(formatRecord(values({ time: 600, intensity: 7.5 }), metric)).toBe("10:00, lvl 7.5");
    expect(formatRecord(values({}), metric)).toBe("–");
  });
});
