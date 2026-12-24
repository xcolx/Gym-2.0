// The confirmation dialogs of ChatInfoView.swift, FriendsView.swift and UserProfileView.swift

import type { UserDTO } from "@/lib/api/dto";
import type { ChatWithMembers } from "@/types/models";
import { t } from "@/lib/i18n";
import { leaveGroupConfirmation } from "./chat-feature";

export interface ConfirmationButton {
  label: string;
  onSelect: () => void;
  destructive?: boolean;
}

export interface ConfirmationDialog {
  title: string;
  message: string;
  buttons: ConfirmationButton[];
}

// MARK: - Chat info (groups)

export type ChatInfoConfirmation =
  | { kind: "remove"; id: number; username: string }
  | { kind: "block"; id: number; username: string }
  | { kind: "removeFromGroup"; id: number; username: string }
  | { kind: "leave" }
  | { kind: "delete" };

export interface ChatInfoConfirmationActions {
  removeFriend: (id: number) => void;
  removeFromGroup: (id: number) => void;
  leave: () => void;
  delete: () => void;
  block: (id: number) => void;
  blockAndReport: (id: number, username: string) => void;
}

/** The title, message and buttons of the confirmation dialog of the chat info, null while none is shown */
export function chatInfoConfirmation(
  confirmation: ChatInfoConfirmation | null,
  chat: ChatWithMembers,
  currentUserId: number | null,
  actions: ChatInfoConfirmationActions,
): ConfirmationDialog | null {
  switch (confirmation?.kind) {
    case undefined:
      return null;
    case "remove":
      return {
        title: t`Remove ${confirmation.username} as a friend?`,
        message: t`You can't send each other messages in your direct chat anymore until you're friends again.`,
        buttons: [{ label: t`Remove friend`, destructive: true, onSelect: () => actions.removeFriend(confirmation.id) }],
      };
    case "block":
      return {
        title: t`Block ${confirmation.username}?`,
        message:
          t`They can't send you friend requests or direct messages anymore, and your direct chat with them is hidden. You can unblock them in the settings.`,
        buttons: [
          { label: t`Block`, destructive: true, onSelect: () => actions.block(confirmation.id) },
          {
            label: t`Block and report…`,
            destructive: true,
            onSelect: () => actions.blockAndReport(confirmation.id, confirmation.username),
          },
        ],
      };
    case "removeFromGroup":
      return {
        title: t`Remove ${confirmation.username} from the group?`,
        message: t`They can't see the group anymore. An admin can add them again.`,
        buttons: [{ label: t`Remove from group`, destructive: true, onSelect: () => actions.removeFromGroup(confirmation.id) }],
      };
    case "leave": {
      const { title, message } = leaveGroupConfirmation(chat, currentUserId);
      return { title, message, buttons: [{ label: t`Leave group`, destructive: true, onSelect: actions.leave }] };
    }
    case "delete":
      return {
        title: t`Delete the group?`,
        message: t`The group and all its messages are deleted for all members.`,
        buttons: [{ label: t`Delete group`, destructive: true, onSelect: actions.delete }],
      };
  }
}

// MARK: - Friends

export type FriendsConfirmation =
  | { kind: "remove"; id: number; username: string }
  | { kind: "block"; id: number; username: string; profile: UserDTO | null };

export interface FriendsConfirmationActions {
  removeFriend: (id: number) => void;
  block: (id: number, profile: UserDTO | null) => void;
  blockAndReport: (id: number, username: string, profile: UserDTO | null) => void;
}

/** The title, message and buttons of the confirmation dialog of the friends screen, null while none is shown */
export function friendsConfirmation(
  confirmation: FriendsConfirmation | null,
  actions: FriendsConfirmationActions,
): ConfirmationDialog | null {
  switch (confirmation?.kind) {
    case undefined:
      return null;
    case "remove":
      return {
        title: t`Remove ${confirmation.username} as a friend?`,
        message: t`You can't send each other messages in your direct chat anymore until you're friends again.`,
        buttons: [{ label: t`Remove friend`, destructive: true, onSelect: () => actions.removeFriend(confirmation.id) }],
      };
    case "block":
      return {
        title: t`Block ${confirmation.username}?`,
        message:
          t`They can't send you friend requests or messages anymore, and your chat with them is hidden. You can unblock them in the settings.`,
        buttons: [
          { label: t`Block`, destructive: true, onSelect: () => actions.block(confirmation.id, confirmation.profile) },
          {
            label: t`Block and report…`,
            destructive: true,
            onSelect: () => actions.blockAndReport(confirmation.id, confirmation.username, confirmation.profile),
          },
        ],
      };
  }
}

// MARK: - Profile of a user

export type ProfileConfirmation = FriendsConfirmation | { kind: "deleteChat" };

/** The title, message and buttons of the confirmation dialog of a profile, null while none is shown */
export function profileConfirmation(
  confirmation: ProfileConfirmation | null,
  actions: FriendsConfirmationActions & { deleteChat: () => void },
): ConfirmationDialog | null {
  if (confirmation?.kind !== "deleteChat") return friendsConfirmation(confirmation, actions);
  return {
    title: t`Delete the chat?`,
    message: t`The chat and all its messages are deleted for both of you.`,
    buttons: [{ label: t`Delete chat`, destructive: true, onSelect: actions.deleteChat }],
  };
}
