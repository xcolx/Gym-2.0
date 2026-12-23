"use client";

import Link from "next/link";
import { MessageSquareWarning, MessagesSquare } from "lucide-react";
import { Fragment } from "react";

import { PhotoViewer } from "@/components/ui/PhotoViewer";
import { PageHeader } from "@/components/ui/Page";
import { BottomAnchoredScroll, ChatScreen } from "@/components/chat/ChatScreen";
import { ContentUnavailable } from "@/components/chat/chat-controls";
import { ActionSheet } from "@/components/ui/ActionSheet";
import { Alert, MessageAlert } from "@/components/ui/Alert";
import { ReportDialog } from "@/components/chat/ReportDialog";
import { ChatImage } from "@/components/chat/images";
import { DaySeparator, MessageBubble } from "@/components/chat/messages";
import { chatTitle, sendingBlockedReason } from "@/lib/domain/chat";
import { memberCountText, messageRows } from "@/lib/domain/chat-feature";
import { locationProblemAlert } from "@/lib/domain/location";
import { useChat } from "@/lib/repo";
import type { ChatWithMembers, User } from "@/types/models";
import { t } from "@/lib/i18n";

import { ChatComposer } from "./ChatComposer";
import { LocationCompose } from "./LocationCompose";
import { PendingMessage } from "./PendingMessage";
import { PhotoCompose } from "./PhotoCompose";
import { useChatConversation } from "./use-chat-conversation";

/** Port of ChatView.swift */
export function ChatConversationScreen({ chatId }: { chatId: number }) {
  const chat = useChat(Number.isInteger(chatId) ? chatId : null);

  if (chat === undefined) return <ChatScreen>{null}</ChatScreen>;
  // Removed by a sync, e.g. after the user was removed from the group
  if (chat === null) {
    return (
      <ChatScreen>
        <PageHeader inline title="" back={{ href: "/chat", label: t`Chats` }} />
        <ContentUnavailable
          icon={MessageSquareWarning}
          title={t`Chat not available`}
          description={t`You're no longer a member of this chat.`}
          className="flex-1"
        />
      </ChatScreen>
    );
  }
  return <ChatConversation chat={chat} />;
}

function ChatConversation({ chat }: { chat: ChatWithMembers }) {
  const conversation = useChatConversation(chat);
  const { messages, users, currentUserId, isPending, isSending, photoToSend, viewedPhoto, menuMessage, pendingLocation } =
    conversation;

  if (messages === undefined || users === undefined) return <ChatScreen>{null}</ChatScreen>;

  const rows = messageRows(messages, chat, users, currentUserId, isPending || pendingLocation !== null);
  const locationProblem = conversation.locationProblem ? locationProblemAlert(conversation.locationProblem) : null;
  const blockedReason = sendingBlockedReason(chat, users, currentUserId);
  const title = chatTitle(chat, users, currentUserId);

  return (
    <ChatScreen>
      <PageHeader
        inline
        title={title}
        back={{ href: "/chat", label: t`Chats` }}
        principal={<TitleButton chat={chat} users={users} currentUserId={currentUserId} title={title} />}
      />

      <div className="relative flex min-h-0 flex-1 flex-col">
        <BottomAnchoredScroll scrollRef={conversation.scrollRef}>
          <div className="flex flex-col px-4 py-2">
            {rows.map(({ message, daySeparator, isOwn, senderName, startsRun, endsRun }) => (
              <Fragment key={message.serverId}>
                {daySeparator && <DaySeparator date={daySeparator} />}
                <div className={startsRun ? "pt-2.5" : "pt-0.5"}>
                  <MessageBubble
                    message={message}
                    isOwn={isOwn}
                    senderName={senderName}
                    startsRun={startsRun}
                    endsRun={endsRun}
                    onTapPhoto={conversation.setViewedPhoto}
                    onOpenMenu={() => conversation.openMenu(message)}
                  />
                </div>
              </Fragment>
            ))}
            {isPending && <PendingMessage text={chat.input} isSending={isSending} onRetry={() => void conversation.retry()} />}
            {pendingLocation && (
              <PendingMessage
                location={pendingLocation}
                isSending={conversation.isSendingLocation}
                onRetry={conversation.retryLocation}
              />
            )}
          </div>
        </BottomAnchoredScroll>
        {messages.length === 0 && !isPending && !pendingLocation && (
          <ContentUnavailable
            icon={MessagesSquare}
            title={t`No messages yet`}
            description={t`Say hi!`}
            className="pointer-events-none absolute inset-0"
          />
        )}
      </div>

      <ChatComposer
        blockedReason={blockedReason}
        text={conversation.text}
        onChangeText={conversation.setDraft}
        isPending={isPending}
        canSend={conversation.canSend}
        isSending={isSending}
        isSendingPhoto={conversation.isSendingPhoto}
        isLocating={conversation.isLocating}
        canSendLocation={pendingLocation === null && !conversation.isSendingLocation}
        onSend={() => void conversation.send()}
        onPickPhoto={(file) => void conversation.pickPhoto(file)}
        onSendLocation={() => void conversation.locate()}
      />

      {viewedPhoto && <PhotoViewer hash={viewedPhoto} onClose={() => conversation.setViewedPhoto(null)} />}
      {photoToSend && (
        <PhotoCompose url={photoToSend.url} onCancel={conversation.closePhotoCompose} onSend={conversation.sendComposedPhoto} />
      )}
      {conversation.locationToSend && (
        <LocationCompose
          location={conversation.locationToSend}
          onCancel={conversation.closeLocationCompose}
          onSend={conversation.sendComposedLocation}
        />
      )}
      <MessageAlert title={t`Not sent`} message={conversation.error} onClose={conversation.clearError} />
      <Alert
        open={locationProblem !== null}
        title={locationProblem?.title ?? ""}
        message={locationProblem?.message}
        buttons={[{ label: "OK", role: "cancel" }]}
        onClose={conversation.clearLocationProblem}
      />
      <ActionSheet
        open={menuMessage !== null}
        title={t`Message`}
        message={menuMessage?.senderId === currentUserId ? t`Deleting removes it for everyone in this chat.` : undefined}
        buttons={menuMessage ? conversation.menuButtons(menuMessage) : []}
        onClose={conversation.closeMenu}
      />
      <MessageAlert title={t`Not deleted`} message={conversation.deleteError} onClose={conversation.clearDeleteError} />
      <ReportDialog target={conversation.reportTarget} onClose={conversation.closeReport} />
    </ChatScreen>
  );
}

/** The image and the name of the chat in the middle of the bar, which open the chat info */
function TitleButton({
  chat,
  users,
  currentUserId,
  title,
}: {
  chat: ChatWithMembers;
  users: Map<number, User>;
  currentUserId: number | null;
  title: string;
}) {
  return (
    <Link
      href={`/chat/${chat.serverId}/info`}
      aria-label={t`${title}, chat info`}
      className="flex min-w-0 items-center gap-2 rounded-full py-1 ps-1 pe-2 hover:bg-field/20 active:opacity-60"
    >
      {/* A tap opens the chat info, not the photo */}
      <ChatImage chat={chat} users={users} currentUserId={currentUserId} size={30} opensPhotoViewer={false} />
      <span className="flex min-w-0 flex-col">
        <span className="truncate text-subheadline font-semibold">{title}</span>
        {chat.groupChat && (
          <span className="truncate text-[11px] leading-[13px] text-secondary-label">{memberCountText(chat.members.length)}</span>
        )}
      </span>
    </Link>
  );
}
