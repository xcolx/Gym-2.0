import "fake-indexeddb/auto";

import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { deleteUserDb, openUserDb } from "@/lib/db";
import { createExercise, type ExerciseInput } from "@/lib/repo";
import { router } from "@/test/setup-components";
import type { Exercise } from "@/types/models";
import { AddScheme } from "./AddScheme";

const USER_ID = 42;
const BACK = { href: "/workout", label: "Workout" };

beforeEach(async () => {
  vi.spyOn(console, "info").mockImplementation(() => {});
  await openUserDb(USER_ID);
});

afterEach(async () => {
  await deleteUserDb(USER_ID);
  vi.restoreAllMocks();
  router.replace.mockClear();
});

const exerciseInput = (name: string): ExerciseInput => ({
  name,
  aliases: [],
  exerciseDescription: null,
  muscleGroupId: 1,
  equipmentId: 1,
  primaryMuscleIds: [1],
  secondaryMuscleIds: [],
  tracksReps: true,
  tracksWeights: true,
  tracksTime: false,
  tracksIntensity: false,
  tracksDistance: false,
});

const renderAddScheme = (initialList: Exercise[] = []) =>
  render(<AddScheme back={BACK} onSaved={() => {}} initialTitle="Push" initialList={initialList} />);

describe("AddScheme", () => {
  it("goes back without asking when there are no exercises", async () => {
    renderAddScheme();
    await userEvent.setup().click(screen.getByRole("link", { name: "Workout" }));

    expect(screen.queryByRole("dialog", { name: "Discard this workout?" })).toBeNull();
    expect(router.replace).toHaveBeenCalledWith("/workout");
  });

  it("asks before discarding the exercises and stays when cancelled", async () => {
    renderAddScheme([await createExercise(exerciseInput("Bench Press"))]);
    const user = userEvent.setup();

    await user.click(screen.getByRole("link", { name: "Workout" }));
    expect(screen.getByRole("dialog", { name: "Discard this workout?" })).toBeTruthy();
    expect(router.replace).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog", { name: "Discard this workout?" })).toBeNull();
    expect(router.replace).not.toHaveBeenCalled();
  });

  it("goes back once the workout is discarded", async () => {
    renderAddScheme([await createExercise(exerciseInput("Bench Press"))]);
    const user = userEvent.setup();

    await user.click(screen.getByRole("link", { name: "Workout" }));
    await user.click(screen.getByRole("button", { name: "Discard workout" }));

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/workout"));
  });

  it("asks the browser before leaving the page with exercises", async () => {
    renderAddScheme([await createExercise(exerciseInput("Bench Press"))]);

    const event = new Event("beforeunload", { cancelable: true });
    fireEvent(window, event);
    expect(event.defaultPrevented).toBe(true);
  });
});
