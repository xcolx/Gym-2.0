import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { personalRecordsAsOf } from "@/lib/domain/personal-record";
import type { UserSettingsValues } from "@/lib/repo/hooks";
import { makeExercise, makeWorkout, makeWorkoutExercise } from "@/test/fixtures";
import { UnitSystem } from "@/types/models";
import { PastWorkoutExerciseList } from "./PastWorkoutExerciseList";

const settings = { weightUnit: UnitSystem.metric, distanceUnit: UnitSystem.metric } as UserSettingsValues;
const bench = makeExercise({ name: "Bench Press" });

describe("PastWorkoutExerciseList", () => {
  it("marks the sets that were a record back then, also if they were beaten since", () => {
    const workout = makeWorkout({ date: new Date(2026, 9, 1) });
    const later = makeWorkout({ date: new Date(2026, 9, 8) });
    const sets = makeWorkoutExercise({ workoutId: workout.id, exerciseId: bench.id, reps: [1, 10, 5], weights: [100, 95, 60] });
    const beaten = makeWorkoutExercise({ workoutId: later.id, exerciseId: bench.id, reps: [10], weights: [120] });
    const records = personalRecordsAsOf(workout, bench, [
      { ...beaten, workout: later },
      { ...sets, workout },
    ]);

    render(
      <PastWorkoutExerciseList
        workout={{ ...workout, workoutExercises: [{ ...sets, exercise: bench }] }}
        records={new Map([[bench.id, records]])}
        settings={settings}
      />,
    );
    const row = (label: string) => screen.getByLabelText(label).parentElement?.textContent;
    expect(row("Personal record")).toBe("1x, 100.0 kg");
    expect(row("Highest estimated one-rep max")).toBe("10x, 95.0 kg");
  });
});
