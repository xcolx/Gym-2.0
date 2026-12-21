"use client";

import { useCallback, useEffect, useState } from "react";

import { useSession } from "@/lib/auth";
import { useCurrentUser } from "@/lib/repo/hooks";
import { setTutorialSeen } from "@/lib/repo/user";

/**
 * Whether to show the welcome tutorial (Onboarding) instead of the app: once per account, until the user finished or
 * skipped it on any device (TutorialService.swift). The server remembers it, it's synced with the settings.
 * `isShown` is undefined while the stored user is read.
 */
export function useTutorial(): { isShown: boolean | undefined; finish: () => void } {
  const { userId, currentUser: profile } = useSession();
  const user = useCurrentUser();
  const [finishedUserId, setFinishedUserId] = useState<number | null>(null);
  const isFinished = userId !== null && finishedUserId === userId;
  const stored = user?.serverId === userId ? user?.tutorialSeen : undefined;

  // Not in `finish`: the settings can't be changed before the first sync stored the user, and the server's replace them
  // after it rejected a change
  useEffect(() => {
    if (isFinished && stored === false) void setTutorialSeen();
  }, [isFinished, stored]);

  const finish = useCallback(() => setFinishedUserId(userId), [userId]);

  // Only if the server said that the user hasn't seen it: not while it isn't known yet, and not with an older server.
  // Before the first sync only the profile of the session says it, offline only the stored user. If one of them says that
  // it was seen, it was: the other one is older, it never changes back.
  let isShown: boolean | undefined;
  if (isFinished || profile?.tutorialSeen || stored) isShown = false;
  else if (user !== undefined) isShown = profile?.tutorialSeen === false || stored === false;
  return { isShown, finish };
}
