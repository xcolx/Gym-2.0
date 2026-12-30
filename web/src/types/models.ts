// A TypeScript mirror of ios/Gym 2.0/Core/Persistence/Schema/VersionedSchemaV4.swift.
//
// - Unlike SwiftData, IndexedDB needs an explicit primary key: the models that can be changed offline have a local
//   `id` (a random UUID created on this device, never sent to the server). Relationships between them reference this
//   local id, because a row created offline has no serverId yet.
// - Models that only change online (User, Muscle, MuscleGroup, Equipment, Chat, Message) use their serverId as key.

export type UUID = string;

/** The local primary key of the models that can be created offline. A random UUID, never sent to the server. */
export type LocalId = string;

/**
 * State of a local change that still has to be pushed to the server (SyncState in Swift, an Int enum there).
 * - `synced`: matches the server
 * - `created`: only exists locally -> create
 * - `updated`: changed locally -> update
 * - `deleted`: kept for parity with the Swift enum, but never used: like on iOS, deleted rows are removed from the
 *   database right away and only their server id is kept in the `pendingDeletions` table until the server confirmed.
 */
export type SyncState = "synced" | "created" | "updated" | "deleted";

/** Metric or imperial, stored as 0 / 1 like on the server (UnitSystem in UserDTOs.swift). */
export const UnitSystem = { metric: 0, imperial: 1 } as const;
export type UnitSystem = (typeof UnitSystem)[keyof typeof UnitSystem];

/** The values that can be tracked per set (SetMetric in WorkoutExercise+Helpers.swift). */
export const SET_METRICS = ["reps", "weights", "time", "intensity", "distance"] as const;
export type SetMetric = (typeof SET_METRICS)[number];

/**
 * The values of a metric, one per entry ("set"). Null inside of the array if no value was entered, 0 was entered, e.g.
 * 0 reps for a failed attempt.
 */
export type SetValues = (number | null)[];

// MARK: - Users

/** Who can see the stats of a user (UserDTO.shareStats) */
export type ShareStats = "no_one" | "friends" | "everyone";

/**
 * The current user, friends, blocked users and users in the same group chat.
 * Only created online, the settings of the current user can be changed offline: only `synced` and `updated` are used.
 * Primary key: serverId.
 */
export interface User {
  serverId: number;
  syncState: SyncState;

  username: string;
  /** Image hash, empty if the user has none. Served by GET /images/{hash}, see `imageUrl()` in lib/api. */
  profileImageUrl: string;
  profileIconUrl: string;

  /** Only for the current user and friends. ISO 639-1 code, e.g. "en". */
  language: string | null;

  // only for the current user
  email: string | null;
  createdAt: Date | null;
  /** In kilograms, can be changed offline. */
  bodyweight: number | null;
  /** For every user, shown as the border around the profile image. Hex code like "#FF0000". Can be changed offline. */
  schemeColor: string | null;
  /** Can be changed offline. */
  weightUnit: UnitSystem | null;
  /** Can be changed offline. */
  distanceUnit: UnitSystem | null;
  /**
   * The days in which the user trains every muscle once, shown on Home. Can be changed offline. Missing in the rows
   * stored before it was added, `useUserSettings()` uses DEFAULT_TRAINING_CYCLE_DAYS until the next pull sets it.
   */
  trainingCycleDays?: number | null;
  /**
   * Local id of the plate set of the plate calculator, null (or missing in the rows stored before it was added) for the
   * default, the first public set. Can be changed offline, also to a set that isn't pushed yet.
   */
  plateSetId?: LocalId | null;
  /**
   * Which push notifications the user gets (friend requests and their acceptance; chat messages and being added to a
   * group; friends who are working out; the reminder to end a workout) and whether the friends are told when the user
   * works out. Can be changed offline. Null (or missing in the rows stored before they were added) until the server
   * sent them, on then.
   */
  notifyFriendRequests?: boolean | null;
  notifyMessages?: boolean | null;
  notifyFriendWorkouts?: boolean | null;
  notifyWorkoutReminders?: boolean | null;
  shareWorkouts?: boolean | null;
  /**
   * Who can see the user's stats, only for the current user. Can be changed offline. Null (or missing in the rows stored
   * before it was added) until the server sent it, the friends then.
   */
  shareStats?: ShareStats | null;
  /**
   * Whether every workout the user ends is posted without asking, only for the current user. Can be changed offline.
   * Null (or missing in the rows stored before it was added) until the server sent it, off then.
   */
  autoPost?: boolean | null;
  /**
   * The language of the exercise catalog the server delivers (ISO 639-1), independent of the language of the app. Can
   * be changed offline. Null (or missing in the rows stored before it was added) until the server sent it, English then.
   */
  dataLanguage?: string | null;
  /**
   * Whether the user finished or skipped the welcome tutorial (`useTutorial()`). Can be changed offline. Null (or missing
   * in the rows stored before it was added) until the server sent it.
   */
  tutorialSeen?: boolean | null;

