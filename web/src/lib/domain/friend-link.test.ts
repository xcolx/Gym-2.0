import { describe, expect, it } from "vitest";

import { friendInviteText, friendLink, friendSearchOf, usernameOfFriendLink } from "./friend-link";

describe("friendLink", () => {
  it("opens the friends with the search for the username", () => {
    expect(friendLink("colin")).toBe("https://gym2.app/chat/friends?search=colin");
  });

  it("encodes the username", () => {
    expect(friendLink("Jürgen M&M")).toBe("https://gym2.app/chat/friends?search=J%C3%BCrgen+M%26M");
  });
});

describe("usernameOfFriendLink", () => {
  it("reads the username of a link", () => {
    expect(usernameOfFriendLink("https://gym2.app/chat/friends?search=colin")).toBe("colin");
    expect(usernameOfFriendLink(" https://gym2.app/chat/friends/?search=colin&x=1 ")).toBe("colin");
  });

  it("round-trips encoded usernames", () => {
    expect(usernameOfFriendLink(friendLink("Jürgen M&M"))).toBe("Jürgen M&M");
  });

  it("ignores other texts and links", () => {
    expect(usernameOfFriendLink("colin")).toBeNull();
    expect(usernameOfFriendLink("https://example.com/chat/friends?search=colin")).toBeNull();
    expect(usernameOfFriendLink("http://gym2.app/chat/friends?search=colin")).toBeNull();
    expect(usernameOfFriendLink("https://gym2.app/chat?search=colin")).toBeNull();
    expect(usernameOfFriendLink("https://gym2.app/chat/friends")).toBeNull();
    expect(usernameOfFriendLink("https://gym2.app/chat/friends?search=%20")).toBeNull();
  });
});

describe("friendSearchOf", () => {
  it("is the trimmed parameter, null if empty or missing", () => {
    expect(friendSearchOf(new URLSearchParams("search=colin%20"))).toBe("colin");
    expect(friendSearchOf(new URLSearchParams("search="))).toBeNull();
    expect(friendSearchOf(new URLSearchParams(""))).toBeNull();
  });
});

describe("friendInviteText", () => {
  it("names the user and ends with the link", () => {
    expect(friendInviteText("colin")).toBe(
      "colin wants to add you as a friend on Gym 2.0. Open this link to find them and send a friend request: https://gym2.app/chat/friends?search=colin",
    );
  });
});
