import "fake-indexeddb/auto";

import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { deleteUserDb, openUserDb, type GymDB } from "@/lib/db";
import { ASKS_TO_POST_KEY } from "@/lib/domain/post";
import { makeUser, makeWorkout } from "@/test/fixtures";
import { closePostPrompt, offerPost } from "./post-prompt";
import { PostWorkoutPrompt } from "./PostWorkoutPrompt";

const USER_ID = 42;
const user = userEvent.setup();
let db: GymDB;

beforeEach(async () => {
  localStorage.clear();
  db = (await openUserDb(USER_ID))!;
  await db.users.put(makeUser({ serverId: USER_ID, isCurrentUser: true, autoPost: false }));
  await db.workouts.put(makeWorkout({ id: "w", serverId: 5, syncState: "synced", post: false }));
});

afterEach(async () => {
  act(() => closePostPrompt());
  await deleteUserDb(USER_ID);
});

const offer = (autoPost = false) => act(() => offerPost({ id: "w", post: false }, autoPost));
const question = () => screen.queryByRole("alertdialog", { name: "Do you want to post this workout to your friends' feeds?" });
const isPosted = async () => (await db.workouts.get("w"))!.post;
const autoPost = async () => (await db.users.get(USER_ID))!.autoPost;

describe("PostWorkoutPrompt", () => {
  it("posts the workout once with Yes", async () => {
    render(<PostWorkoutPrompt />);
    await offer();
    await user.click(screen.getByRole("button", { name: "Yes" }));
    await waitFor(async () => expect(await isPosted()).toBe(true));
    expect((await db.workouts.get("w"))!.syncState).toBe("updated");
    expect(await autoPost()).toBe(false);
    expect(question()).toBeNull();
  });

  it("only closes with No and asks again the next time", async () => {
    render(<PostWorkoutPrompt />);
    await offer();
    await user.click(screen.getByRole("button", { name: "No" }));
    expect(question()).toBeNull();
    expect(await isPosted()).toBe(false);
    await offer();
    expect(question()).not.toBeNull();
  });

  it("doesn't ask again on this device after Never", async () => {
    render(<PostWorkoutPrompt />);
    await offer();
    await user.click(screen.getByRole("button", { name: "Never" }));
    await waitFor(() => expect(localStorage.getItem(ASKS_TO_POST_KEY)).toBe("false"));
    await offer();
    expect(question()).toBeNull();
    expect(await isPosted()).toBe(false);
    expect(await autoPost()).toBe(false);
  });

  it("turns the setting on with Always, which posts without asking", async () => {
    render(<PostWorkoutPrompt />);
    await offer();
    await user.click(screen.getByRole("button", { name: "Always" }));
    await waitFor(async () => expect([await isPosted(), await autoPost()]).toEqual([true, true]));

    await db.workouts.update("w", { post: false });
    await offer(true);
    expect(question()).toBeNull();
    expect(await isPosted()).toBe(true);
  });
});
