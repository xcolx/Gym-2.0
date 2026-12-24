"use client";

import { LogOut, MessageSquareWarning, Trash2 } from "lucide-react";

import { ActionSheet } from "@/components/ui/ActionSheet";
import { ButtonRow, FormPage, FormSection } from "@/components/ui/Form";
import { ContentUnavailable } from "@/components/chat/chat-controls";
import { MessageAlert } from "@/components/ui/Alert";
import { UserProfileScreen } from "@/components/chat/profile/UserProfileScreen";
import { ReportDialog } from "@/components/chat/ReportDialog";
import { otherMemberId } from "@/lib/domain/chat";
import { chatInfoSubtitle } from "@/lib/domain/chat-feature";
import { useChat, useCurrentUserId, useUsersById } from "@/lib/repo";
import type { ChatWithMembers, User } from "@/types/models";
import { t } from "@/lib/i18n";

import { AddMembersSheet } from "./AddMembersSheet";
import { ChatInfoHeader } from "./ChatInfoHeader";
import { GroupSection } from "./GroupSection";
import { MembersSection } from "./MembersSection";
import { MuteSection } from "./MuteSection";
import { useChatInfo } from "./use-chat-info";
import { useGroupSection } from "./use-group-section";

/** Port of ChatInfoView.swift. All changes need a connection. */
export function ChatInfoScreen({ chatId }: { chatId: number }) {
  const chat = useChat(Number.isInteger(chatId) ? chatId : null);
  const users = useUsersById();
  const currentUserId = useCurrentUserId();

  if (chat === undefined || users === undefined) return null;
  if (chat === null) {
    return (
      <FormPage title="" inline back={{ href: "/chat", label: t`Chats` }}>
        <ContentUnavailable
          icon={MessageSquareWarning}
          title={t`Chat not available`}
          description={t`You're no longer a member of this chat.`}
          className="pt-24"
        />
      </FormPage>
    );
  }
  // A private chat has no info of its own, only the profile of the other member
  const otherId = otherMemberId(chat, currentUserId);
  if (otherId !== null) return <UserProfileScreen userId={otherId} origin={{ kind: "chat", chatId }} />;
  return <GroupInfo chat={chat} users={users} />;
}

/**
 * The members of a group with the friend actions for them, and its name and image. Only its admins can change it, add
 * and remove members of a private group and delete it.
 */
function GroupInfo({ chat, users }: { chat: ChatWithMembers; users: Map<number, User> }) {
  const info = useChatInfo(chat, users);
  const group = useGroupSection(chat, info.setError);
  const chatId = chat.serverId;
  const { isAdmin, title, confirmationDialog, isLeaving, isDeleting, currentUserId } = info;

  return (
    <FormPage title={title} inline back={{ href: `/chat/${chatId}`, label: title }}>
      <FormSection plain>
        <ChatInfoHeader
          chat={chat}
          users={users}
          currentUserId={currentUserId}
          title={title}
          subtitle={chatInfoSubtitle(chat)}
          canChangeImage={isAdmin}
          isSaving={group.isSaving}
          onPickImage={(file) => void group.pick(file)}
        />
      </FormSection>

      {isAdmin && <GroupSection chat={chat} group={group} />}
      <MembersSection
        chat={chat}
        members={info.members}
        users={users}
        currentUserId={currentUserId}
        busyIds={info.busyIds}
        footer={info.message}
        canAddMembers={isAdmin && !chat.isPublic}
        onAddMembers={info.showAddMembers}
        memberActions={info.memberActions}
      />

      <MuteSection chat={chat} onError={info.setError} />

      <FormSection>
        <ButtonRow destructive onClick={() => info.report({ kind: "chat", id: chatId, name: chat.name ?? t`Group` })}>
          <MessageSquareWarning size={20} className="w-6" aria-hidden />
          {t`Report group…`}
        </ButtonRow>
        <ButtonRow
          destructive
          isLoading={isLeaving}
          disabled={isLeaving || isDeleting}
          onClick={() => info.askToConfirm({ kind: "leave" })}
        >
          <LogOut size={20} className="w-6" aria-hidden />
          {t`Leave group`}
        </ButtonRow>
        {isAdmin && (
          <ButtonRow
            destructive
            isLoading={isDeleting}
            disabled={isLeaving || isDeleting}
            onClick={() => info.askToConfirm({ kind: "delete" })}
          >
            <Trash2 size={20} className="w-6" aria-hidden />
            {t`Delete group`}
          </ButtonRow>
        )}
      </FormSection>

      <ActionSheet
        open={confirmationDialog !== null}
        title={confirmationDialog?.title ?? ""}
        message={confirmationDialog?.message}
        buttons={confirmationDialog?.buttons ?? []}
        onClose={info.closeConfirmation}
      />
      <ReportDialog target={info.reportTarget} onClose={info.closeReport} block={info.blockFromReport} />
      {info.showsAddMembers && <AddMembersSheet chat={chat} onClose={info.closeAddMembers} />}
      <MessageAlert title={t`Something went wrong`} message={info.error} onClose={info.clearError} />
    </FormPage>
  );
}
