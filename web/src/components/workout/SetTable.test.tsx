import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { makeWorkoutExercise } from "@/test/fixtures";
import { UnitSystem } from "@/types/models";
import type { SetActions } from "./set-actions";
import { SetTable } from "./SetTable";
import { setPlateCalculatorShown } from "./plate-calculator-store";

const settings = vi.hoisted(() => ({ current: { weightUnit: 0, distanceUnit: 0 } }));
const barbell = vi.hoisted(() => ({ current: false }));
vi.mock("@/lib/repo/hooks", () => ({
  useUserSettings: () => settings.current,
  useUsesBarbell: () => barbell.current,
  // the default set, the Olympic men's barbell
  useCurrentPlateSet: () => null,
}));

function fakeActions(): SetActions {
  return { addSet: vi.fn(), removeLastSet: vi.fn(), setValue: vi.fn(), setUnilateral: vi.fn() };
}

let actions: SetActions;

beforeEach(() => {
  settings.current = { weightUnit: UnitSystem.metric, distanceUnit: UnitSystem.metric };
  barbell.current = false;
  setPlateCalculatorShown(false);
  actions = fakeActions();
});

describe("SetTable", () => {
  it("shows a row per set with the stored values", () => {
    const workoutExercise = makeWorkoutExercise({ reps: [10, 8], weights: [60, 62.5] });

    render(<SetTable workoutExercise={workoutExercise} actions={actions} />);

    expect(screen.getByText("Reps")).toBeTruthy();
    expect(screen.getByText("kg")).toBeTruthy();
    expect((screen.getByLabelText("Reps of set 1") as HTMLInputElement).value).toBe("10");
    expect((screen.getByLabelText("kg of set 2") as HTMLInputElement).value).toBe("62.5");
  });

  it("stores valid values in kilograms and reverts invalid ones", async () => {
    settings.current = { weightUnit: UnitSystem.imperial, distanceUnit: UnitSystem.imperial };
    const workoutExercise = makeWorkoutExercise({ reps: [10], weights: [null] });
    render(<SetTable workoutExercise={workoutExercise} actions={actions} />);
    const user = userEvent.setup();

    await user.type(screen.getByLabelText("lbs of set 1"), "100");
    const [, metric, entryIndex, kilograms] = vi.mocked(actions.setValue).mock.lastCall!;
    expect([metric, entryIndex]).toEqual(["weights", 0]);
    expect(kilograms).toBeCloseTo(45.359237, 6);

    // Reps are whole numbers, the point is refused and the field keeps the stored value
    const reps = screen.getByLabelText("Reps of set 1") as HTMLInputElement;
    await user.click(reps);
    await user.type(reps, ".");
    expect(reps.value).toBe("10");
    expect(vi.mocked(actions.setValue).mock.calls.every(([, field]) => field !== "reps")).toBe(true);
  });

  it("shows 0 but nothing for a value that wasn't entered", () => {
    const workoutExercise = makeWorkoutExercise({ reps: [0, null], weights: [100, null] });
    render(<SetTable workoutExercise={workoutExercise} actions={actions} />);

    expect((screen.getByLabelText("Reps of set 1") as HTMLInputElement).value).toBe("0");
    expect((screen.getByLabelText("Reps of set 2") as HTMLInputElement).value).toBe("");
    expect((screen.getByLabelText("kg of set 2") as HTMLInputElement).value).toBe("");
  });

  it("stores an entered 0 and removes the value of an emptied field", async () => {
    const workoutExercise = makeWorkoutExercise({ reps: [null, 5], weights: [100, 100] });
    render(<SetTable workoutExercise={workoutExercise} actions={actions} />);
    const user = userEvent.setup();

    await user.type(screen.getByLabelText("Reps of set 1"), "0");
    expect(actions.setValue).toHaveBeenLastCalledWith(workoutExercise.id, "reps", 0, 0);
    await user.clear(screen.getByLabelText("Reps of set 2"));
    expect(actions.setValue).toHaveBeenLastCalledWith(workoutExercise.id, "reps", 1, null);
  });

  it("formats the value once the field is left", async () => {
    const workoutExercise = makeWorkoutExercise({ reps: null, weights: null, time: [null] });
    const { rerender } = render(<SetTable workoutExercise={workoutExercise} actions={actions} />);
    const user = userEvent.setup();
    const time = screen.getByLabelText("Time of set 1") as HTMLInputElement;

    await user.type(time, "90");
    expect(actions.setValue).toHaveBeenLastCalledWith(workoutExercise.id, "time", 0, 90);
    expect(time.value).toBe("90");

    rerender(<SetTable workoutExercise={{ ...workoutExercise, time: [90] }} actions={actions} />);
    await user.keyboard("{Enter}");
    expect(time.value).toBe("1:30");
  });

  it("labels the sides of unilateral sets", () => {
    const workoutExercise = makeWorkoutExercise({ unilateral: true, reps: [10, 9], weights: [20, 20] });

    render(<SetTable workoutExercise={workoutExercise} actions={actions} />);

    expect(screen.getByLabelText("Reps of set 1, right")).toBeTruthy();
    expect(screen.getByLabelText("Reps of set 1, left")).toBeTruthy();
  });

  it("changes the sign of the intensity with the accessory button", async () => {
    const workoutExercise = makeWorkoutExercise({ reps: null, weights: null, intensity: [2.5] });
    render(<SetTable workoutExercise={workoutExercise} actions={actions} />);
    const user = userEvent.setup();

    await user.click(screen.getByLabelText("Level of set 1"));
    await user.click(screen.getByRole("button", { name: "Change the sign" }));

    expect(actions.setValue).toHaveBeenLastCalledWith(workoutExercise.id, "intensity", 0, -2.5);
  });

  it("shows the plates of a barbell weight on request and takes the closest weight", async () => {
    barbell.current = true;
    const workoutExercise = makeWorkoutExercise({ reps: [5], weights: [102.5] });
    render(<SetTable workoutExercise={workoutExercise} actions={actions} stopwatchWorkoutId="workout" />);
    const user = userEvent.setup();

    await user.click(screen.getByLabelText("kg of set 1"));
    expect(screen.queryByRole("region", { name: "Plate calculator" })).toBeNull();
    await user.click(screen.getByRole("button", { name: "Plates" }));

    expect(screen.getByRole("img", { name: "On each side: 25 kg, 15 kg, 1 kg" })).toBeTruthy();
    expect(screen.getByText("102.5 kg can't be loaded, the closest is 102 kg.")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Use 102" }));
    expect(actions.setValue).toHaveBeenLastCalledWith(workoutExercise.id, "weights", 0, 102);
    expect(document.activeElement).toBe(screen.getByLabelText("kg of set 1"));

    await user.click(screen.getByRole("button", { name: "Hide plates" }));
    expect(screen.queryByRole("region", { name: "Plate calculator" })).toBeNull();
  });

  it("has no plate calculator for other equipment or outside of the workout in progress", async () => {
    const workoutExercise = makeWorkoutExercise({ reps: [5], weights: [100] });
    const { rerender } = render(<SetTable workoutExercise={workoutExercise} actions={actions} stopwatchWorkoutId="workout" />);
    const user = userEvent.setup();
    await user.click(screen.getByLabelText("kg of set 1"));
    expect(screen.queryByRole("button", { name: "Plates" })).toBeNull();

    barbell.current = true;
    rerender(<SetTable workoutExercise={workoutExercise} actions={actions} />);
    expect(screen.queryByRole("button", { name: "Plates" })).toBeNull();
  });
});