  isCurrentUser: boolean;
  isFriend: boolean;
  isBlocked: boolean;
}

// MARK: - Reference data (not creatable or modifiable), primary key: serverId

export interface Muscle {
  serverId: number;
  /** In the data language of the user, never compare it: see `englishNameOf()` in lib/domain/exercise.ts. */
  name: string;
  /** The same in every language. Missing in the rows stored before translations, whose name is English. */
  englishName?: string;
  /** Image hash of the body with the muscle highlighted. */
  imageUrl: string;
}

export interface MuscleGroup {
  serverId: number;
  /** Both like of a muscle */
  name: string;
  englishName?: string;
}

export interface Equipment {
  serverId: number;
  /** Both like of a muscle */
  name: string;
  englishName?: string;
}

// MARK: - Exercises

/** Verified exercises and the custom exercises of the current user. Can be created and updated offline. */
export interface Exercise {
  id: LocalId;
  serverId: number | null;
  syncState: SyncState;
  /** Sent when creating it, so that a create sent again after a lost response returns the existing object. */
  clientUUID: UUID;

  name: string;
  /**
   * The names of a verified exercise in the other languages, English included, to recognize it in an imported file.
   * Missing in the rows stored before translations.
   */
  otherLanguageNames?: string[];
  /** Other names of the exercise, only used by the search and not shown. */
  aliases: string[];
  exerciseDescription: string | null;
  /**
   * Hashes of the uploaded images, e.g. one per keyframe of the movement. Shown in this order, followed by the
   * pending images. Removing one of a custom exercise removes it on the server with the next sync.
   */
  imageUrls: string[];
  /** Images of a custom exercise that were added offline, uploaded together with the exercise. */
  pendingImages: Blob[];

  muscleGroupId: number;
  equipmentId: number;
  primaryMuscleIds: number[];
  secondaryMuscleIds: number[];
  verified: boolean;

  /**
   * Whether the current user likes (true) or dislikes (false) the exercise, null is neutral. Missing (undefined) in the
   * exercises stored before likes, which are neutral too.
   */
  like?: boolean | null;
  /**
   * Whether `like` was changed and still has to be sent to the server. It isn't part of `syncState`, since verified
   * exercises can be liked but not changed.
   */
  likePending?: boolean;

  /**
   * The note of the current user on the exercise (e.g. the settings of the machine), trimmed and never empty: null if
   * there is none. Missing (undefined) in the exercises stored before notes, which have none either.
   */
  note?: string | null;
  /** Whether `note` was changed and still has to be sent to the server, like `likePending`. */
  notePending?: boolean;

  // which values are tracked per set
  tracksReps: boolean;
  tracksWeights: boolean;
  tracksTime: boolean;
  tracksIntensity: boolean;
  tracksDistance: boolean;
}

// MARK: - Workouts

/** Can be created and updated offline. Workouts in progress are synced like finished ones. */
export interface Workout {
  id: LocalId;
  serverId: number | null;
  syncState: SyncState;
  clientUUID: UUID;

  name: string;
  /** When it was started. */
  date: Date;
  /** In minutes. */
  duration: number;
  inProgress: boolean;
  /**
   * Free text about the workout, null if it has none. Missing (undefined) in the workouts stored before notes, so
   * compare with `!= null`. At most MAX_WORKOUT_NOTES_LENGTH unicode scalars on the server.
   */
  notes?: string | null;
  /**
   * The user's last change while it is in progress, synced with the server: it reminds the user to end a workout without
   * a change for 20 minutes, and ending it long after asks whether it ended then (`suggestedWorkoutEnd`). Null or
   * missing (stored before it) without one.
   */
  lastChange?: Date | null;
  /**
   * Whether the friends see it in their feed on Home once it's finished. Null or missing if it's not known (e.g. a
   * workout stored before it), the server keeps its value then.
   */
  post?: boolean | null;
}

/** One exercise of a workout with its sets. Can be created and updated offline. */
export interface WorkoutExercise {
  id: LocalId;
  serverId: number | null;
  syncState: SyncState;
  clientUUID: UUID;

  /** Local id of the workout. Deleting the workout deletes its exercises (cascade). */
  workoutId: LocalId;
  /** Local id of the exercise, null if it was deleted (SwiftData nullifies the relationship). */
  exerciseId: LocalId | null;
  unilateral: boolean;
  /** To sort the exercises inside a workout, consecutive from 0. */
  index: number;

  // One value per entry ("set"), null if the metric is not tracked by the exercise. Unilateral exercises have two
  // entries per set (right, left). Weights in kilograms, time in seconds, distance in meters.
  reps: SetValues | null;
  weights: SetValues | null;
  time: SetValues | null;
  intensity: SetValues | null;
  distance: SetValues | null;
}

