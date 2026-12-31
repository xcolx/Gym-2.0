// Mirrors ios/Gym 2.0Tests/ViewModels/FeedViewModelsTests.swift

import "fake-indexeddb/auto";

import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { RouterContext } from "next/dist/shared/lib/router-context.shared-runtime";
import type { NextRouter } from "next/router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError, postApi, type CommentDTO } from "@/lib/api";
import { deleteUserDb, openUserDb, type GymDB } from "@/lib/db";
import { makePostDTO, makeUser, makeWorkout, muscles } from "@/test/fixtures";
import { router } from "@/test/setup-components";
import { FeedSection } from "./FeedSection";

vi.mock("@/components/ui/HighlightedBody", () => ({ HighlightedBody: () => null }));

const USER_ID = 42;
const me = { id: USER_ID, username: "colin", profileImageUrl: "", profileIconUrl: "", schemeColor: null };
const comment = (id: number, overrides: Partial<CommentDTO> = {}): CommentDTO => ({
  id,
  user: makePostDTO().user,
  content: `Comment ${id}`,
  createdAt: "2026-12-30T11:00:00+00:00",
  ...overrides,
});

let db: GymDB;
const user = userEvent.setup();

beforeEach(async () => {
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      observe() {}
      disconnect() {}
    },
  );
  db = (await openUserDb(USER_ID))!;
  await db.users.put(makeUser({ serverId: USER_ID, isCurrentUser: true }));
  vi.spyOn(postApi, "setCongratulated").mockResolvedValue();
});

afterEach(async () => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  await deleteUserDb(USER_ID);
});

/** Links only handle clicks with a router. Outside of the Next.js build next/link is the one of the Pages Router. */
const renderFeed = () =>
  render(
    <RouterContext.Provider value={{ ...router, prefetch: async () => {} } as unknown as NextRouter}>
      <FeedSection muscles={muscles} />
    </RouterContext.Provider>,
  );

const posts = (...list: ReturnType<typeof makePostDTO>[]) =>
  vi.spyOn(postApi, "posts").mockResolvedValue({ posts: list, nextCursor: null });

