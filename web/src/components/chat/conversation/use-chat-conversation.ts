"use client";

import { useEffect, useRef, useState } from "react";

import { scrollToBottom } from "@/components/chat/ChatScreen";
import { photoUpload } from "@/components/chat/image-upload";
import type { ReportTarget } from "@/components/chat/ReportDialog";
import type { ActionSheetButton } from "@/components/ui/ActionSheet";
import { errorMessage, type ImageUpload } from "@/lib/api";
import { deleteMessage } from "@/lib/chat/actions";
import { currentPosition, LocationProblemError } from "@/lib/current-position";
import { closeChatNotifications } from "@/lib/pwa/push";
import { canSendText, isChatAdmin } from "@/lib/domain/chat-feature";
import { messageMenuActions } from "@/lib/domain/chat-screens";
import { formatCoordinates, messageLocation, type Coordinates, type LocationProblem } from "@/lib/domain/location";
import { setChatInput, useChatMessages, useCurrentUserId, useUsersById } from "@/lib/repo";
import {
  markChatRead,
  OPEN_CHAT_POLL_INTERVAL_MS,
  sendChatLocation,
  sendChatMessage,
  sendChatPhoto,
  useChatMembersRefresh,
  useChatPolling,
} from "@/lib/sync";
import type { ChatWithMembers, Message } from "@/types/models";
import { t } from "@/lib/i18n";

/** The draft is stored a moment after the last change, not for every character */
const DRAFT_SAVE_DELAY_MS = 500;

/**
 * The state and actions of ChatView.swift: the messages, the draft (stored in `Chat.input`), sending text, photos and
 * the current position, the menu of a message and polling while the chat is open.
 */
