import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { pushApi } from "@/lib/api";
import {
  bytesFromBase64Url,
  closeChatNotifications,
  disablePush,
  enablePush,
  isPushSupported,
  loadPushState,
  refreshPush,
  resetPush,
} from "./push";

/** A browser with a service worker and the Push API, whose subscription and notifications the tests control */
class FakeBrowser {
  permission: NotificationPermission = "default";
  answer: NotificationPermission = "granted";
  subscription: { endpoint: string; toJSON: () => unknown; unsubscribe: ReturnType<typeof vi.fn> } | null = null;
  notifications: { tag: string; close: ReturnType<typeof vi.fn> }[] = [];
  subscribe = vi.fn(async () => (this.subscription = this.makeSubscription("https://fcm.googleapis.com/fcm/send/new")));
  setAppBadge = vi.fn(async () => {});
  clearAppBadge = vi.fn(async () => {});

  makeSubscription(endpoint: string) {
    const subscription = {
      endpoint,
      toJSON: () => ({ endpoint, expirationTime: null, keys: { p256dh: "BKey", auth: "auth" } }),
      unsubscribe: vi.fn(async () => {
        this.subscription = null;
        return true;
      }),
    };
    return subscription;
  }

  install() {
    const registration = {
      pushManager: { getSubscription: async () => this.subscription, subscribe: this.subscribe },
      getNotifications: async (filter?: { tag?: string }) =>
        this.notifications.filter((notification) => !filter?.tag || notification.tag === filter.tag),
    };
    const permission = () => this.permission;
    vi.stubGlobal("window", { PushManager: class {}, Notification: class {} });
    vi.stubGlobal("Notification", {
      get permission() {
        return permission();
      },
      requestPermission: vi.fn(async () => (this.permission = this.answer)),
    });
    vi.stubGlobal("navigator", {
      serviceWorker: { getRegistration: async () => registration, ready: Promise.resolve(registration) },
      setAppBadge: this.setAppBadge,
      clearAppBadge: this.clearAppBadge,
    });
  }
}

let browser: FakeBrowser;

