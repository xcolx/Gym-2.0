"use client";

import { Fragment } from "react";

import { ChatImage } from "@/components/chat/images";
import { DaySeparator, MessageBubble } from "@/components/chat/messages";
import { chatTitle } from "@/lib/domain/chat";
import { messageRows } from "@/lib/domain/chat-feature";
import { useChatMessages } from "@/lib/repo";
import type { ChatWithMembers, User } from "@/types/models";
import { t } from "@/lib/i18n";

/** More than fit in the preview */
const MESSAGE_COUNT = 20;
const nothing = () => {};

/**
 * ChatPreviewView of ChatView.swift: the image, the name and the latest messages of a chat, shown by a long press on it
 * in the list. It doesn't mark the messages as read.
 */
export function ChatPreview({
  chat,
  users,
  currentUserId,
}: {
  chat: ChatWithMembers;
  users: Map<number, User>;
  currentUserId: number | null;
}) {
  const messages = useChatMessages(chat.serverId);
  return (
    // A tap anywhere is one on the preview, not on a photo or a location
    <div inert>
      <div className="flex items-center gap-2.5 bg-cell px-4 py-2.5">
        <ChatImage chat={chat} users={users} currentUserId={currentUserId} size={36} isInteractive={false} />
        <span className="truncate text-headline font-semibold">{chatTitle(chat, users, currentUserId)}</span>
      </div>
      {messages?.length === 0 && <p className="py-10 text-center text-secondary-label">{t`No messages yet`}</p>}
      {messages !== undefined && messages.length > 0 && (
        // Less than the height of ContextPreview below the name. Older messages are cut off at the top.
        <div className="flex max-h-[calc(65dvh-56px)] flex-col justify-end overflow-hidden">
          <div className="flex shrink-0 flex-col px-4 pb-3">
            {messageRows(messages.slice(-MESSAGE_COUNT), chat, users, currentUserId, false).map(
              ({ message, daySeparator, isOwn, senderName, startsRun, endsRun }) => (
                <Fragment key={message.serverId}>
                  {daySeparator && <DaySeparator date={daySeparator} />}
                  <div className={startsRun ? "pt-2.5" : "pt-0.5"}>
                    <MessageBubble
                      message={message}
                      isOwn={isOwn}
                      senderName={senderName}
                      startsRun={startsRun}
                      endsRun={endsRun}
                      onTapPhoto={nothing}
                      onOpenMenu={nothing}
                    />
                  </div>
                </Fragment>
              ),
            )}
          </div>
        </div>
      )}
    </div>
  );
}
