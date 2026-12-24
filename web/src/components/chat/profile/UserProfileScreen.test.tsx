import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { friendApi, userApi, userFromDTO, type UserStatsDTO } from "@/lib/api";
import * as actions from "@/lib/chat/actions";
import type { ChatWithMembers, User } from "@/types/models";
import { makeUserDTO } from "@/test/fixtures";
import { UserProfileScreen } from "./UserProfileScreen";

const state = vi.hoisted(() => ({ users: new Map(), chat: null as unknown }));
vi.mock("@/lib/repo", () => ({
  useUsersById: () => state.users,
  useCurrentUserId: () => 1,
  useDirectChat: () => state.chat,
  useChat: () => null,
}));
vi.mock("@/lib/repo/hooks", () => ({ useUserSettings: () => ({ weightUnit: 0, distanceUnit: 0, schemeColor: "#FF0000" }) }));
vi.mock("@/lib/chat/actions");

const BEA = 2;
const profile = (changes = {}) => makeUserDTO({ id: BEA, username: "bea", profileImageUrl: "a".repeat(64), ...changes });
const stats: UserStatsDTO = {
  workouts: [{ date: "2026-12-01", value: 12 }],
  trained: [{ date: "2026-12-01", value: 90 }],
  sets: [{ date: "2026-12-01", value: 40 }],
  reps: [{ date: "2026-12-01", value: 321 }],
  volume: [{ date: "2026-12-01", value: 2000 }],
  distance: [],
};

/** Stores bea with the flags and opens her profile from the chats */
function open(flags: Partial<User> | null, chat: Partial<ChatWithMembers> | null = null) {
  state.users = new Map(flags ? [[BEA, { ...userFromDTO(profile()), ...flags }]] : []);
  state.chat = chat;
  return render(<UserProfileScreen userId={BEA} origin={{ kind: "chats" }} />);
}

beforeEach(() => {
  vi.restoreAllMocks();
  vi.spyOn(userApi, "user").mockResolvedValue(profile({ statsVisibility: true }));
  vi.spyOn(userApi, "stats").mockResolvedValue(stats);
  vi.spyOn(friendApi, "sentFriendRequests").mockResolvedValue([]);
});

describe("UserProfileScreen", () => {
  it("shows the totals of a friend, which open the comparison", async () => {
    open({ isFriend: true });
    const tile = await screen.findByRole("link", { name: /321\s*Reps/ });
    expect(tile.getAttribute("href")).toBe("/chat/users/2/stats/reps");
    expect(screen.getByText("1.5 h")).toBeDefined();
    expect(screen.getByRole("button", { name: "Remove friend" })).toBeDefined();
    expect(screen.queryByRole("button", { name: "Add friend" })).toBeNull();
  });

  it("only has the mute and delete buttons with a private chat", async () => {
    const { unmount } = open({ isFriend: true });
    await screen.findByText("321");
    expect(screen.queryByRole("switch", { name: "Mute" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Delete chat" })).toBeNull();
    unmount();

    open({ isFriend: true }, { serverId: 7, muted: true });
    await screen.findByText("321");
    expect(screen.getByRole("switch", { name: "Mute" }).getAttribute("aria-checked")).toBe("true");
    await userEvent.click(screen.getByRole("button", { name: "Delete chat" }));
    await userEvent.click(screen.getAllByRole("button", { name: "Delete chat" }).at(-1)!);
    expect(actions.deleteChat).toHaveBeenCalledWith(7);
  });

  it("doesn't request stats the user doesn't share", async () => {
    vi.mocked(userApi.user).mockResolvedValue(profile({ statsVisibility: false }));
    open({ isFriend: true });
    expect(await screen.findByText("bea doesn't share their stats with you.")).toBeDefined();
    expect(userApi.stats).not.toHaveBeenCalled();
  });

  it("shows a found user who isn't stored and sends them a friend request", async () => {
    vi.mocked(actions.sendFriendRequest).mockResolvedValue("Friend request sent.");
    open(null);
    vi.mocked(friendApi.sentFriendRequests).mockResolvedValue([{ receiver: profile(), timestamp: "2026-12-24T10:00:00Z" }]);
    await userEvent.click(await screen.findByRole("button", { name: "Add friend" }));
    expect(actions.sendFriendRequest).toHaveBeenCalledWith(BEA);
    expect(await screen.findByText("Friend request sent.")).toBeDefined();
    expect(await screen.findByRole("button", { name: "Cancel request" })).toBeDefined();
  });

  it("only reports a blocked user", () => {
    open({ isBlocked: true });
    expect(screen.getByText("Blocked")).toBeDefined();
    expect(screen.getByRole("button", { name: "Report" })).toBeDefined();
    expect(screen.queryByRole("button", { name: "Block" })).toBeNull();
    expect(screen.queryByText("Statistics")).toBeNull();
    expect(userApi.user).not.toHaveBeenCalled();
  });

  it("loads the stats again after an error", async () => {
    vi.mocked(userApi.stats).mockRejectedValueOnce(new TypeError("offline"));
    open({ isFriend: true });
    await userEvent.click(await screen.findByRole("button", { name: "Try again" }));
    expect(await screen.findByText("321")).toBeDefined();
  });

  it("opens the profile image in full screen", async () => {
    open({ isFriend: true });
    await userEvent.click(screen.getByRole("button", { name: "Profile image" }));
    await waitFor(() => expect(screen.getByRole("dialog", { name: "Photo" })).toBeDefined());
  });
});

