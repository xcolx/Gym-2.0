import { describe, expect, it } from "vitest";

import { comparisonHref, profileHref, profileOrigin, profileOriginHref, type ProfileOrigin } from "./user-profile";

describe("the origin of a profile", () => {
  it.each<[ProfileOrigin, string, string]>([
    [{ kind: "chats" }, "/chat/users/5", "/chat"],
    [{ kind: "friends" }, "/chat/users/5?from=friends", "/chat/friends"],
    [{ kind: "home" }, "/chat/users/5?from=home", "/home"],
    [{ kind: "chat", chatId: 12 }, "/chat/users/5?from=chat-12", "/chat/12"],
    [{ kind: "group", chatId: 12 }, "/chat/users/5?from=group-12", "/chat/12/info"],
  ])("%o is in the link and is where the back button goes", (origin, href, back) => {
    expect(profileHref(5, origin)).toBe(href);
    expect(profileOriginHref(origin)).toBe(back);
    expect(profileOrigin(new URL(href, "http://app.invalid").searchParams.get("from"))).toEqual(origin);
  });

  it("is kept in the link of the comparison", () => {
    expect(comparisonHref(5, "volume", { kind: "friends" })).toBe("/chat/users/5/stats/volume?from=friends");
  });

  it.each([null, "", "chat-", "chat-x", "https://evil.example", "group-1/../../settings"])("is the chats for %o", (from) => {
    expect(profileOrigin(from)).toEqual({ kind: "chats" });
  });
});
