"use client";

import { useRouter } from "next/navigation";
import { Clock, Hand, MessageSquareWarning, UserMinus, UserPlus } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

import type { MenuItem } from "@/components/chat/chat-controls";
import type { ReportTarget } from "@/components/chat/ReportDialog";
import { errorMessage, friendApi } from "@/lib/api";
import { blockUser, cancelFriendRequest, deleteChat, removeFriend, sendFriendRequest } from "@/lib/chat/actions";
import { profileConfirmation, type ProfileConfirmation } from "@/lib/domain/chat-confirmations";
import type { ProfileOrigin } from "@/lib/domain/user-profile";
import { popTo } from "@/lib/navigation";
import { useCurrentUserId, useDirectChat } from "@/lib/repo";
import { t } from "@/lib/i18n";

import { useUserStats } from "./use-user-stats";

/** The state and actions of UserProfileView.swift. All actions need a connection. */
export function useUserProfile(userId: number, origin: ProfileOrigin) {
  const router = useRouter();
  const currentUserId = useCurrentUserId();
  const { user, profile, state: stats, retry } = useUserStats(userId);
  const chat = useDirectChat(userId);

  const [isRequested, setIsRequested] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<ProfileConfirmation | null>(null);
  const [reportTarget, setReportTarget] = useState<ReportTarget | null>(null);

  const isFriend = user?.isFriend ?? false;
  const isBlocked = user?.isBlocked ?? false;
  // The stored user is kept up to date by the sync, the loaded profile is for users who aren't stored
  const shown = user ?? profile;
  const username = shown?.username ?? "";

  /** Whether the current user's friend request waits for an answer. Unknown offline, "Add friend" is shown then. */
  const loadRequest = useCallback(async () => {
    try {
      const requests = await friendApi.sentFriendRequests();
      setIsRequested(requests.some((request) => request.receiver.id === userId));
    } catch {
      setIsRequested(false);
    }
  }, [userId]);

  const isLoaded = user !== undefined;
  useEffect(() => {
    if (!isLoaded || isFriend || isBlocked) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the state is only set after the request's await
    void loadRequest();
  }, [isLoaded, isFriend, isBlocked, loadRequest]);

  const run = async (action: () => Promise<void>) => {
    if (isBusy) return;
    setIsBusy(true);
    setMessage(null);
    try {
      await action();
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setIsBusy(false);
    }
  };

  /** The private chat is gone or hidden: back to the chats if the profile was opened from it */
  const didCloseChat = () => {
    if (origin.kind === "chat") popTo(router, "/chat");
  };

  const block = async () => {
    // The profile stores a user that isn't stored yet, so they are listed in the blocked users right away
    await blockUser(userId, { profile: user ? null : profile });
    didCloseChat();
  };

  const remove = async () => {
    if (!chat) return;
    setIsDeleting(true);
    try {
      await deleteChat(chat.serverId);
      didCloseChat();
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setIsDeleting(false);
    }
  };

  const friendAction: MenuItem = isFriend
    ? {
        label: t`Remove friend`,
        icon: UserMinus,
        destructive: true,
        onSelect: () => setConfirmation({ kind: "remove", id: userId, username }),
      }
    : isRequested
      ? {
          label: t`Cancel request`,
          icon: Clock,
          onSelect: () =>
            void run(async () => {
              await cancelFriendRequest(userId);
              setIsRequested(false);
            }),
        }
      : {
          label: t`Add friend`,
          icon: UserPlus,
          onSelect: () =>
            void run(async () => {
              setMessage(await sendFriendRequest(userId));
              await loadRequest();
            }),
        };
  const reportAction: MenuItem = {
    label: t`Report…`,
    icon: MessageSquareWarning,
    destructive: true,
    onSelect: () => setReportTarget({ kind: "user", id: userId, username }),
  };
  const blockAction: MenuItem = {
    label: t`Block`,
    icon: Hand,
    destructive: true,
    onSelect: () => setConfirmation({ kind: "block", id: userId, username, profile: null }),
  };

  return {
    /** Undefined while loading */
    isLoaded: isLoaded && chat !== undefined,
    /** Null if the user isn't stored and their profile isn't loaded (yet) */
    shown,
    isCurrentUser: userId === currentUserId,
    user,
    stats,
    retry,
    chat: chat ?? null,
    actions: isBlocked ? [reportAction] : [friendAction, blockAction, reportAction],
    isBusy,
    message,
    error,
    setError,
    clearError: () => setError(null),
    confirmationDialog: profileConfirmation(confirmation, {
      removeFriend: () => void run(() => removeFriend(userId)),
      block: () => void run(block),
      blockAndReport: () => setReportTarget({ kind: "user", id: userId, username, blocks: true }),
      deleteChat: () => void remove(),
    }),
    askToDeleteChat: () => setConfirmation({ kind: "deleteChat" }),
    closeConfirmation: () => setConfirmation(null),
    reportTarget,
    closeReport: () => setReportTarget(null),
    blockFromReport: block,
    isDeleting,
  };
}
