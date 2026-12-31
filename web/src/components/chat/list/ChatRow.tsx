"use client";

import { Bell, BellOff } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

import { ChatImage } from "@/components/chat/images";
import { MessageAlert } from "@/components/ui/Alert";
import { ContextPreview } from "@/components/ui/ContextPreview";
import { SwipeAction } from "@/components/ui/SwipeAction";
import { afterOverlayClose } from "@/components/ui/overlay";
import { useLongPressMenu } from "@/components/ui/use-long-press-menu";
import { errorMessage } from "@/lib/api";
import { setChatMuted } from "@/lib/chat/actions";
import { chatTitle, chatLastActivity } from "@/lib/domain/chat";
import { chatPreview, formatChatListDate } from "@/lib/domain/chat-feature";
import type { ChatListItem } from "@/lib/repo";
import type { User } from "@/types/models";
import { t } from "@/lib/i18n";

import { ChatPreview } from "./ChatPreview";

/**
 * ChatRowView of ChatsView.swift: image, name, preview of the latest message and the unread count. A long press or a
 * right click shows the latest messages, which open the chat, above the mute button; a swipe only the mute button.
 */
export function ChatRow({
  item: { chat, unread },
  users,
  currentUserId,
}: {
  item: ChatListItem;
  users: Map<number, User>;
  currentUserId: number | null;
}) {
  const title = chatTitle(chat, users, currentUserId);
  const hasUnread = unread > 0;
  const router = useRouter();
  const [showsPreview, setShowsPreview] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isChangingMuted = useRef(false);
  const longPress = useLongPressMenu(() => setShowsPreview(true));

  const muted = chat.muted ?? false;
  const muteIcon = muted ? Bell : BellOff;
  const toggleMuted = async () => {
    if (isChangingMuted.current) return;
    isChangingMuted.current = true;
    try {
      await setChatMuted(chat.serverId, !muted);
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      isChangingMuted.current = false;
    }
  };

  return (
    <li className="group/row">
      <SwipeAction label={muted ? t`Unmute` : t`Mute`} icon={muteIcon} disabled={showsPreview} onSelect={() => void toggleMuted()}>
        <div
          {...longPress}
          // No text selection or iOS callout of the link on the long press
          className="relative flex select-none items-center gap-3 px-4 py-2.5 [-webkit-touch-callout:none] hover:bg-field/15 active:bg-field/40"
        >
          <Link href={`/chat/${chat.serverId}`} prefetch={false} className="absolute inset-0" aria-label={title} />
          <ChatImage chat={chat} users={users} currentUserId={currentUserId} size={52} />
          <div className="pointer-events-none flex min-w-0 flex-1 flex-col gap-[3px]">
            <div className="flex items-baseline gap-2">
              <span className={`truncate ${hasUnread ? "font-bold" : "font-semibold"}`}>{title}</span>
              {chat.muted && <BellOff size={12} strokeWidth={2.5} className="shrink-0 self-center text-secondary-label" aria-label={t`Muted`} />}
              <span className="flex-1" />
              <span className={`shrink-0 text-caption1 ${hasUnread ? "font-semibold text-app" : "text-secondary-label"}`}>
                {formatChatListDate(chatLastActivity(chat))}
              </span>
            </div>
            <div className="flex items-start gap-2">
              <span
                className={`line-clamp-2 flex-1 break-words text-subheadline ${hasUnread ? "font-medium text-foreground" : "text-secondary-label"}`}
              >
                {chatPreview(chat, users, currentUserId) ?? t`No messages yet`}
              </span>
              {hasUnread && (
                <span className="shrink-0 rounded-full bg-app px-[7px] py-[2px] text-caption1 font-bold text-app-foreground">{unread}</span>
              )}
            </div>
          </div>
          <span className="absolute bottom-0 inset-s-[80px] inset-e-0 h-px bg-separator group-last/row:hidden" aria-hidden />
        </div>
      </SwipeAction>

      {/* Not in the row: its presses would bubble to the handlers of the row */}
      <ContextPreview
        open={showsPreview}
        onClose={() => setShowsPreview(false)}
        label={title}
        tapAction={{ label: t`Open`, onSelect: () => afterOverlayClose(() => router.push(`/chat/${chat.serverId}`)) }}
        actions={[{ label: muted ? t`Unmute chat` : t`Mute chat`, icon: muteIcon, onSelect: () => void toggleMuted() }]}
      >
        <ChatPreview chat={chat} users={users} currentUserId={currentUserId} />
      </ContextPreview>
      <MessageAlert title={t`Something went wrong`} message={error} onClose={() => setError(null)} />
    </li>
  );
}
