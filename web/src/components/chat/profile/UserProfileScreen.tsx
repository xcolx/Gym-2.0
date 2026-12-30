"use client";

import { ChartNoAxesColumn, EyeOff, Trash2, UserRoundX } from "lucide-react";

import { ContentUnavailable } from "@/components/chat/chat-controls";
import { MuteSection } from "@/components/chat/info/MuteSection";
import { ReportDialog } from "@/components/chat/ReportDialog";
import { TotalsGrid } from "@/components/stats/TotalsGrid";
import { ActionSheet } from "@/components/ui/ActionSheet";
import { MessageAlert } from "@/components/ui/Alert";
import { ButtonRow, FormPage, FormRow, FormSection } from "@/components/ui/Form";
import { ProfileIcon } from "@/components/ui/ProfileIcon";
import { Spinner } from "@/components/ui/controls";
import { chatTitle } from "@/lib/domain/chat";
import { userRelation } from "@/lib/domain/chat-feature";
import { seriesOfStats, totalOf } from "@/lib/domain/stats-comparison";
import { comparisonHref, profileOriginHref, type ProfileOrigin } from "@/lib/domain/user-profile";
import { useChat, useCurrentUserId, useUsersById } from "@/lib/repo";
import { t } from "@/lib/i18n";

import { ActionTiles } from "./ActionTiles";
import { useUserProfile } from "./use-user-profile";
import type { UserStatsState } from "./use-user-stats";

/**
 * Port of UserProfileView.swift: another user with the friend actions and, if they share them, the totals of their
 * workouts, which open the comparison with the current user's. With a private chat also its mute and delete buttons.
 */
export function UserProfileScreen({ userId, origin }: { userId: number; origin: ProfileOrigin }) {
  const profile = useUserProfile(userId, origin);
  const backLabel = useOriginTitle(origin);
  const { shown, user, stats, chat, confirmationDialog } = profile;
  const back = { href: profileOriginHref(origin), label: backLabel };

  if (!profile.isLoaded) return null;
  if (!shown) {
    return (
      <FormPage title="" inline back={back}>
        {stats.kind === "failed" ? (
          <ContentUnavailable icon={UserRoundX} title={t`Profile not available`} description={stats.message} className="pt-24" />
        ) : (
          <span className="flex justify-center pt-24">
            <Spinner />
          </span>
        )}
      </FormPage>
    );
  }

  const relation = userRelation(user ?? undefined);
  return (
    <FormPage title={shown.username} inline back={back}>
      <FormSection plain>
        <div className="flex flex-col items-center gap-2.5 py-1 text-center">
          {/* A tap opens the profile image in full screen */}
          <ProfileIcon hash={shown.profileImageUrl || shown.profileIconUrl} size={96} color={shown.schemeColor} imageHash={shown.profileImageUrl} />
          <div className="flex flex-col gap-0.5">
            <h2 className="break-words text-title2 font-bold">{shown.username}</h2>
            {relation && <p className="text-subheadline text-secondary-label">{relation}</p>}
          </div>
        </div>
      </FormSection>

      {!profile.isCurrentUser && (
        <FormSection plain footer={profile.message && <p className="text-center">{profile.message}</p>}>
          <ActionTiles actions={profile.actions} isBusy={profile.isBusy} />
        </FormSection>
      )}

      {chat && <MuteSection chat={chat} onError={profile.setError} />}

      {!profile.isCurrentUser && !user?.isBlocked && (
        <StatsSection state={stats} username={shown.username} onRetry={profile.retry} userId={userId} origin={origin} />
      )}

      {chat && (
        <FormSection>
          <ButtonRow destructive isLoading={profile.isDeleting} disabled={profile.isDeleting} onClick={profile.askToDeleteChat}>
            <Trash2 size={20} className="w-6" aria-hidden />
            {t`Delete chat`}
          </ButtonRow>
        </FormSection>
      )}

      <ActionSheet
        open={confirmationDialog !== null}
        title={confirmationDialog?.title ?? ""}
        message={confirmationDialog?.message}
        buttons={confirmationDialog?.buttons ?? []}
        onClose={profile.closeConfirmation}
      />
      <ReportDialog target={profile.reportTarget} onClose={profile.closeReport} block={profile.blockFromReport} />
      <MessageAlert title={t`Something went wrong`} message={profile.error} onClose={profile.clearError} />
    </FormPage>
  );
}

/** The totals of the user, or why they aren't shown */
function StatsSection({
  state,
  username,
  userId,
  origin,
  onRetry,
}: {
  state: UserStatsState;
  username: string;
  userId: number;
  origin: ProfileOrigin;
  onRetry: () => void;
}) {
  switch (state.kind) {
    case "loading":
      return (
        <FormSection plain header={t`Statistics`}>
          <TotalsGrid total={null} />
        </FormSection>
      );
    case "visible":
      return (
        <FormSection plain header={t`Statistics`} footer={t`Tap a total to compare it with yours.`}>
          <TotalsGrid
            total={(metric) => totalOf(seriesOfStats(state.stats, metric))}
            href={(metric) => comparisonHref(userId, metric, origin)}
          />
        </FormSection>
      );
    case "hidden":
      return (
        <FormSection header={t`Statistics`}>
          <FormRow className="text-secondary-label">
            <EyeOff size={20} className="w-6 shrink-0" aria-hidden />
            {t`${username} doesn't share their stats with you.`}
          </FormRow>
        </FormSection>
      );
    case "failed":
      return (
        <FormSection header={t`Statistics`}>
          <FormRow className="text-secondary-label">
            <ChartNoAxesColumn size={20} className="w-6 shrink-0" aria-hidden />
            {state.message}
          </FormRow>
          {state.canRetry && <ButtonRow onClick={onRetry}>{t`Try again`}</ButtonRow>}
        </FormSection>
      );
  }
}

/** The title of the screen the profile was opened from, for the back button */
function useOriginTitle(origin: ProfileOrigin): string {
  const chat = useChat("chatId" in origin ? origin.chatId : null);
  const users = useUsersById();
  const currentUserId = useCurrentUserId();
  if (origin.kind === "friends") return t`Friends`;
  if (origin.kind === "home") return t`Home`;
  if (chat && users) return chatTitle(chat, users, currentUserId);
  return t`Chats`;
}