beforeEach(async () => {
  vi.stubEnv("NODE_ENV", "production");
  browser = new FakeBrowser();
  browser.install();
  vi.spyOn(pushApi, "register").mockResolvedValue(undefined);
  vi.spyOn(pushApi, "remove").mockResolvedValue(undefined);
  vi.spyOn(pushApi, "vapidPublicKey").mockResolvedValue({ publicKey: "BAEC" });
  // The endpoint registered by an earlier test is forgotten like after a logout
  await resetPush();
  vi.mocked(browser.clearAppBadge).mockClear();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("support", () => {
  it("needs a service worker of a production build and the Push API", async () => {
    expect(isPushSupported()).toBe(true);

    vi.stubEnv("NODE_ENV", "development");
    expect(isPushSupported()).toBe(false);
    expect(await loadPushState()).toBe("unsupported");
    expect(await enablePush()).toBe("unsupported");
    expect(browser.subscribe).not.toHaveBeenCalled();
  });

  it("is off until this browser subscribed, blocked once the permission was denied", async () => {
    expect(await loadPushState()).toBe("off");
    browser.permission = "granted";
    expect(await loadPushState()).toBe("off");
    browser.subscription = browser.makeSubscription("https://fcm.googleapis.com/fcm/send/a");
    expect(await loadPushState()).toBe("on");
    browser.permission = "denied";
    expect(await loadPushState()).toBe("denied");
  });
});

describe("turning them on and off", () => {
  it("asks for the permission, subscribes with the VAPID key and registers the subscription", async () => {
    expect(await enablePush()).toBe("on");

    expect(Notification.requestPermission).toHaveBeenCalledTimes(1);
    expect(browser.subscribe).toHaveBeenCalledWith({ userVisibleOnly: true, applicationServerKey: new Uint8Array([4, 1, 2]) });
    expect(pushApi.register).toHaveBeenCalledWith({
      platform: "web",
      endpoint: "https://fcm.googleapis.com/fcm/send/new",
      keys: { p256dh: "BKey", auth: "auth" },
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    });
  });

  it("registers an existing subscription without subscribing again", async () => {
    browser.permission = "granted";
    browser.subscription = browser.makeSubscription("https://fcm.googleapis.com/fcm/send/a");

    expect(await enablePush()).toBe("on");

    expect(Notification.requestPermission).not.toHaveBeenCalled();
    expect(browser.subscribe).not.toHaveBeenCalled();
    expect(pushApi.vapidPublicKey).not.toHaveBeenCalled();
    expect(vi.mocked(pushApi.register).mock.calls[0][0].endpoint).toBe("https://fcm.googleapis.com/fcm/send/a");
  });

  it("subscribes to nothing when the user doesn't allow them", async () => {
    browser.answer = "denied";

    expect(await enablePush()).toBe("denied");

    expect(browser.subscribe).not.toHaveBeenCalled();
    expect(pushApi.register).not.toHaveBeenCalled();
  });

  it("throws if the server can't be reached", async () => {
    vi.mocked(pushApi.register).mockRejectedValue(new Error("offline"));

    await expect(enablePush()).rejects.toThrow("offline");
  });

  it("removes the registration on the server, then unsubscribes", async () => {
    await enablePush();
    const subscription = browser.subscription!;

    expect(await disablePush()).toBe("off");

    expect(pushApi.remove).toHaveBeenCalledTimes(1);
    expect(subscription.unsubscribe).toHaveBeenCalledTimes(1);
  });

  it("stays subscribed if the server can't be reached", async () => {
    await enablePush();
    vi.mocked(pushApi.remove).mockRejectedValue(new Error("offline"));

    await expect(disablePush()).rejects.toThrow("offline");

    expect(browser.subscription?.unsubscribe).not.toHaveBeenCalled();
  });
});

describe("refreshPush", () => {
  it("registers the subscription once per start, and again after the next login", async () => {
    browser.permission = "granted";
    browser.subscription = browser.makeSubscription("https://fcm.googleapis.com/fcm/send/a");

    await refreshPush();
    await refreshPush();
    expect(pushApi.register).toHaveBeenCalledTimes(1);

    await resetPush();
    await refreshPush();
    expect(pushApi.register).toHaveBeenCalledTimes(2);
  });

  it("registers again when the time zone changed", async () => {
    const zone = vi.spyOn(Intl.DateTimeFormat.prototype, "resolvedOptions");
    await enablePush();
    zone.mockReturnValue({ ...new Intl.DateTimeFormat().resolvedOptions(), timeZone: "Pacific/Auckland" });

    await refreshPush();

    expect(pushApi.register).toHaveBeenCalledTimes(2);
    expect(vi.mocked(pushApi.register).mock.calls[1][0].timezone).toBe("Pacific/Auckland");
    zone.mockRestore();
  });

  it("registers nothing without a permission or a subscription", async () => {
    await refreshPush();
    browser.permission = "granted";
    await refreshPush();

    expect(pushApi.register).not.toHaveBeenCalled();
  });

  it("tries again with the next start after a failure", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    browser.permission = "granted";
    browser.subscription = browser.makeSubscription("https://fcm.googleapis.com/fcm/send/a");
    vi.mocked(pushApi.register).mockRejectedValueOnce(new Error("offline"));

    await refreshPush();
    await refreshPush();

    expect(pushApi.register).toHaveBeenCalledTimes(2);
  });
});

describe("notifications", () => {
  it("closes the notifications of a chat when it's opened", async () => {
    const chat = { tag: "chat-4", close: vi.fn() };
    const other = { tag: "chat-5", close: vi.fn() };
    browser.notifications = [chat, other];

    await closeChatNotifications(4);

    expect(chat.close).toHaveBeenCalled();
    expect(other.close).not.toHaveBeenCalled();
  });

  it("removes every notification and the badge after the logout", async () => {
    const notification = { tag: "friends", close: vi.fn() };
    browser.notifications = [notification];

    await resetPush();

    expect(notification.close).toHaveBeenCalled();
    expect(browser.clearAppBadge).toHaveBeenCalled();
  });
});

it("decodes the base64url VAPID key", () => {
  expect(bytesFromBase64Url("BAEC")).toEqual(new Uint8Array([4, 1, 2]));
  expect(bytesFromBase64Url("-_8")).toEqual(new Uint8Array([251, 255]));
});
