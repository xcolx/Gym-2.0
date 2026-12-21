// Mirrors ios/Gym 2.0Tests/Sync/TutorialServiceTests.swift

import "fake-indexeddb/auto";

import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { profileUpdate } from "@/lib/api";
import { sessionStore } from "@/lib/auth";
import { deleteUserDb, openUserDb, type GymDB } from "@/lib/db";
import { makeUser, makeUserDTO } from "@/test/fixtures";
import { useTutorial } from "./use-tutorial";

const USER_ID = 42;
let db: GymDB;

/** Like the AppShell */
function App() {
  const { isShown, finish } = useTutorial();
  if (isShown === undefined) return null;
  return isShown ? <button onClick={finish}>Skip</button> : <p>The app</p>;
}

/** The profile GET /users/me returned, null while offline */
function signIn(tutorialSeen: boolean | null | undefined) {
  const currentUser = tutorialSeen === null ? null : makeUserDTO({ id: USER_ID, tutorialSeen });
  sessionStore.set({ status: currentUser ? "signedIn" : "restoring", userId: USER_ID, currentUser });
}

/** What the sync stored */
const store = (tutorialSeen: boolean | null) =>
  db.users.put(makeUser({ serverId: USER_ID, isCurrentUser: true, tutorialSeen }));

const theApp = () => screen.findByText("The app");
const theTutorial = () => screen.findByRole("button", { name: "Skip" });

beforeEach(async () => {
  db = (await openUserDb(USER_ID))!;
});

afterEach(async () => {
  await deleteUserDb(USER_ID);
});

describe("showing the tutorial once", () => {
  it("shows it to a new user until it's finished", async () => {
    signIn(false);
    await store(false);
    render(<App />);

    await userEvent.click(await theTutorial());

    expect(await theApp()).toBeTruthy();
    await waitFor(async () =>
      expect(await db.users.get(USER_ID)).toMatchObject({ tutorialSeen: true, syncState: "updated" }),
    );
  });

  it("isn't shown again after a reload, also while the profile is from before", async () => {
    signIn(false);
    await store(true);
    render(<App />);
    expect(await theApp()).toBeTruthy();
  });

  it("stores it after the first sync if it was finished before", async () => {
    signIn(false);
    render(<App />);
    await userEvent.click(await theTutorial());
    expect(await theApp()).toBeTruthy();
    expect(await db.users.count()).toBe(0);

    await act(() => store(false));

    await waitFor(async () => expect((await db.users.get(USER_ID))?.tutorialSeen).toBe(true));
    expect(screen.queryByText("The app")).toBeTruthy();
  });

  it("isn't shown if it was finished on another device since the last sync", async () => {
    signIn(true);
    await store(false);
    render(<App />);
    expect(await theApp()).toBeTruthy();
  });

  it("isn't shown while it isn't known, e.g. with an older server", async () => {
    signIn(undefined);
    await store(null);
    render(<App />);
    expect(await theApp()).toBeTruthy();
  });

  it("is shown offline if the stored user hasn't seen it", async () => {
    signIn(null);
    await store(false);
    render(<App />);
    expect(await theTutorial()).toBeTruthy();
  });

  it("only sends that it was seen, never that it wasn't", () => {
    // Every setting is pushed at once: a false would take back that the user has seen it on another device
    expect("tutorialSeen" in profileUpdate(makeUser({ tutorialSeen: false }))).toBe(false);
    expect("tutorialSeen" in profileUpdate(makeUser({ tutorialSeen: null }))).toBe(false);
    expect(profileUpdate(makeUser({ tutorialSeen: true })).tutorialSeen).toBe(true);
  });
});
