import { describe, expect, it } from "vitest";

import { equipment, makeExercise, makeWorkoutWithExercises, muscleGroups } from "@/test/fixtures";
import { UnitSystem } from "@/types/models";
import { formatCount, formatCountOf, interestingFacts } from "./interesting-facts";

describe("interestingFacts", () => {
  const squat = makeExercise({ name: "Squat", muscleGroupId: 2, equipmentId: 1 });
  const pushUp = makeExercise({ name: "Push Up", muscleGroupId: 1, equipmentId: 2 });

  const workouts = [
    // Monday 6:30
    makeWorkoutWithExercises({ date: new Date(2026, 9, 5, 6, 30), duration: 200 }, [
      [squat, { reps: [10, 10], weights: [100, 100] }],
      [pushUp, { reps: [20], weights: [0] }],
    ]),
    // Monday 18:00
    makeWorkoutWithExercises({ date: new Date(2026, 9, 12, 18, 0), duration: 40 }, [[pushUp, { reps: [15], weights: [0] }]]),
  ];

  const facts = interestingFacts({
    workouts,
    equipment,
    muscleGroups,
    memberSince: new Date(2026, 8, 1),
    weightUnit: UnitSystem.metric,
    distanceUnit: UnitSystem.metric,
    now: new Date(2026, 9, 15),
    weekStartsOn: 1,
    locale: "en-US",
  });
  const fact = (title: string) => facts.find((f) => f.title === title)?.text;

  it("finds the bodyweight and leg exercises of a translated catalog", () => {
    const translated = <Item extends { name: string }>(items: Item[]) =>
      items.map((item) => ({ ...item, name: `${item.name} (de)`, englishName: item.name }));
    const german = interestingFacts({
      workouts,
      equipment: translated(equipment),
      muscleGroups: translated(muscleGroups),
      memberSince: new Date(2026, 8, 1),
      weightUnit: UnitSystem.metric,
      distanceUnit: UnitSystem.metric,
      now: new Date(2026, 9, 15),
      weekStartsOn: 1,
      locale: "en-US",
    });
    expect(german).toEqual(facts);
  });

  it("builds the facts the data allows", () => {
    expect(facts.map((f) => f.title)).toEqual([
      "Let's watch Tik Tok",
      "Stay in Bed",
      "Move your body",
      "Strong Legs",
      "Heavy Lifter",
      "Movie Night",
      "Favorite Day",
      "Early Bird",
      "Room to Grow",
      "Silver Medal",
      "Gold Medal",
    ]);
  });

  it("compares with the reference values", () => {
    expect(fact("Let's watch Tik Tok")).toContain("4 h 0 min");
    expect(fact("Let's watch Tik Tok")).toContain("about 337 TikTok videos");
    expect(fact("Move your body")).toContain("35 times");
    expect(fact("Strong Legs")).toContain("2.0k kg");
    expect(fact("Strong Legs")).toContain("0.3 elephants");
    expect(fact("Movie Night")).toContain("even longer than Titanic");
    expect(fact("Favorite Day")).toContain("Monday seems to be your favorite day");
    expect(fact("Favorite Day")).toContain("2 of your 2 workouts (100%)");
  });

  it("counts down the 3 most done exercises", () => {
    expect(fact("Gold Medal")).toBe(
      "Did you know that your number 1 most done exercise is Push Up? You did it in 2 of your 2 workouts (100%). A true favorite!",
    );
    expect(fact("Silver Medal")).toContain("number 2 most done exercise is Squat? You did it in 1 of your 2 workouts (50%).");

    const bench = makeExercise({ name: "Bench Press" });
    const row = makeExercise({ name: "Row" });
    const deadlift = makeExercise({ name: "Deadlift" });
    const more = interestingFacts({
      workouts: [
        ...workouts,
        makeWorkoutWithExercises({ date: new Date(2026, 9, 13, 12, 0), duration: 30 }, [
          [row, { reps: [5], weights: [50] }],
          [deadlift, { reps: [5], weights: [80] }],
          [bench, { reps: [5], weights: [60] }],
        ]),
      ],
      equipment,
      muscleGroups,
      memberSince: null,
      weightUnit: UnitSystem.metric,
      distanceUnit: UnitSystem.metric,
      locale: "en-US",
    });
    const medals = more.filter((f) => f.title.endsWith("Medal"));
    // a countdown, a tie decided by the name
    expect(medals.map((f) => f.title)).toEqual(["Bronze Medal", "Silver Medal", "Gold Medal"]);
    expect(medals[0].text).toContain("number 3 most done exercise is Deadlift? You did it in 1 of your 3 workouts (33%).");
    expect(medals[1].text).toContain("is Bench Press?");
    expect(medals[2].text).toContain("is Push Up?");
  });

  it("leaves out the facts without data and encourages to track it", () => {
    expect(fact("Marathon")).toBeUndefined();
    const empty = interestingFacts({
      workouts: [],
      equipment,
      muscleGroups,
      memberSince: null,
      weightUnit: UnitSystem.metric,
      distanceUnit: UnitSystem.metric,
      locale: "en-US",
    });
    expect(empty.map((f) => f.title)).toEqual(["Let's watch Tik Tok", "Stay in Bed", "Move your body", "Strong Legs"]);
    expect(empty[2].text).toContain("You haven't moved your own bodyweight yet");
  });

  it("formats counts", () => {
    expect(formatCount(0.44)).toBe("0.4");
    expect(formatCount(2)).toBe("2");
    expect(formatCount(1234.4, "en-US")).toBe("1,234");
    expect(formatCount(Infinity)).toBe("0");
    expect(formatCountOf(1, "elephant", "elephants")).toBe("1 elephant");
    expect(formatCountOf(2.5, "elephant", "elephants")).toBe("2.5 elephants");
  });
});
