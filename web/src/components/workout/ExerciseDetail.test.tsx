import "fake-indexeddb/auto";

import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { deleteUserDb, openUserDb, type GymDB } from "@/lib/db";
import { makeExercise } from "@/test/fixtures";
import { ExerciseDetail } from "./ExerciseDetail";

const USER_ID = 42;
let db: GymDB;

beforeEach(async () => {
  vi.spyOn(console, "info").mockImplementation(() => {});
  db = (await openUserDb(USER_ID))!;
});

afterEach(async () => {
  await deleteUserDb(USER_ID);
  vi.restoreAllMocks();
});

const isPressed = (name: string) => screen.getByRole("button", { name }).getAttribute("aria-pressed") === "true";

describe("ExerciseDetail", () => {
  it("likes and dislikes a verified exercise, a second tap takes it back", async () => {
    // Stored before likes: without `like`
    await db.exercises.add(makeExercise({ id: "squat", name: "Squat", serverId: 7, syncState: "synced", verified: true }));
    render(<ExerciseDetail exerciseId="squat" backLabel="Exercises" onBack={() => {}} />);
    const user = userEvent.setup();

    await user.click(await screen.findByRole("button", { name: "Like" }));
    await waitFor(() => expect(isPressed("Like")).toBe(true));
    expect(isPressed("Dislike")).toBe(false);
    expect(await db.exercises.get("squat")).toMatchObject({ like: true, likePending: true, syncState: "synced" });

    await user.click(screen.getByRole("button", { name: "Dislike" }));
    await waitFor(() => expect(isPressed("Dislike")).toBe(true));
    expect(isPressed("Like")).toBe(false);

    await user.click(screen.getByRole("button", { name: "Dislike" }));
    await waitFor(() => expect(isPressed("Dislike")).toBe(false));
    expect((await db.exercises.get("squat"))?.like).toBeNull();
    expect(screen.queryByRole("button", { name: "Edit" })).toBeNull();
  });

  it("writes, changes and deletes the note without the edit mode", async () => {
    await db.exercises.add(makeExercise({ id: "squat", name: "Squat", serverId: 7, syncState: "synced", verified: true }));
    render(<ExerciseDetail exerciseId="squat" backLabel="Exercises" onBack={() => {}} />);
    const user = userEvent.setup();

    const field = await screen.findByRole("textbox", { name: "Notes" });
    expect(field).toHaveProperty("value", "");
    await user.type(field, "Seat 4 ");
    // saved when leaving the field, trimmed
    await user.tab();
    await waitFor(async () => expect(await db.exercises.get("squat")).toMatchObject({ note: "Seat 4", notePending: true }));

    await user.clear(field);
    await user.tab();
    await waitFor(async () => expect((await db.exercises.get("squat"))?.note).toBeNull());
  });

  it("saves the note shortly after typing and shows the note of another device", async () => {
    await db.exercises.add(makeExercise({ id: "squat", name: "Squat", serverId: 7, syncState: "synced", note: "Seat 4" }));
    render(<ExerciseDetail exerciseId="squat" backLabel="Exercises" onBack={() => {}} />);
    const user = userEvent.setup();

    const field = await screen.findByRole("textbox", { name: "Notes" });
    expect(field).toHaveProperty("value", "Seat 4");
    await user.type(field, ", bar at 6");
    await waitFor(async () => expect((await db.exercises.get("squat"))?.note).toBe("Seat 4, bar at 6"));

    await user.tab();
    await db.exercises.update("squat", { note: "Seat 5" });
    await waitFor(() => expect(field).toHaveProperty("value", "Seat 5"));
  });
});
