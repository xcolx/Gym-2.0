"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { errorMessage, errorStatus, userApi, type UserDTO, type UserStatsDTO } from "@/lib/api";
import { useUsersById } from "@/lib/repo";
import type { User } from "@/types/models";

/** What is shown of the stats of another user */
export type UserStatsState =
  | { kind: "loading" }
  | { kind: "visible"; stats: UserStatsDTO }
  /** The user doesn't share them with the current user */
  | { kind: "hidden" }
  /** `canRetry`: not if the server refused the profile, e.g. since the user blocked the current user */
  | { kind: "failed"; message: string; canRetry: boolean };

/**
 * The profile of another user and their stats, which are only loaded online and never stored. `user` is the stored user,
 * null for one that isn't stored (e.g. found by their username), undefined while loading. The stats are loaded again
 * when the friendship changes, since they may only be visible to friends.
 */
export function useUserStats(userId: number) {
  const users = useUsersById();
  const user: User | null | undefined = users && (users.get(userId) ?? null);
  const [profile, setProfile] = useState<UserDTO | null>(null);
  const [state, setState] = useState<UserStatsState>({ kind: "loading" });
  /** The number of the last load, an older one that ends later is ignored */
  const lastLoad = useRef(0);

  const load = useCallback(async () => {
    const number = ++lastLoad.current;
    const finish = (state: UserStatsState) => {
      if (number === lastLoad.current) setState(state);
    };
    try {
      const loaded = await userApi.user(userId);
      if (number !== lastLoad.current) return;
      setProfile(loaded);
      finish(loaded.statsVisibility ? { kind: "visible", stats: await userApi.stats(userId) } : { kind: "hidden" });
    } catch (error) {
      const status = errorStatus(error);
      finish({ kind: "failed", message: errorMessage(error), canRetry: status !== 403 && status !== 404 });
    }
  }, [userId]);

  const isLoaded = user !== undefined;
  const isFriend = user?.isFriend ?? false;
  const isBlocked = user?.isBlocked ?? false;
  useEffect(() => {
    // The server doesn't return the profile of a blocked user
    if (!isLoaded || isBlocked || !Number.isInteger(userId)) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the state is only set after the request's await
    void load();
  }, [isLoaded, isFriend, isBlocked, userId, load]);

  const retry = () => {
    setState({ kind: "loading" });
    void load();
  };

  return { user, profile, state, retry };
}
