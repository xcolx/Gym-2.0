// Mirrors backend/app/schemas/posts.py and ios/Gym 2.0/Core/Networking/DTOs/PostDTOs.swift

import type { ISODateString, UUIDString } from "./common";

/** Whose posts the feed shows */
export type PostAuthor = "friends" | "me";

// MARK: - Responses

/** What a post or comment shows of its user */
export interface PostUserDTO {
  id: number;
  username: string;
  /** Image hashes, "" if the user has none. */
  profileImageUrl: string;
  profileIconUrl: string;
  schemeColor: string | null;
}

export interface PostExerciseDTO {
  /** Can be a custom exercise of the user, which isn't stored here */
  exerciseId: number;
  /** In the exercise language of the current user */
  name: string;
  sets: number;
}

/** A posted workout of a friend or of the current user */
export interface PostDTO {
  workoutId: number;
  user: PostUserDTO;
  name: string;
  date: ISODateString;
  /** In minutes. */
  duration: number;
  notes: string | null;
  exercises: PostExerciseDTO[];
  primaryMuscleIds: number[];
  /** Without the primary ones */
  secondaryMuscleIds: number[];
  /** How many users congratulated, the current user included */
  congrats: number;
  congratulated: boolean;
  /** The number of comments */
  comments: number;
}

export interface PostListDTO {
  /** The newest workout first */
  posts: PostDTO[];
  /** For the next posts, null if there are no more */
  nextCursor: string | null;
}

export interface CommentDTO {
  id: number;
  user: PostUserDTO;
  content: string;
  createdAt: ISODateString;
}

// MARK: - Requests

export interface NewComment {
  /** If a comment with this UUID already exists, it is returned instead of creating it again. */
  clientUuid: UUIDString;
  /** 1 to 1000 unicode scalars, see MAX_COMMENT_LENGTH */
  content: string;
}
