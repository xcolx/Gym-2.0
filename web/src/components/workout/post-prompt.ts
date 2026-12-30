"use client";

// Posts a workout that was just ended or asks whether to (`OfferPostAction` of the iOS app)

import { ASKS_TO_POST_KEY, postDecision } from "@/lib/domain/post";
import { setWorkoutPost } from "@/lib/repo";
import { createStore, useStore } from "@/lib/store";
import type { LocalId, Workout } from "@/types/models";

/** The ended workout while asking whether to post it */
const workoutToPostStore = createStore<LocalId | null>(null);

function asksToPost(): boolean {
  try {
    return window.localStorage.getItem(ASKS_TO_POST_KEY) !== "false";
  } catch {
    return true;
  }
}

export async function offerPost(workout: Pick<Workout, "id" | "post">, autoPost: boolean): Promise<void> {
  switch (postDecision({ post: workout.post, autoPost, asks: asksToPost() })) {
    case "post":
      return postWorkout(workout.id);
    case "ask":
      workoutToPostStore.set(workout.id);
      return;
    case "nothing":
      return;
  }
}

export async function postWorkout(id: LocalId): Promise<void> {
  // It may have been deleted on another device while the question was shown
  await setWorkoutPost(id, true).catch((error: unknown) => console.error("Posting the workout failed", error));
}

export function useWorkoutToPost(): LocalId | null {
  return useStore(workoutToPostStore);
}

export function closePostPrompt() {
  workoutToPostStore.set(null);
}
