// The posted workouts (FeedViewModel, PostView and PostPrompt of the iOS app)

import type { PostDTO, PostExerciseDTO } from "@/lib/api/dto";

/** The server takes at most 1000 characters, counted in unicode scalars */
export const MAX_COMMENT_LENGTH = 1000;

/** The exercises a post shows until the user asks for all */
export const MAX_POST_EXERCISES = 5;

/**
 * The exercises shown while the post is collapsed and how many are hidden. One more than the cap is shown as well, the
 * button would take the same room.
 */
export function collapsedExercises(exercises: readonly PostExerciseDTO[]): { shown: readonly PostExerciseDTO[]; hidden: number } {
  if (exercises.length <= MAX_POST_EXERCISES + 1) return { shown: exercises, hidden: 0 };
  return { shown: exercises.slice(0, MAX_POST_EXERCISES), hidden: exercises.length - MAX_POST_EXERCISES };
}

/** The post with the congratulation of the current user added or removed */
export function withCongratulated(post: PostDTO, congratulated: boolean): PostDTO {
  if (post.congratulated === congratulated) return post;
  return { ...post, congratulated, congrats: post.congrats + (congratulated ? 1 : -1) };
}

// MARK: - Posting an ended workout

/** "false" after the user answered "Never" on this device. Not synced, the settings can turn the question on again. */
export const ASKS_TO_POST_KEY = "gym2.asksToPost";

/**
 * Whether an ended workout is posted for the friends: right away with the setting `autoPost`, otherwise the user is
 * asked, unless they answered "Never" on this device
 */
export function postDecision({
  post,
  autoPost,
  asks,
}: {
  post: boolean | null | undefined;
  autoPost: boolean;
  asks: boolean;
}): "post" | "ask" | "nothing" {
  // e.g. a posted workout that was continued
  if (post === true) return "nothing";
  if (autoPost) return "post";
  return asks ? "ask" : "nothing";
}
