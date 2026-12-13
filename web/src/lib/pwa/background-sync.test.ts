import { describe, expect, it } from "vitest";

import { backgroundPushTag, isBackgroundPushSupported, requestBackgroundPush, userIdOfBackgroundPushTag } from "./background-sync";

describe("background sync tags", () => {
  it("names the user of the upload", () => {
    expect(backgroundPushTag(42)).toBe("gym2-push-42");
    expect(userIdOfBackgroundPushTag("gym2-push-42")).toBe(42);
  });

  it("ignores other tags", () => {
    expect(userIdOfBackgroundPushTag("gym2-push-")).toBeNull();
    expect(userIdOfBackgroundPushTag("gym2-push-4x")).toBeNull();
    expect(userIdOfBackgroundPushTag("other-42")).toBeNull();
  });

  it("does nothing without a service worker (tests and next dev)", async () => {
    expect(isBackgroundPushSupported()).toBe(false);
    expect(await requestBackgroundPush(42)).toBe(false);
  });
});