describe("the posts", () => {
  it("are the ones of the friends first and the own ones when picked", async () => {
    const load = posts(makePostDTO());
    renderFeed();
    const post = await screen.findByRole("article", { name: "friend, Push" });
    expect(within(post).getByText("Bench Press")).toBeTruthy();
    expect(within(post).getByText("3 sets")).toBeTruthy();
    // the image and the username open the profile, and only the own posts can be removed
    for (const name of ["Profile of friend", "friend"]) {
      expect(within(post).getByRole("link", { name }).getAttribute("href")).toBe("/chat/users/9?from=home");
    }
    expect(within(post).queryByRole("button", { name: "More" })).toBeNull();
    expect(load).toHaveBeenLastCalledWith("friends", null, 20);

    load.mockResolvedValue({ posts: [], nextCursor: null });
    await user.click(screen.getByRole("radio", { name: "My posts" }));
    expect(await screen.findByText(/You haven't posted a workout yet/)).toBeTruthy();
    expect(load).toHaveBeenLastCalledWith("me", null, 20);
  });

  it("show five exercises until the user asks for all", async () => {
    posts(makePostDTO({ exercises: Array.from({ length: 8 }, (_, i) => ({ exerciseId: i, name: `Exercise ${i}`, sets: 1 })) }));
    renderFeed();
    await screen.findByRole("article");
    expect(screen.getAllByRole("listitem")).toHaveLength(5);
    await user.click(screen.getByRole("button", { name: "Show 3 more exercises" }));
    expect(screen.getAllByRole("listitem")).toHaveLength(8);
  });

  it("can be loaded again after an error", async () => {
    const load = vi.spyOn(postApi, "posts").mockRejectedValueOnce(new Error("offline"));
    load.mockResolvedValue({ posts: [makePostDTO()], nextCursor: null });
    renderFeed();
    await user.click(await screen.findByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("article")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
  });

  it("light up the biceps right away and undo it after an error", async () => {
    posts(makePostDTO({ congrats: 2 }));
    renderFeed();
    const biceps = await screen.findByRole("button", { name: "Congratulate" });
    await user.click(biceps);
    expect(biceps.getAttribute("aria-pressed")).toBe("true");
    expect(biceps.textContent).toContain("3");
    expect(postApi.setCongratulated).toHaveBeenCalledWith(true, 5);

    vi.mocked(postApi.setCongratulated).mockRejectedValue(new Error("offline"));
    await user.click(biceps);
    await screen.findByRole("alertdialog", { name: "Something went wrong" });
    expect(biceps.getAttribute("aria-pressed")).toBe("true");
    expect(biceps.textContent).toContain("3");
  });

  it("are taken back in the workout and stay hidden until that is pushed", async () => {
    await db.workouts.put(makeWorkout({ id: "w", serverId: 5, syncState: "synced", post: true }));
    const load = posts(makePostDTO({ user: me }));
    renderFeed();
    await user.click(screen.getByRole("radio", { name: "My posts" }));
    await user.click(await screen.findByRole("button", { name: "More" }));
    await user.click(screen.getByRole("menuitem", { name: "Remove post" }));
    await user.click(await screen.findByRole("button", { name: "Remove post" }));

    await waitFor(() => expect(screen.queryByRole("article")).toBeNull());
    expect(await db.workouts.get("w")).toMatchObject({ post: false, syncState: "updated" });
    // the server still returns it
    const count = load.mock.calls.length;
    document.dispatchEvent(new Event("visibilitychange"));
    await waitFor(() => expect(load.mock.calls.length).toBeGreaterThan(count));
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(screen.queryByRole("article")).toBeNull();
  });
});

describe("the comments", () => {
  it.each(["Profile of friend", "friend"])("close and open the profile with the link %o, but not the own one", async (name) => {
    router.push.mockClear();
    posts(makePostDTO({ comments: 2 }));
    vi.spyOn(postApi, "comments").mockResolvedValue([comment(1), comment(2, { user: me })]);
    renderFeed();
    await user.click(await screen.findByRole("button", { name: "Comments" }));
    const sheet = await screen.findByRole("dialog", { name: "Comments" });
    await within(sheet).findByText("Comment 2");
    await waitFor(() => expect(within(sheet).getAllByRole("link")).toHaveLength(2));

    await user.click(within(sheet).getByRole("link", { name }));
    await waitFor(() => expect(router.push).toHaveBeenCalledExactlyOnceWith("/chat/users/9?from=home"));
    expect(screen.queryByRole("dialog", { name: "Comments" })).toBeNull();
  });

  it("can be written, are counted, and only the own ones deleted on the post of a friend", async () => {
    posts(makePostDTO({ comments: 1 }));
    vi.spyOn(postApi, "comments").mockResolvedValue([comment(1)]);
    const add = vi
      .spyOn(postApi, "addComment")
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValue(comment(2, { user: me, content: "Strong!" }));
    const remove = vi.spyOn(postApi, "deleteComment").mockRejectedValue(new ApiError("server", { status: 404 }));
    renderFeed();
    await user.click(await screen.findByRole("button", { name: "Comments" }));
    const sheet = await screen.findByRole("dialog", { name: "Comments" });
    expect(await within(sheet).findByText("Comment 1")).toBeTruthy();

    const send = within(sheet).getByRole("button", { name: "Send" }) as HTMLButtonElement;
    expect(send.disabled).toBe(true);
    await user.type(within(sheet).getByRole("textbox"), " Strong! ");
    await user.click(send);
    // it stays in the field, and is sent again with the same UUID
    await user.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "OK" }));
    await user.click(within(sheet).getByRole("button", { name: "Send" }));
    expect(await within(sheet).findByText("Strong!", { selector: "p" })).toBeTruthy();
    expect(add.mock.calls[0]).toEqual(add.mock.calls[1]);
    expect(add.mock.calls[0][0].content).toBe("Strong!");

    const more = within(sheet).getAllByRole("button", { name: "More" });
    await user.click(more[0]);
    expect(screen.queryByRole("menuitem", { name: "Delete" })).toBeNull();
    expect(screen.getByRole("menuitem", { name: "Report…" })).toBeTruthy();
    await user.click(more[1]);
    expect(screen.queryByRole("menuitem", { name: "Report…" })).toBeNull();
    // already deleted elsewhere
    await user.click(screen.getByRole("menuitem", { name: "Delete" }));
    await waitFor(() => expect(within(sheet).queryByText("Strong!", { selector: "p" })).toBeNull());
    expect(remove).toHaveBeenCalledWith(2, 5);

    await user.click(within(sheet).getByRole("button", { name: "Done" }));
    expect((await screen.findByRole("button", { name: "Comments" })).textContent).toBe("1");
  });
});
