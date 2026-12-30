// The routes of the profile of another user (UserProfileView.swift). It opens from several screens, `from` in the query
// says which one, for the back button.

import type { TotalMetric } from "./stats-totals";

/** The screen a profile was opened from: the chats, the friends, a private chat the info of a group or Home */
export type ProfileOrigin = { kind: "chats" } | { kind: "friends" } | { kind: "home" } | { kind: "chat" | "group"; chatId: number };

function originQuery(origin: ProfileOrigin): string {
  switch (origin.kind) {
    case "chats":
      return "";
    case "friends":
      return "?from=friends";
    case "home":
      return "?from=home";
    default:
      return `?from=${origin.kind}-${origin.chatId}`;
  }
}

/** The origin of the `from` of a query, the chats for none or an invalid one */
export function profileOrigin(from: string | null): ProfileOrigin {
  if (from === "friends") return { kind: "friends" };
  if (from === "home") return { kind: "home" };
  const match = /^(chat|group)-(\d+)$/.exec(from ?? "");
  return match ? { kind: match[1] as "chat" | "group", chatId: Number(match[2]) } : { kind: "chats" };
}

/** The screen the back button of the profile goes to */
export function profileOriginHref(origin: ProfileOrigin): string {
  switch (origin.kind) {
    case "chats":
      return "/chat";
    case "friends":
      return "/chat/friends";
    case "home":
      return "/home";
    case "chat":
      return `/chat/${origin.chatId}`;
    case "group":
      return `/chat/${origin.chatId}/info`;
  }
}

export function profileHref(userId: number, origin: ProfileOrigin = { kind: "chats" }): string {
  return `/chat/users/${userId}${originQuery(origin)}`;
}

/** The comparison of a total with the user */
export function comparisonHref(userId: number, metric: TotalMetric, origin: ProfileOrigin): string {
  return `/chat/users/${userId}/stats/${metric}${originQuery(origin)}`;
}
