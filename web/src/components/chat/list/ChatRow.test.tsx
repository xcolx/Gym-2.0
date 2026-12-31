import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import * as actions from "@/lib/chat/actions";
import type { ChatWithMembers, Message, User } from "@/types/models";
import { ChatRow } from "./ChatRow";

const state = vi.hoisted(() => ({ messages: [] as unknown[], push: vi.fn() }));
vi.mock("@/lib/repo", () => ({ useChatMessages: () => state.messages }));
vi.mock("@/lib/chat/actions");
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: state.push }) }));

const message = (serverId: number, content: string) =>
  ({ serverId, chatId: 7, senderId: 2, createdAt: new Date(2026, 11, 1, 10, serverId), content, imageUrl: null }) as Message;

function open(changes: Partial<ChatWithMembers> = {}) {
  const chat = {
    serverId: 7,
    groupChat: true,
    name: "Leg day crew",
    imageUrl: null,
    createdAt: new Date(2026, 11, 1),
    latestMessageTimestamp: null,
    members: [],
    ...changes,
  } as unknown as ChatWithMembers;
  const users = new Map([[2, { serverId: 2, username: "bea" } as User]]);
  render(
    <ul>
      <ChatRow item={{ chat, unread: 0 }} users={users} currentUserId={1} />
    </ul>,
  );
  return screen.getByRole("link", { name: "Leg day crew" });
}

function swipe(element: HTMLElement, dx: number) {
  fireEvent.pointerDown(element, { clientX: 300, clientY: 20, button: 0, pointerId: 1 });
  fireEvent.pointerMove(element, { clientX: 300 + dx / 2, clientY: 20, pointerId: 1 });
  fireEvent.pointerMove(element, { clientX: 300 + dx, clientY: 20, pointerId: 1 });
  fireEvent.pointerUp(element, { clientX: 300 + dx, clientY: 20, pointerId: 1 });
}

beforeEach(() => {
  state.messages = [message(1, "Squats?"), message(2, "Tomorrow at 6")];
  state.push.mockReset();
  vi.mocked(actions.setChatMuted).mockReset().mockResolvedValue();
  HTMLElement.prototype.setPointerCapture = vi.fn();
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    },
  );
});
afterEach(() => vi.unstubAllGlobals());

describe("ChatRow", () => {
  it("previews the latest messages, a tap on them opens the chat", async () => {
    fireEvent.contextMenu(open());
    expect(screen.getByRole("dialog", { name: "Leg day crew" })).toBeTruthy();
    expect(screen.getByText("Tomorrow at 6")).toBeTruthy();

    await userEvent.click(screen.getByRole("button", { name: "Open" }));

    expect(screen.queryByRole("dialog")).toBeNull();
    await waitFor(() => expect(state.push).toHaveBeenCalledWith("/chat/7"));
    expect(actions.setChatMuted).not.toHaveBeenCalled();
  });

  it("mutes the chat below the preview", async () => {
    fireEvent.contextMenu(open());
    await userEvent.click(screen.getByRole("menuitem", { name: "Mute chat" }));

    expect(actions.setChatMuted).toHaveBeenCalledWith(7, true);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(state.push).not.toHaveBeenCalled();
  });

  it("shows the mute button with a swipe to the left", async () => {
    const link = open();
    swipe(link, 90);
    expect(screen.queryByRole("button", { name: "Mute" })).toBeNull();
    swipe(link, -30);
    expect(screen.queryByRole("button", { name: "Mute" })).toBeNull();

    swipe(link, -90);
    await userEvent.click(screen.getByRole("button", { name: "Mute" }));

    expect(actions.setChatMuted).toHaveBeenCalledWith(7, true);
    expect(screen.queryByRole("button", { name: "Mute" })).toBeNull();
  });

  it("hides the mute button with a press elsewhere", () => {
    swipe(open(), -90);
    fireEvent.pointerDown(document.body);
    expect(screen.queryByRole("button", { name: "Mute" })).toBeNull();
  });

  it("unmutes a muted chat and shows why it failed", async () => {
    vi.mocked(actions.setChatMuted).mockRejectedValue(new Error("Server down"));
    swipe(open({ muted: true }), -90);
    await userEvent.click(screen.getByRole("button", { name: "Unmute" }));

    expect(actions.setChatMuted).toHaveBeenCalledWith(7, false);
    expect(await screen.findByRole("alertdialog", { name: "Something went wrong" })).toBeTruthy();
  });
});
