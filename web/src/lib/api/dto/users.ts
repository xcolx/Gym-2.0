// Mirrors ios/Gym 2.0/Core/Networking/DTOs/UserDTOs.swift and backend/app/schemas/users.py

import type { ShareStats, UnitSystem } from "@/types/models";
import type { ISODateString } from "./common";

// MARK: - Responses

/**
 * A user profile. The optional fields are only included for the current user (the language also for friends,
 * the scheme color for everyone).
 */
export interface UserDTO {
  id: number;
  username: string;
  email: string | null;
  /** Image hash, served by GET /images/{hash}. Empty if the user has none. */
  profileImageUrl: string;
  profileIconUrl: string;
  /** In kilograms. */
  bodyweight: number | null;
  /** The app color as a hex code, e.g. "#FF0000". Null if the user never chose one. */
  schemeColor: string | null;
  weightUnit: UnitSystem | null;
  distanceUnit: UnitSystem | null;
  /** The days in which the user trains every muscle once, shown on Home. */
  trainingCycleDays: number | null;
  /** The plate set of the plate calculator, null for the default (the first public set). Missing on older servers. */
  plateSetId?: number | null;
  /**
   * Which push notifications the user gets and whether the friends are told when the user works out. Missing on older
   * servers, on then.
   */
  notifyFriendRequests?: boolean | null;
  notifyMessages?: boolean | null;
  notifyFriendWorkouts?: boolean | null;
  notifyWorkoutReminders?: boolean | null;
  shareWorkouts?: boolean | null;
  /** Who can see the user's stats, only for the current user. Missing on older servers, the friends then. */
  shareStats?: ShareStats | null;
  /** Whether every workout the user ends is posted without asking, only for the current user. Missing on older servers. */
  autoPost?: boolean | null;
  /** Whether the current user can see the stats of this user (`userApi.stats`), only for other users. */
  statsVisibility?: boolean | null;
  /** ISO 639-1 code, e.g. "en". */
  language: string | null;
  /** The language of the exercise catalog the server delivers, only for the current user. Missing on older servers. */
  dataLanguage?: string | null;
  /** Whether the user finished or skipped the welcome tutorial, only for the current user. Missing on older servers. */
  tutorialSeen?: boolean | null;
  createdAt: ISODateString | null;
  /** When the user last accepted the terms of use and the privacy policy. Null if it isn't recorded. */
  acceptedTos: ISODateString | null;
  acceptedPrivacy: ISODateString | null;
}

/** A day that added to a total, and the total at its end */
export interface StatsPointDTO {
  /** The day in the time zone of the user, e.g. "2026-12-24" */
  date: string;
  value: number;
}

/**
 * How the totals of a user's workouts grew, oldest first, for the graphs. The time is in minutes, the volume in
 * kilograms and the distance in meters.
 */
export type UserStatsDTO = Record<"workouts" | "trained" | "sets" | "reps" | "volume" | "distance", StatsPointDTO[]>;

/** The result of an update. `success` is false if nothing had to be changed (e.g. the same username again). */
export interface UpdateResultDTO {
  success: boolean;
  message: string | null;
}

export interface ProfileImageDTO {
  success: boolean;
  /** Image hashes, served by GET /images/{hash}. */
  imageUrl: string | null;
  iconUrl: string | null;
  message: string | null;
}

export interface FriendRequestDTO {
  sender: UserDTO;
  timestamp: ISODateString;
}

export interface SentFriendRequestDTO {
  receiver: UserDTO;
  timestamp: ISODateString;
}

export interface FriendRequestAnswerDTO {
  success: boolean;
  message: string | null;
  /** The new friend, if the request was accepted. */
  newFriend: UserDTO | null;
}

// MARK: - Requests

/** Only the fields that are set are changed. */
export interface ProfileUpdate {
  /** In kilograms, above 0 and below 1000. */
  bodyweight?: number | null;
  /** Hex code, e.g. "#FF0000". */
  schemeColor?: string | null;
  weightUnit?: UnitSystem | null;
  distanceUnit?: UnitSystem | null;
  /** Between MIN_TRAINING_CYCLE_DAYS and MAX_TRAINING_CYCLE_DAYS (lib/domain/workout.ts). */
  trainingCycleDays?: number | null;
  /** A public set or one of the user's. Never sent as null: the default is selected with the first public set. */
  plateSetId?: number;
  /** Friend requests and their acceptance. Never sent as null. */
  notifyFriendRequests?: boolean;
  /** Chat messages and being added to a group. Never sent as null. */
  notifyMessages?: boolean;
  /** A friend is working out. Never sent as null. */
  notifyFriendWorkouts?: boolean;
  /** The reminder to end a workout without a change for 20 minutes. Never sent as null. */
  notifyWorkoutReminders?: boolean;
  /** The friends are told when the user works out. Never sent as null. */
  shareWorkouts?: boolean;
  /** Who can see the user's stats. Never sent as null. */
  shareStats?: ShareStats;
  /** Every workout the user ends is posted without asking. Never sent as null. */
  autoPost?: boolean;
  /** The language of the push notifications and emails (ISO 639-1), sent by itself when it differs from the app's. */
  language?: string;
  /** The language of the exercise catalog the server delivers (ISO 639-1), chosen in the settings. Never sent as null. */
  dataLanguage?: string;
  /** The user finished or skipped the welcome tutorial. Never sent as false, see `profileUpdate`. */
  tutorialSeen?: true;
}
