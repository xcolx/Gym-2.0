import "fake-indexeddb/auto";

import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { deleteUserDb, openUserDb, type GymDB } from "@/lib/db";
import { makeUser, makeWorkout } from "@/test/fixtures";
import { PastWorkoutDetailScreen } from "./PastWorkoutDetailScreen";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/stats/past-workouts/w",
  notFound: () => {
    throw new Error("not found");
  },
}));

const USER_ID = 42;
const user = userEvent.setup();
let db: GymDB;

beforeEach(async () => {
  db = (await openUserDb(USER_ID))!;
  await db.users.put(makeUser({ serverId: USER_ID, isCurrentUser: true }));
  await db.workouts.put(makeWorkout({ id: "w", serverId: 5, syncState: "synced", post: false }));
});

afterEach(() => deleteUserDb(USER_ID));

it("adds the workout to the feed and removes it again in the menu", async () => {
  render(<PastWorkoutDetailScreen workoutId="w" />);

  await user.click(await screen.findByRole("button", { name: "More" }));
  await user.click(screen.getByRole("menuitem", { name: "Add to feed" }));
  await waitFor(async () => expect(await db.workouts.get("w")).toMatchObject({ post: true, syncState: "updated" }));

  await user.click(screen.getByRole("button", { name: "More" }));
  await user.click(await screen.findByRole("menuitem", { name: "Remove from feed" }));
  await waitFor(async () => expect((await db.workouts.get("w"))!.post).toBe(false));
});
