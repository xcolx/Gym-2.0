import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { personalRecords } from "@/lib/domain/personal-record";
import type { HistoryEntry } from "@/lib/domain/stats-screens";
import { makeExercise, makeWorkoutExercise } from "@/test/fixtures";
import { UnitSystem, type WorkoutExercise } from "@/types/models";
import { ExerciseHistoryCard } from "./ExerciseHistoryCard";

const units = { weightUnit: UnitSystem.metric, distanceUnit: UnitSystem.metric };
const bench = makeExercise({ name: "Bench Press" });

/** The newest first, one workout a day back from 18 November 2026 */
const history = (...sets: Partial<WorkoutExercise>[]): HistoryEntry[] =>
  sets.map((set, index) => ({
    ...makeWorkoutExercise({ id: `we${index}`, ...set }),
    workout: { id: `w${index}`, name: "Push", date: new Date(2026, 10, 18 - index) },
  }));

const trophyRow = (label: string) => screen.getByLabelText(label).parentElement?.textContent;

describe("ExerciseHistoryCard", () => {
  it("shows the personal record in the app color and the highest estimated one-rep max in silver", () => {
    const entries = history({ reps: [10], weights: [95] }, { reps: [1], weights: [100] });
    render(<ExerciseHistoryCard history={entries} records={personalRecords(bench, entries)} units={units} />);
    expect(trophyRow("Personal record")).toBe("1x, 100.0 kg");
    expect(trophyRow("Highest estimated one-rep max")).toBe("10x, 95.0 kg");
    expect(screen.getByLabelText("Highest estimated one-rep max").getAttribute("class")).toContain("text-silver");
  });

  it("shows one trophy if the same set holds both records", () => {
    const entries = history({ reps: [5, 3], weights: [100, 100] });
    render(<ExerciseHistoryCard history={entries} records={personalRecords(bench, entries)} units={units} />);
    expect(trophyRow("Personal record")).toBe("5x, 100.0 kg");
    expect(screen.queryByLabelText("Highest estimated one-rep max")).toBeNull();
  });

  it("puts the trophy of a unilateral set on its right side and highlights both", () => {
    const entries = history({ unilateral: true, reps: [8, 8, 10, 9], weights: [20, 20, 20, 20] });
    render(<ExerciseHistoryCard history={entries} records={personalRecords(bench, entries)} units={units} />);
    expect(screen.getAllByLabelText("Personal record")).toHaveLength(1);
    expect(trophyRow("Personal record")).toBe("R 10x, 20.0 kg");
    expect(screen.getByText("L 9x, 20.0 kg").className).toContain("text-app");
    expect(screen.getByText("L 8x, 20.0 kg").className).not.toContain("text-app");
  });
});