export function useChatConversation(chat: ChatWithMembers) {
  const chatId = chat.serverId;
  const messages = useChatMessages(chatId);
  const users = useUsersById();
  const currentUserId = useCurrentUserId();
  const isAdmin = isChatAdmin(chat, currentUserId);

  /** What the user typed, null until they changed it: the stored input is shown then */
  const [draft, setDraft] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);
  const [isSendingPhoto, setIsSendingPhoto] = useState(false);
  /** The picked photo, shown with a caption field before it's sent */
  const [photoToSend, setPhotoToSend] = useState<{ upload: ImageUpload; url: string } | null>(null);
  /** The current position is being determined, for "Current Position" in the + menu */
  const [isLocating, setIsLocating] = useState(false);
  /** The determined position, shown before it's sent */
  const [locationToSend, setLocationToSend] = useState<Coordinates | null>(null);
  const [isSendingLocation, setIsSendingLocation] = useState(false);
  /** Why the position can't be sent, shown as an alert */
  const [locationProblem, setLocationProblem] = useState<LocationProblem | null>(null);
  /** The hash of the photo shown in full screen */
  const [viewedPhoto, setViewedPhoto] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  /** The message whose menu is open (long press or right click) */
  const [menuMessage, setMenuMessage] = useState<Message | null>(null);
  const [reportTarget, setReportTarget] = useState<ReportTarget | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  /** The text that was sent but not accepted by the server yet */
  const isPending = chat.inputUUID !== null;
  const text = draft ?? (isPending ? "" : chat.input);
  const canSend = canSendText(text, { isSending, isPending });
  /** The position that was sent but not accepted by the server yet */
  const pendingLocation: Coordinates | null =
    chat.pendingLocationUUID != null && chat.pendingLatitude != null && chat.pendingLongitude != null
      ? { latitude: chat.pendingLatitude, longitude: chat.pendingLongitude }
      : null;

  // The draft is stored shortly after typing and when leaving, so it's still there after a reload
  const latest = useRef({ draft, isPending });
  useEffect(() => {
    latest.current = { draft, isPending };
  });
  useEffect(() => {
    if (draft === null || isPending) return;
    const timer = setTimeout(() => void setChatInput(chatId, draft).catch(() => {}), DRAFT_SAVE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [chatId, draft, isPending]);
  useEffect(() => {
    const save = () => {
      const { draft, isPending } = latest.current;
      if (draft !== null && !isPending) void setChatInput(chatId, draft).catch(() => {});
    };
    const onVisibility = () => document.visibilityState === "hidden" && save();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      save();
    };
  }, [chatId]);

  // No push updates yet, so an open chat polls for new messages. It's marked as read first, the first poll follows.
  useChatPolling(OPEN_CHAT_POLL_INTERVAL_MS, { immediate: false });
  // The polls don't load known members again, so a changed profile image or friendship would only show after a sync
  useChatMembersRefresh(chatId);

  const lastMessageId = messages?.at(-1)?.serverId;
  // Its notifications are removed while it's open, the service worker doesn't show new ones (PushService.chatDidOpen)
  useEffect(() => {
    void closeChatNotifications(chatId);
  }, [chatId, lastMessageId]);

  // A new message: scrolled to and marked as read (failures are ignored, it's tried again the next time)
  useEffect(() => {
    void markChatRead(chatId);
    scrollToBottom(scrollRef.current);
  }, [chatId, lastMessageId]);
  const hasPendingLocation = pendingLocation !== null;
  useEffect(() => {
    scrollToBottom(scrollRef.current);
  }, [isPending, hasPendingLocation]);

  // If the server can't be reached, the message stays queued and is sent by the next sync. One the server rejects is
  // shown in the "Not saved" alert of the sync.
  const retry = async () => {
    setIsSending(true);
    try {
      const sent = await sendChatMessage(chatId);
      // A rejected message stays in the input field, without its UUID
      if (sent && sent.inputUUID === null && sent.input !== "") {
        setDraft((current) => (current === null || current === "" ? sent.input : current));
      }
    } catch (caught) {
      console.error("Sending a message failed", caught);
    } finally {
      setIsSending(false);
    }
  };

  const send = async () => {
    if (!canSend) return;
    await setChatInput(chatId, text.trim());
    setDraft("");
    await retry();
  };

  const pickPhoto = async (file: File) => {
    const upload = await photoUpload(file);
    if (!upload) {
      setError(t`The photo could not be loaded.`);
      return;
    }
    setPhotoToSend({ upload, url: URL.createObjectURL(upload.data) });
  };

  const sendPhoto = async (upload: ImageUpload, caption: string | null) => {
    setIsSendingPhoto(true);
    try {
      await sendChatPhoto(chatId, upload, caption);
    } catch (caught) {
      setError(t`The photo could not be sent: ${errorMessage(caught)}`);
    } finally {
      setIsSendingPhoto(false);
    }
  };

  /** Determines the current position and shows it before it's sent, or why it can't be sent */
  const locate = async () => {
    setIsLocating(true);
    try {
      setLocationToSend(await currentPosition());
    } catch (caught) {
      setLocationProblem(caught instanceof LocationProblemError ? caught.problem : "unavailable");
    } finally {
      setIsLocating(false);
    }
  };

  /**
   * Sends a position (the shown one, or the pending one again). If the server can't be reached it stays queued, one
   * the server rejects is shown in the "Not saved" alert of the sync.
   */
  const sendLocation = async (location: Coordinates) => {
    setIsSendingLocation(true);
    try {
      await sendChatLocation(chatId, location.latitude, location.longitude);
    } catch (caught) {
      console.error("Sending a location failed", caught);
    } finally {
      setIsSendingLocation(false);
    }
  };

  const sendComposedLocation = () => {
    if (!locationToSend) return;
    const location = locationToSend;
    setLocationToSend(null);
    void sendLocation(location);
  };

  const retryLocation = () => {
    if (pendingLocation) void sendLocation(pendingLocation);
  };

  const removeMessage = async (message: Message) => {
    try {
      await deleteMessage(message.serverId);
    } catch (caught) {
      setDeleteError(errorMessage(caught));
    }
  };

  /** The buttons of the menu of a message, see `messageMenuActions` */
  const menuButtons = (message: Message): ActionSheetButton[] => {
    const report = (deletes: boolean) =>
      setReportTarget({
        kind: "message",
        id: message.serverId,
        senderName: (message.senderId !== null && users?.get(message.senderId)?.username) || null,
        deletes,
      });
    return messageMenuActions(message, currentUserId, isAdmin).map((action): ActionSheetButton => {
      switch (action) {
        case "copy":
          return { label: t`Copy`, onSelect: () => void navigator.clipboard?.writeText(copyText(message)).catch(() => {}) };
        case "delete":
          return { label: t`Delete for everyone`, destructive: true, onSelect: () => void removeMessage(message) };
        case "deleteAndReport":
          return { label: t`Delete and report…`, destructive: true, onSelect: () => report(true) };
        case "report":
          return { label: t`Report…`, destructive: true, onSelect: () => report(false) };
      }
    });
  };

  const openMenu = (message: Message) => {
    if (menuButtons(message).length > 0) setMenuMessage(message);
  };

  const closePhotoCompose = () => {
    if (photoToSend) URL.revokeObjectURL(photoToSend.url);
    setPhotoToSend(null);
  };

  /** Sends the picked photo with the caption of the compose sheet */
  const sendComposedPhoto = (caption: string | null) => {
    if (!photoToSend) return;
    const { upload } = photoToSend;
    closePhotoCompose();
    void sendPhoto(upload, caption);
  };

  return {
    messages,
    users,
    currentUserId,
    scrollRef,
    isPending,
    text,
    setDraft,
    canSend,
    isSending,
    isSendingPhoto,
    send,
    retry,
    isLocating,
    locate,
    locationToSend,
    closeLocationCompose: () => setLocationToSend(null),
    sendComposedLocation,
    pendingLocation,
    isSendingLocation,
    retryLocation,
    locationProblem,
    clearLocationProblem: () => setLocationProblem(null),
    pickPhoto,
    photoToSend,
    closePhotoCompose,
    sendComposedPhoto,
    viewedPhoto,
    setViewedPhoto,
    error,
    clearError: () => setError(null),
    deleteError,
    clearDeleteError: () => setDeleteError(null),
    menuMessage,
    menuButtons,
    openMenu,
    closeMenu: () => setMenuMessage(null),
    reportTarget,
    closeReport: () => setReportTarget(null),
  };
}

/** What "Copy" copies: the text, or the coordinates of a location (its content is the fallback text for older apps) */
function copyText(message: Message): string {
  const location = messageLocation(message);
  return location ? formatCoordinates(location) : (message.content ?? "");
}
