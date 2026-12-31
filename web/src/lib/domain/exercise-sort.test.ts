import { describe, expect, it } from "vitest";

import { exerciseSections, isExerciseSort, performedCounts, performedCountText, type ExerciseSort } from "./exercise-sort";

interface Item {
  name: string;
  equipmentId: number;
  count: number;
  verified: boolean;
  like?: boolean | null;
}

const equipment = new Map([
  [1, "Barbell"],
  [2, "Dumbbell"],
]);

// by name, like useExercises()
const exercises: Item[] = [
  { name: "Bench Press", equipmentId: 1, count: 3, verified: true, like: true },
  { name: "Curl", equipmentId: 2, count: 0, verified: false, like: false },
  { name: "Deadlift", equipmentId: 1, count: 7, verified: true },
  { name: "Mystery", equipmentId: 99, count: 3, verified: false, like: null },
  { name: "Squat", equipmentId: 1, count: 0, verified: true, like: true },
];

const sections = (sort: ExerciseSort, items: Item[] = exercises, searching = false) =>
  exerciseSections(items, sort, {
    searching,
    equipmentName: (id) => equipment.get(id),
    performedCount: (exercise) => exercise.count,
    like: (exercise) => exercise.like,
  }).map((section) => [section.title, section.exercises.map((exercise) => exercise.name)]);

describe("exerciseSections", () => {
  it("splits by letter when sorted by name", () => {
    expect(sections("name").map(([title]) => title)).toEqual(["B", "C", "D", "M", "S"]);
  });

  it("keeps the order of the match in one section when searching by name", () => {
    const ranked = [exercises[4], exercises[0]];
    expect(sections("name", ranked, true)).toEqual([["", ["Squat", "Bench Press"]]]);
    expect(sections("name", [], true)).toEqual([]);
  });

  it("groups by equipment in alphabetical order, unknown equipment last", () => {
    expect(sections("equipment")).toEqual([
      ["Barbell", ["Bench Press", "Deadlift", "Squat"]],
      ["Dumbbell", ["Curl"]],
      ["Other", ["Mystery"]],
    ]);
  });

  it("puts the most performed first, equal counts in the given order, never performed last", () => {
    expect(sections("performed")).toEqual([
      ["Performed", ["Deadlift", "Bench Press", "Mystery"]],
      ["Never performed", ["Curl", "Squat"]],
    ]);
  });

  it("splits into liked, neutral and disliked, leaving out empty sections", () => {
    expect(sections("like")).toEqual([
      ["Liked", ["Bench Press", "Squat"]],
      ["Neutral", ["Deadlift", "Mystery"]],
      ["Disliked", ["Curl"]],
    ]);
    expect(sections("like", [exercises[2]])).toEqual([["Neutral", ["Deadlift"]]]);
  });

  it("puts the custom exercises before the verified ones, leaving out empty sections", () => {
    expect(sections("verified")).toEqual([
      ["Custom exercises", ["Curl", "Mystery"]],
      ["Verified", ["Bench Press", "Deadlift", "Squat"]],
    ]);
    expect(sections("verified", [exercises[2]])).toEqual([["Verified", ["Deadlift"]]]);
  });
});

describe("helpers", () => {
  it("counts the workout exercises per exercise, ignoring deleted exercises", () => {
    expect(performedCounts(["a", "b", "a", null])).toEqual(new Map([["a", 2], ["b", 1]]));
  });

  it("formats the count", () => {
    expect(performedCountText(0)).toBe("");
    expect(performedCountText(12)).toBe("12×");
  });

  it("checks stored sorts", () => {
    expect(isExerciseSort("like")).toBe(true);
    expect(isExerciseSort("random")).toBe(false);
  });
});
