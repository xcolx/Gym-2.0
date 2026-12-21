import { afterEach, describe, expect, it } from "vitest";

import { setAppLanguageForTesting } from "@/lib/i18n";
import { makeExercise, makeWorkoutWithExercises, reference } from "@/test/fixtures";
import { UnitSystem } from "@/types/models";
import { earlierExercisesText, sharedPrimaryMuscleIds, workoutRecapContent } from "./workout-recap";

const metric = { weightUnit: UnitSystem.metric, distanceUnit: UnitSystem.metric };

afterEach(() => setAppLanguageForTesting(null));

describe("sharedPrimaryMuscleIds (WorkoutRecapContent.sharedPrimaryMuscleIds)", () => {
  it("gives the primary muscles of the focused exercise in the exercises before it", () => {
    expect(sharedPrimaryMuscleIds([[1, 2], [4], [2, 3, 1], [1, 3], [1]], 3)).toEqual([[1], [], [1, 3]]);
  });

  it("has no exercise before the first one", () => {
    expect(sharedPrimaryMuscleIds([[1], [1]], 0)).toEqual([]);
    expect(sharedPrimaryMuscleIds([[1]], 3)).toEqual([]);
  });
});

describe("earlierExercisesText (WorkoutRecapContent.earlierExercisesText)", () => {
  it("describes how many exercises before trained the same muscles", () => {
    expect(earlierExercisesText(0, 0)).toBeNull();
    expect(earlierExercisesText(0, 1)).toBe("The exercise before trained other muscles");
    expect(earlierExercisesText(1, 1)).toBe("The exercise before trained the same muscles");
    expect(earlierExercisesText(0, 4)).toBe("None of the 4 exercises before trained the same muscles");
    expect(earlierExercisesText(4, 4)).toBe("All 4 exercises before trained the same muscles");
    expect(earlierExercisesText(3, 5)).toBe("3 of the 5 exercises before trained the same muscles");
  });

  it("is translated, with the verb agreeing with the count in German", () => {
    setAppLanguageForTesting("de");
    expect(earlierExercisesText(0, 1)).toBe("Die Übung davor hat andere Muskeln trainiert");
    expect(earlierExercisesText(1, 1)).toBe("Die Übung davor hat dieselben Muskeln trainiert");
    expect(earlierExercisesText(0, 4)).toBe("Keine der 4 Übungen davor hat dieselben Muskeln trainiert");
    expect(earlierExercisesText(4, 4)).toBe("Alle 4 Übungen davor haben dieselben Muskeln trainiert");
    expect(earlierExercisesText(1, 5)).toBe("Dieselben Muskeln trainiert: 1 von 5 Übungen davor");
  });
});

describe("workoutRecapContent (WorkoutRecapContent)", () => {
  it("recaps the workout from the focused exercise", () => {
    const bench = makeExercise({ name: "Bench Press", primaryMuscleIds: [1], secondaryMuscleIds: [2] });
    const squat = makeExercise({ name: "Squat", primaryMuscleIds: [4] });
    const flys = makeExercise({ name: "Flys", primaryMuscleIds: [1, 3] });
    const workout = makeWorkoutWithExercises(
      { name: "Push", date: new Date(2026, 9, 12, 18, 30), duration: 75, notes: "  Sick the week before \n" },
      [
        [bench, { reps: [10, 8], weights: [60, 60] }],
        [squat, { reps: [5], weights: [100] }],
        [flys, { reps: [12], weights: [20] }],
      ],
    );

    const content = workoutRecapContent(workout, workout.workoutExercises[2].id, reference, metric, "en-GB");
    expect(content.name).toBe("Push");
    expect(content.date).toMatch(/^Mon,? 12 Oct 2026$/);
    expect(content.duration).toBe("1 h 15 min");
    expect(content.notes).toBe("Sick the week before");
    expect(content.position).toBe("Exercise 3 of 3");
    expect(content.earlierExercises).toBe("1 of the 2 exercises before trained the same muscles");
    expect(content.exercises).toEqual([
      { number: 1, name: "Bench Press", verified: false, sets: ["10x, 60.0 kg", "8x, 60.0 kg"], isFocused: false, sharedMuscles: ["Chest"] },
      { number: 2, name: "Squat", verified: false, sets: ["5x, 100.0 kg"], isFocused: false, sharedMuscles: [] },
      { number: 3, name: "Flys", verified: false, sets: ["12x, 20.0 kg"], isFocused: true, sharedMuscles: [] },
    ]);
  });

  it("has no notes and no comparison for an exercise without muscles", () => {
    const workout = makeWorkoutWithExercises({ notes: " " }, [
      [makeExercise({ name: "First", primaryMuscleIds: [1] }), { reps: [10] }],
      [makeExercise({ name: "Custom", primaryMuscleIds: [] }), { reps: [10] }],
    ]);

    const content = workoutRecapContent(workout, workout.workoutExercises[1].id, reference, metric, "en-GB");
    expect(content.notes).toBeNull();
    expect(content.position).toBe("Exercise 2 of 2");
    expect(content.earlierExercises).toBeNull();
  });

  it("names the position and the date in the language of the app", () => {
    setAppLanguageForTesting("de");
    const workout = makeWorkoutWithExercises({ date: new Date(2026, 9, 12, 18, 30) }, [
      [makeExercise({ name: "Bench Press", primaryMuscleIds: [1] }), { reps: [10] }],
      [makeExercise({ name: "Flys", primaryMuscleIds: [1] }), { reps: [10] }],
    ]);

    const content = workoutRecapContent(workout, workout.workoutExercises[1].id, reference, metric, "de-CH");
    expect(content.position).toBe("Übung 2 von 2");
    expect(content.earlierExercises).toBe("Die Übung davor hat dieselben Muskeln trainiert");
    expect(content.date).toMatch(/^Mo\.?,? 12\.? Okt\.? 2026$/);
  });
});
