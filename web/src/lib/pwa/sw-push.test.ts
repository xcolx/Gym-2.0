// The push handlers of the service worker (scripts/sw/worker.js), run with a fake worker scope

import { readFileSync } from "node:fs";
import { join } from "node:path";

import { beforeEach, describe, expect, it, vi } from "vitest";

type Listener = (event: { waitUntil: (promise: Promise<unknown>) => void } & Record<string, unknown>) => void;

interface FakeWindow {
  url: string;
  focused: boolean;
  focus: ReturnType<typeof vi.fn>;
  postMessage: ReturnType<typeof vi.fn>;
}

const workerSource = readFileSync(join(__dirname, "../../../scripts/sw/worker.js"), "utf8");

let listeners: Record<string, Listener>;
let shown: { title: string; options: NotificationOptions & { data: { url: string } }; close: ReturnType<typeof vi.fn> }[];
let windows: FakeWindow[];
let scope: Record<string, unknown>;

beforeEach(() => {
  listeners = {};
  shown = [];
  windows = [];
  scope = {
    addEventListener: (type: string, listener: Listener) => (listeners[type] = listener),
    navigator: { setAppBadge: vi.fn(async () => {}) },
    registration: {
      showNotification: vi.fn(async (title: string, options: (typeof shown)[number]["options"]) => {
        shown.push({ title, options, close: vi.fn() });
      }),
      getNotifications: async ({ tag }: { tag: string }) =>
        shown.filter((notification) => notification.options.tag === tag).map((notification) => ({ close: notification.close })),
    },
    clients: {
      matchAll: async () => windows,
      openWindow: vi.fn(async () => null),
    },
  };
  const manifest = { version: "test", assets: [], pages: [], lazy: { version: "test", urls: [] } };
  new Function("self", "MANIFEST", workerSource)(scope, manifest);
});

/** Dispatches the event and waits for what it passed to waitUntil */
async function dispatch(type: string, event: Record<string, unknown>): Promise<void> {
  let done: Promise<unknown> = Promise.resolve();
  listeners[type]({ ...event, waitUntil: (promise) => (done = promise) });
  await done;
}

const push = (payload: unknown) => dispatch("push", { data: { json: () => payload } });

const window = (url: string, focused = false): FakeWindow => ({ url, focused, focus: vi.fn(async () => {}), postMessage: vi.fn() });

describe("push", () => {
  it("shows the notification of a message with the badge, grouped by its chat", async () => {
    await push({ kind: "message", title: "anna", body: "Leg day?", badge: 3, thread: "chat-4", chat_id: 4, message_id: 90 });

    expect(shown).toHaveLength(1);
    expect(shown[0].title).toBe("anna");
    expect(shown[0].options).toMatchObject({ body: "Leg day?", tag: "chat-4", renotify: true, data: { url: "/chat/4" } });
    expect((scope.navigator as { setAppBadge: unknown }).setAppBadge).toHaveBeenCalledWith(3);
  });

  it("opens Home for a friend who is working out", async () => {
    await push({ kind: "friend_workout", title: "anna is working out", body: "Let's go!", thread: "friends", user_id: 2 });

    expect(shown.map((notification) => notification.options.data.url)).toEqual(["/home"]);
  });

  it("opens the workout of the reminder to end it", async () => {
    await push({ kind: "workout_reminder", title: "Did you forget to end your workout?", body: "Tap to end it.", thread: "workout-7", workout_id: 7 });

    expect(shown.map((notification) => notification.options.data.url)).toEqual(["/workout?reminded=7"]);
    expect(shown[0].options.tag).toBe("workout-7");
  });

  it("opens the friends for friend requests and the chats for anything else", async () => {
    await push({ kind: "friend_request", title: "New friend request", body: "anna wants to be your friend.", thread: "friends", user_id: 2 });
    await push({ kind: "something new" });

    expect(shown.map((notification) => notification.options.data.url)).toEqual(["/chat/friends", "/chat"]);
    expect(shown[1]).toMatchObject({ title: "Gym 2.0", options: { body: "", tag: "gym2" } });
  });

  it("shows a payload that isn't JSON with the defaults", async () => {
    await dispatch("push", {
      data: {
        json: () => {
          throw new SyntaxError("not JSON");
        },
      },
    });

    expect(shown[0]).toMatchObject({ title: "Gym 2.0", options: { tag: "gym2", data: { url: "/chat" } } });
  });

  it("closes the notification right away when the chat is open in the focused window", async () => {
    windows = [window("https://gym2.app/chat/4", true)];

    await push({ kind: "message", title: "anna", body: "Hi", thread: "chat-4", chat_id: 4 });

    expect(shown[0].close).toHaveBeenCalled();
  });

  it("keeps it when the chat is only open in the background", async () => {
    windows = [window("https://gym2.app/chat/4"), window("https://gym2.app/chat/5", true)];

    await push({ kind: "message", title: "anna", body: "Hi", thread: "chat-4", chat_id: 4 });

    expect(shown[0].close).not.toHaveBeenCalled();
  });
});

describe("notificationclick", () => {
  const click = (url: unknown) => {
    const notification = { data: { url }, close: vi.fn() };
    return { notification, done: dispatch("notificationclick", { notification }) };
  };

  it("opens the chat in the focused window of the app", async () => {
    const background = window("https://gym2.app/home");
    const focused = window("https://gym2.app/stats", true);
    windows = [background, focused];

    const { notification, done } = click("/chat/4");
    await done;

    expect(notification.close).toHaveBeenCalled();
    expect(focused.focus).toHaveBeenCalled();
    expect(focused.postMessage).toHaveBeenCalledWith({ type: "OPEN_URL", url: "/chat/4" });
    expect(background.postMessage).not.toHaveBeenCalled();
  });

  it("uses any window of the app, or opens a new one", async () => {
    const background = window("https://gym2.app/home");
    windows = [background];
    await click("/chat/friends").done;
    expect(background.postMessage).toHaveBeenCalledWith({ type: "OPEN_URL", url: "/chat/friends" });

    windows = [];
    await click(undefined).done;
    expect((scope.clients as { openWindow: unknown }).openWindow).toHaveBeenCalledWith("/chat");
  });
});
