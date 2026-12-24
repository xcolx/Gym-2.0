// The pure parts of the chat screens of ios/Gym 2.0/Features/Chat. `users` are all users the app knows by server id
// (`useUsersById()` in lib/repo).

import type { ChatDTO, UserDTO } from "@/lib/api/dto";
import type { Chat, ChatMember, ChatWithMembers, Message, User } from "@/types/models";
import { t } from "@/lib/i18n";
import { appLocale, characterCount, prefixCharacters, timeFromDate } from "./format";
import { LOCATION_PREVIEW } from "./location";

/** ChatView.maxMessageLength, the backend's limit of a message (and of a photo caption) */
export const MAX_MESSAGE_LENGTH = 10_000;
/** NewGroupChatView.maxNameLength */
const MAX_GROUP_NAME_LENGTH = 25;
/** ReportAlert.maxReasonLength, like the backend */
export const MAX_REPORT_REASON_LENGTH = 500;
/** The server's `latest_message_preview` is at most 50 characters */
export const MAX_PREVIEW_LENGTH = 50;
/** The server's preview of a photo without caption (ChatSync.sendPhoto) */
export const PHOTO_PREVIEW = "📷 Photo";

// MARK: - Chat list (ChatRowView)

/**
 * The preview as it is shown: the server stores the ones of photos and locations in English for every member.
 * Like `Chat.translatedPreview` on iOS.
 */
function translatedPreview(preview: string): string {
  switch (preview) {
    case PHOTO_PREVIEW:
      return `📷 ${t`Photo`}`;
    case LOCATION_PREVIEW:
      return `📍 ${t`Location`}`;
    default:
      return preview;
  }
}

/** The preview of the latest message, with the sender in groups and "You: " for the user's own messages */
export function chatPreview(chat: Chat, users: ReadonlyMap<number, User>, currentUserId: number | null): string | null {
  if (chat.latestMessagePreview === null) return null;
  const text = translatedPreview(chat.latestMessagePreview);
  const senderId = chat.latestMessageSenderId;
  if (!(chat.groupChat || senderId === currentUserId) || senderId === null) return text;
  const sender = senderId === currentUserId ? t`You` : (users.get(senderId)?.username ?? t`Unknown`);
  return `${sender}: ${text}`;
}

/** The first letters of the first two words of a group name, e.g. "LD" for "Leg day crew" (ChatImageView.initials) */
export function groupInitials(name: string | null): string | null {
  const letters = (name ?? "")
    .split(/\s+/u)
    .filter((word) => word !== "")
    .slice(0, 2)
    .map((word) => Array.from(word).find((character) => /[\p{L}\p{N}]/u.test(character)))
    .filter((letter) => letter !== undefined);
  return letters.length > 0 ? letters.join("").toLocaleUpperCase() : null;
}

export function isSameDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

/** The time for today, the day and month otherwise (`.dateTime.hour().minute()` / `.dateTime.day().month()`) */
export function formatChatListDate(date: Date, now: Date = new Date(), locale: string = appLocale()): string {
  if (isSameDay(date, now)) return formatMessageTime(date, locale);
  return date.toLocaleDateString(locale, { day: "numeric", month: "short" });
}

/** `.dateTime.hour().minute()` */
export function formatMessageTime(date: Date, locale: string = appLocale()): string {
  // Like iOS: "08:05" with a 24-hour clock, "8:05 AM" with a 12-hour clock
  const { hourCycle } = new Intl.DateTimeFormat(locale, { hour: "numeric" }).resolvedOptions();
  const twentyFourHours = hourCycle === "h23" || hourCycle === "h24";
  return date.toLocaleTimeString(locale, { hour: twentyFourHours ? "2-digit" : "numeric", minute: "2-digit" });
}

/**
 * The day above the first message of a day (DaySeparator of ChatView.swift): "Today", "Yesterday", the weekday, day and
 * month in this year and the day, month and year before
 */
export function formatDaySeparator(date: Date, locale: string = appLocale(), now: Date = new Date()): string {
  if (isSameDay(date, now)) return t`Today`;
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  if (isSameDay(date, yesterday)) return t`Yesterday`;
  if (date.getFullYear() === now.getFullYear()) {
    return date.toLocaleDateString(locale, { weekday: "long", day: "numeric", month: "long" });
  }
  return date.toLocaleDateString(locale, { day: "numeric", month: "long", year: "numeric" });
}