// MARK: - Workout schemes

/** A workout template. Can be created and updated offline. */
export interface WorkoutScheme {
  id: LocalId;
  serverId: number | null;
  syncState: SyncState;
  clientUUID: UUID;

  name: string;
  /** When a workout based on this scheme was last started. */
  lastPerformed: Date | null;
}

// MARK: - Plate sets, primary key: id

/** One plate of a plate set */
export interface Plate {
  /** Hex code like "#E31B23" */
  color: string;
  /** In kilograms */
  weight: number;
  /** How many there are for both sides of the bar together, 2 to 100. Each side gets at most half of them. */
  count: number;
}

/**
 * A barbell of the plate calculator with the plates that can be loaded onto it. The public sets come from the server
 * and can't be changed, the user's own can be created, updated and deleted offline.
 */
export interface PlateSet {
  id: LocalId;
  serverId: number | null;
  syncState: SyncState;
  clientUUID: UUID;

  name: string;
  /** The weight of the empty bar, in kilograms */
  deadweight: number;
  /** Heaviest first */
  plates: Plate[];
  isPublic: boolean;
  /** The own sets are listed in the order they were created */
  createdAt: Date;
}

/** An exercise of a scheme. Has no sync state of its own: the complete list is pushed with the scheme. */
export interface WorkoutSchemeExercise {
  id: LocalId;
  /** Local id of the scheme. Deleting the scheme deletes its exercises (cascade). */
  schemeId: LocalId;
  /** Local id of the exercise, null if it was deleted. */
  exerciseId: LocalId | null;
  index: number;
}

// MARK: - Chats

/** Only created and updated online. Primary key: serverId. */
export interface Chat {
  serverId: number;

  groupChat: boolean;
  /** Always null for direct chats. */
  name: string | null;
  imageUrl: string | null;
  createdAt: Date;
  createdById: number | null;
  isPublic: boolean;

  // for the chat list, so it can be sorted without loading the messages
  latestMessageTimestamp: Date | null;
  latestMessagePreview: string | null;
  latestMessageSenderId: number | null;

  /** Local only: text in the input field, cleared when the server accepted the message. */
  input: string;
  /** Sent with the message and kept for retries, cleared together with input when the server accepted the message. */
  inputUUID: UUID | null;

  /**
   * Local only: the position the user chose to send ("Current Position") that the server hasn't accepted yet, sent
   * with `pendingLocationUUID` by every sync. All three are set together and cleared once the server accepted or
   * rejected it. Missing (undefined) in the chats stored before locations, so compare with `!= null`.
   */
  pendingLatitude?: number | null;
  pendingLongitude?: number | null;
  pendingLocationUUID?: UUID | null;

  /**
   * Whether the user muted the chat: the backend sends no push notifications of its new messages. Set by every pull of
   * the chats (`mutedChatIds`), and right away by a change in the chat info. Missing (undefined) in the chats stored
   * before push notifications.
   */
  muted?: boolean;
}

/** Replaced completely on every sync (read_states). Primary key: [chatId, userId]. */
export interface ChatMember {
  /** Server id of the chat. */
  chatId: number;
  userId: number;
  /** The newest message this member has read, 0 if none. */
  lastReadMessageId: number;
  /** Whether the member is an admin of the group, null for direct chats (and members stored before admins existed). */
  admin: boolean | null;
}

/** Only created and updated online, an unsent message stays in Chat.input. Primary key: serverId. */
export interface Message {
  serverId: number;
  /** Server id of the chat. */
  chatId: number;
  /** Null if the sender's account no longer exists. */
  senderId: number | null;
  createdAt: Date;
  /** Null for photo-only messages. The server's fallback text with the coordinates for a location message. */
  content: string | null;
  imageUrl: string | null;
  /**
   * The shared position of a location message, null for other messages. Missing (undefined) in the messages stored
   * before locations, so compare with `!= null` (`isLocationMessage`).
   */
  latitude?: number | null;
  longitude?: number | null;
}

// MARK: - Joined views (what SwiftData gives through relationships)

export type WorkoutExerciseWithExercise = WorkoutExercise & { exercise: Exercise | null };

/** A workout with its exercises sorted by index (`workout.workoutExercises` sorted in Swift). */
export type WorkoutWithExercises = Workout & { workoutExercises: WorkoutExerciseWithExercise[] };

/** A scheme with its exercises in order (`workoutScheme.sortedExercises` in Swift), deleted exercises left out. */
export type WorkoutSchemeWithExercises = WorkoutScheme & { exercises: Exercise[] };

export type ChatWithMembers = Chat & { members: ChatMember[] };

/** The reference data by server id, needed to resolve the ids stored on exercises. */
export interface ReferenceData {
  muscles: Map<number, Muscle>;
  muscleGroups: Map<number, MuscleGroup>;
  equipment: Map<number, Equipment>;
}
