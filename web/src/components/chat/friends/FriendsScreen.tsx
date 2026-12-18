"use client";

import { Camera, QrCode } from "lucide-react";
import { useState } from "react";

import { ActionSheet } from "@/components/ui/ActionSheet";
import { FormPage } from "@/components/ui/Form";
import { MessageAlert } from "@/components/ui/Alert";
import { ReportDialog } from "@/components/chat/ReportDialog";
import { t } from "@/lib/i18n";

import { AddFriendSection } from "./AddFriendSection";
import { FriendRequestsSection, SentRequestsSection } from "./FriendRequestsSection";
import { FriendsListSection } from "./FriendsListSection";
import { MyQrCodeSheet } from "./MyQrCodeSheet";
import { ScanQrCodeSheet } from "./ScanQrCodeSheet";
import { useContextMenu } from "./use-context-menu";
import { useFriendsScreen } from "./use-friends-screen";

/**
 * Port of FriendsView.swift: finding users by their username (also with a friend link or its QR code), the received
 * and sent friend requests and the friends, from which a direct chat is started. The toolbar opens the user's own QR
 * code and the scanner for the code of others.
 */
export function FriendsScreen() {
  const screen = useFriendsScreen();
  const contextMenu = useContextMenu();
  const { busyIds, confirmationDialog, askToConfirm, report } = screen;
  const [showsMyQrCode, setShowsMyQrCode] = useState(false);
  const [showsScanner, setShowsScanner] = useState(false);

  return (
    <FormPage
      title={t`Friends`}
      back={{ href: "/chat", label: t`Chats` }}
      trailing={
        <>
          <button type="button" aria-label={t`My QR code`} className="active:opacity-50" onClick={() => setShowsMyQrCode(true)}>
            <QrCode size={23} aria-hidden />
          </button>
          <button type="button" aria-label={t`Scan QR code`} className="active:opacity-50" onClick={() => setShowsScanner(true)}>
            <Camera size={24} aria-hidden />
          </button>
        </>
      }
    >
      <AddFriendSection
        searchText={screen.searchText}
        onChangeSearchText={screen.changeSearchText}
        isSearching={screen.isSearching}
        onSearch={() => void screen.search()}
        foundUser={screen.foundUser}
        foundUserStatus={screen.statusOf}
        searchMessage={screen.searchMessage}
        onAdd={(userId) => void screen.sendRequest(userId)}
        onCancelRequest={(userId) => void screen.cancelRequest(userId)}
        onReport={(user) => report({ kind: "user", id: user.id, username: user.username })}
        openContextMenu={contextMenu.open}
      />

      <FriendRequestsSection
        requests={screen.requests}
        requestsError={screen.requestsError}
        busyIds={busyIds}
        onAnswer={(request, accept) => void screen.answer(request, accept)}
        onReport={({ sender }) => report({ kind: "user", id: sender.id, username: sender.username })}
        onBlock={({ sender }) => askToConfirm({ kind: "block", id: sender.id, username: sender.username, profile: sender })}
        openContextMenu={contextMenu.open}
      />

      <SentRequestsSection
        sentRequests={screen.sentRequests}
        busyIds={busyIds}
        onCancel={(userId) => void screen.cancelRequest(userId)}
      />

      <FriendsListSection
        friends={screen.friends}
        busyIds={busyIds}
        onMessage={(friend) => void screen.openChat(friend.serverId)}
        onRemove={(friend) => askToConfirm({ kind: "remove", id: friend.serverId, username: friend.username })}
        onReport={(friend) => report({ kind: "user", id: friend.serverId, username: friend.username })}
        onBlock={(friend) => askToConfirm({ kind: "block", id: friend.serverId, username: friend.username, profile: null })}
        openContextMenu={contextMenu.open}
      />

      <MyQrCodeSheet open={showsMyQrCode} onClose={() => setShowsMyQrCode(false)} />
      <ScanQrCodeSheet
        open={showsScanner}
        onClose={() => setShowsScanner(false)}
        onScan={(username) => {
          setShowsScanner(false);
          screen.searchFor(username);
        }}
      />

      {contextMenu.sheet}
      <ActionSheet
        open={confirmationDialog !== null}
        title={confirmationDialog?.title ?? ""}
        message={confirmationDialog?.message}
        buttons={confirmationDialog?.buttons ?? []}
        onClose={screen.closeConfirmation}
      />
      <ReportDialog target={screen.reportTarget} onClose={screen.closeReport} block={screen.blockAndRemoveRequest} />
      <MessageAlert title={t`Something went wrong`} message={screen.error} onClose={screen.clearError} />
    </FormPage>
  );
}
