import { SITE_URL } from "@/lib/site";
import { t } from "@/lib/i18n";

// The link of a user's QR code (FriendLink.swift): the friends screen with the search for the username, so whoever
// opens or scans it finds the user ready to add. The iOS app opens it instead of the browser if it is installed
// (applinks in app/.well-known/apple-app-site-association). Links already shared must keep working: don't change the
// path or the parameter.

export const FRIENDS_ROUTE = "/chat/friends";
export const FRIEND_SEARCH_PARAM = "search";

/** https://gym2.app/chat/friends?search=<username> */
export function friendLink(username: string): string {
  const url = new URL(FRIENDS_ROUTE, SITE_URL);
  url.searchParams.set(FRIEND_SEARCH_PARAM, username);
  return url.toString();
}

/** The username of a friend link, e.g. a scanned QR code. Null for every other text. */
export function usernameOfFriendLink(text: string): string | null {
  let url: URL;
  try {
    url = new URL(text.trim());
  } catch {
    return null;
  }
  if (url.origin !== SITE_URL || url.pathname.replace(/\/$/, "") !== FRIENDS_ROUTE) return null;
  return friendSearchOf(url.searchParams);
}

/** The username to search for when the friends screen is opened with a friend link, null without one */
export function friendSearchOf(params: URLSearchParams): string | null {
  const username = params.get(FRIEND_SEARCH_PARAM)?.trim();
  return username ? username : null;
}

/** The text of "Share" and "Copy link" on the screen with the own QR code */
export function friendInviteText(username: string): string {
  return t`${username} wants to add you as a friend on Gym 2.0. Open this link to find them and send a friend request: ${friendLink(username)}`;
}