/** The date of an AI message: the time for today (`timeFromDate`), otherwise the day, month and time */
export function formatAIMessageDate(date: Date, now: Date = new Date(), locale: string = appLocale()): string {
  if (isSameDay(date, now)) return timeFromDate(date);
  return date.toLocaleString(locale, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
}

// MARK: - Messages (ChatView)

interface MessageRow {
  message: Message;
  /** The day shown above the message, for the first message of a day */
  daySeparator: Date | null;
  isOwn: boolean;
  /** The sender's name above the first of their messages in a row in groups, null otherwise */
  senderName: string | null;
  /** The first message of the sender's run, with a round corner at the top */
  startsRun: boolean;
  /** The last message of the sender's run, with a round corner at the bottom and the time below it */
  endsRun: boolean;
}

/** How long after a message the next one of the same sender still joins its run */
const RUN_GAP_MS = 5 * 60 * 1000;

/** Whether the second message joins the run of the first: the same sender, the same day and at most a few minutes later */
function continuesRun(first: Message, second: Message): boolean {
  return (
    first.senderId === second.senderId &&
    isSameDay(first.createdAt, second.createdAt) &&
    second.createdAt.getTime() - first.createdAt.getTime() < RUN_GAP_MS
  );
}

/**
 * The messages (sorted from oldest to newest) with what ChatView shows around each. With `isPending` a text that wasn't
 * sent yet follows the last message, so that one doesn't end its run.
 */
export function messageRows(
  messages: readonly Message[],
  chat: Chat,
  users: ReadonlyMap<number, User>,
  currentUserId: number | null,
  isPending = false,
): MessageRow[] {
  return messages.map((message, index) => {
    const previous = index > 0 ? messages[index - 1] : null;
    const next = index < messages.length - 1 ? messages[index + 1] : null;
    const isOwn = message.senderId === currentUserId;
    const startsRun = previous === null || !continuesRun(previous, message);
    return {
      message,
      daySeparator: previous === null || !isSameDay(previous.createdAt, message.createdAt) ? message.createdAt : null,
      isOwn,
      senderName:
        chat.groupChat && !isOwn && startsRun
          ? ((message.senderId === null ? undefined : users.get(message.senderId)?.username) ?? t`Unknown user`)
          : null,
      startsRun,
      endsRun: next === null ? !isPending : !continuesRun(message, next),
    };
  });
}

/** Whether the text can be sent: not empty, not too long and no other text is being sent or waiting */
export function canSendText(draft: string, options: { isSending: boolean; isPending: boolean }): boolean {
  const text = draft.trim();
  return text !== "" && characterCount(text) <= MAX_MESSAGE_LENGTH && !options.isSending && !options.isPending;
}

// MARK: - Chat info (ChatInfoView)

/**
 * Only admins can rename a group, change its image, make it public or private, add and remove members, make other
 * members admins and delete it
 */
export function isChatAdmin(chat: ChatWithMembers, currentUserId: number | null): boolean {
  return chat.groupChat && chat.members.some((member) => member.userId === currentUserId && member.admin === true);
}

/** The members to show: the current user first, then by username. A direct chat only shows the other member. */
export function sortedChatMembers(
  chat: ChatWithMembers,
  users: ReadonlyMap<number, User>,
  currentUserId: number | null,
): ChatWithMembers["members"] {
  return chat.members
    .filter((member) => chat.groupChat || member.userId !== currentUserId)
    .sort((a, b) => {
      if (a.userId === currentUserId) return -1;
      if (b.userId === currentUserId) return 1;
      const nameA = users.get(a.userId)?.username ?? "";
      const nameB = users.get(b.userId)?.username ?? "";
      return nameA.localeCompare(nameB, undefined, { sensitivity: "base" });
    });
}

/** "Blocked" or "Friend", null for anyone else (ChatMembership.relation) */
export function userRelation(user: User | undefined): string | null {
  return user?.isBlocked ? t`Blocked` : user?.isFriend ? t`Friend` : null;
}

/** The line below a member: "You" for the current user and the relation, null for neither */
export function memberDetails(userId: number, user: User | undefined, currentUserId: number | null): string | null {
  const details = [userId === currentUserId ? t`You` : null, userRelation(user)].filter((detail) => detail !== null);
  return details.length > 0 ? details.join(" · ") : null;
}

/** The line below the name in the header of the chat info: the kind of group and its members, or the relation */
export function chatInfoSubtitle(chat: ChatWithMembers, users: ReadonlyMap<number, User>, currentUserId: number | null): string | null {
  if (chat.groupChat) return `${chat.isPublic ? t`Public group` : t`Private group`} · ${memberCountText(chat.members.length)}`;
  const otherId = chat.members.find((member) => member.userId !== currentUserId)?.userId;
  return userRelation(otherId === undefined ? undefined : users.get(otherId));
}

/** Whether the member has the "Admin" badge, only in groups */
export function isMemberAdmin(chat: Chat, member: ChatMember): boolean {
  return chat.groupChat && member.admin === true;
}

/** Admins can remove other members (admins too) from private groups */
export function canRemoveMember(chat: Chat, userId: number, isAdmin: boolean, currentUserId: number | null): boolean {
  return isAdmin && chat.groupChat && !chat.isPublic && userId !== currentUserId;
}

/**
 * Admins can make other members admins and remove their admin status, also their own as long as another admin is left.
 * Returns whether the member would become admin, or null if it can't be changed.
 */
export function adminChange(chat: ChatWithMembers, member: ChatMember, isAdmin: boolean, currentUserId: number | null): boolean | null {
  if (!isAdmin || !chat.groupChat) return null;
  if (member.userId !== currentUserId) return member.admin !== true;
  const otherAdmins = chat.members.filter((other) => other.admin === true && other.userId !== currentUserId);
  return otherAdmins.length > 0 ? false : null;
}

/** The title and message of the confirmation before leaving a group */
export function leaveGroupConfirmation(
  chat: ChatWithMembers,
  currentUserId: number | null,
): { title: string; message: string } {
  const memberCount = chat.members.length;
  const rejoin =
    chat.isPublic || memberCount <= 1
      ? t`You can join it again in the public groups, as long as it has members.`
      : t`Only an admin can add you again.`;
  const isOnlyAdmin =
    isChatAdmin(chat, currentUserId) &&
    !chat.members.some((member) => member.admin === true && member.userId !== currentUserId);
  return {
    title: memberCount <= 1 ? t`Leave and delete the group?` : t`Leave the group?`,
    message:
      isOnlyAdmin && memberCount > 1
        ? `${rejoin} ${t`You're its only admin, so a random member becomes admin.`}`
        : rejoin,
  };
}

/** The footer below the name and image of a group */
export function groupFooter(isPublic: boolean): string {
  return isPublic
    ? t`Public group: everyone can find and join it. Members can't be added or removed.`
    : t`Private group: only its members can see it, and its admins can add and remove members.`;
}

/** A valid group name: trimmed, not empty and at most 25 characters */
export function isValidGroupName(name: string): boolean {
  const trimmed = name.trim();
  return trimmed !== "" && characterCount(trimmed) <= MAX_GROUP_NAME_LENGTH;
}

// MARK: - Report (ReportAlert)

/** A user, group chat or message to report (ReportTarget of ReportAlert.swift) */
export type ReportTarget =
  /**
   * With `blocks` the user is blocked as well ("Block and report…"). `profile` is for users that aren't stored yet,
   * e.g. the sender of a friend request.
   */
  | { kind: "user"; id: number; username: string; profile?: UserDTO | null; blocks?: boolean }
  | { kind: "chat"; id: number; name: string }
  /** With `deletes` the message is deleted for everyone after the report ("Delete and report…", for group admins). */
  | { kind: "message"; id: number; senderName: string | null; deletes?: boolean };

export function reportTitle(target: ReportTarget): string {
  switch (target.kind) {
    case "user":
      return t`Report ${target.username}`;
    case "chat":
      return t`Report ${target.name}`;
    case "message":
      return target.senderName === null ? t`Report message` : t`Report message from ${target.senderName}`;
  }
}

export function reportMessage(target: ReportTarget): string {
  if (target.kind === "user" && target.blocks) return t`They will be blocked as well. The report is reviewed within 24 hours.`;
  if (target.kind === "message" && target.deletes) return t`It will be deleted for everyone as well. The report is reviewed within 24 hours.`;
  return t`The report is reviewed within 24 hours.`;
}

/** The reason as it is sent: trimmed and at most 500 characters. Null if it is empty. */
export function reportReason(text: string): string | null {
  const trimmed = text.trim();
  return trimmed === "" ? null : prefixCharacters(trimmed, MAX_REPORT_REASON_LENGTH);
}

// MARK: - Public groups (PublicGroupsView)

/** The most recently active first, filtered by name */
export function filterPublicGroups(groups: readonly ChatDTO[], search: string): ChatDTO[] {
  const activity = (group: ChatDTO) => Date.parse(group.latestMessageTimestamp ?? group.createdAt) || 0;
  const sorted = [...groups].sort((a, b) => activity(b) - activity(a));
  const query = search.trim().toLocaleLowerCase();
  if (query === "") return sorted;
  return sorted.filter((group) => (group.name ?? "").toLocaleLowerCase().includes(query));
}

export function memberCountText(count: number): string {
  return t`${count} members`;
}

/**
 * The warning before joining a public group with members the user blocked, null if there are none. Blocking only
 * hides the direct chat, so in a group both see each other's messages.
 */
export function blockedMembersWarning(group: ChatDTO, blockedUsers: readonly User[], locale: string = appLocale()): string | null {
  const memberIds = new Set(group.members.map((member) => member.userId));
  const names = blockedUsers.filter((user) => memberIds.has(user.serverId)).map((user) => user.username);
  if (names.length === 0) return null;
  const list = new Intl.ListFormat(locale, { type: "conjunction" }).format(names);
  return names.length === 1
    ? t`${list}, who you blocked, is a member of this group. In a group you see each other's messages.`
    : t`${list}, who you blocked, are members of this group. In a group you see each other's messages.`;
}

/** The friends screen loads the friend requests again this often while it is visible (the backend allows 30 a minute) */
export const FRIEND_REQUESTS_REFRESH_MS = 15_000;

/**
 * Whether a sent friend request is gone in the requests loaded again (accepted or declined on the other device), so
 * the friends have to be synced: the new friend appears in the list.
 */
export function sentRequestsAnswered(previousReceiverIds: readonly number[], receiverIds: readonly number[]): boolean {
  const current = new Set(receiverIds);
  return previousReceiverIds.some((id) => !current.has(id));
}

/** The chat routes that poll the chats: the chat list and every chat screen, not the AI chats (server-only data) */
export function pollsChats(pathname: string): boolean {
  return (pathname === "/chat" || pathname.startsWith("/chat/")) && !/^\/chat\/ai(\/|$)/.test(pathname);
}
