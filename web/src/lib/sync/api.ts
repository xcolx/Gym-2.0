// The requests the sync makes, tests pass their own implementation instead of the real lib/api services

import { chatApi, exerciseApi, friendApi, plateSetApi, userApi, workoutApi, workoutSchemeApi } from "@/lib/api";

export interface SyncApi {
  exercises: Pick<
    typeof exerciseApi,
    "all" | "changes" | "create" | "update" | "delete" | "setLike" | "setNote" | "equipment" | "muscleGroups" | "muscles"
  >;
  workouts: Pick<
    typeof workoutApi,
    "all" | "changes" | "create" | "update" | "delete" | "deleteExercise"
  >;
  schemes: Pick<typeof workoutSchemeApi, "all" | "changes" | "create" | "update" | "markPerformed" | "delete">;
  plateSets: Pick<typeof plateSetApi, "all" | "create" | "update" | "delete">;
  users: Pick<typeof userApi, "me" | "user" | "updateProfile">;
  friends: Pick<typeof friendApi, "friends" | "blockedUsers">;
  chats: Pick<typeof chatApi, "all" | "changes" | "sendMessage" | "markRead">;
}

export const defaultSyncApi: SyncApi = {
  exercises: exerciseApi,
  workouts: workoutApi,
  schemes: workoutSchemeApi,
  plateSets: plateSetApi,
  users: userApi,
  friends: friendApi,
  chats: chatApi,
};
