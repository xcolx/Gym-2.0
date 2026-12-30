// Port of ios/Gym 2.0/Core/Services/PostService.swift. The posted workouts are only loaded online and never stored. A
// workout is posted with `Workout.post`, which the sync pushes.

import { send, sendVoid } from "../client";
import type { CommentDTO, NewComment, PostAuthor, PostListDTO } from "../dto";

export const postApi = {
  /** `cursor`: nextCursor of the previous page, null for the newest posts. `limit` is at most 50. */
  posts: (by: PostAuthor, cursor: string | null, limit: number) =>
    send<PostListDTO>({ method: "GET", path: "/posts", query: { by, cursor, limit } }),

  setCongratulated: (congratulated: boolean, workoutId: number) =>
    sendVoid({ method: congratulated ? "PUT" : "DELETE", path: `/posts/${workoutId}/congrats` }),

  /** Oldest first */
  comments: (workoutId: number) => send<CommentDTO[]>({ method: "GET", path: `/posts/${workoutId}/comments` }),

  addComment: (comment: NewComment, workoutId: number) =>
    send<CommentDTO>({ method: "POST", path: `/posts/${workoutId}/comments`, json: comment }),

  /** Only an own comment, or any on an own post */
  deleteComment: (id: number, workoutId: number) =>
    sendVoid({ method: "DELETE", path: `/posts/${workoutId}/comments/${id}` }),
};
