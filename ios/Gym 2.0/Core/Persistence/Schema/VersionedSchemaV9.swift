//
//  VersionedSchemaV9.swift
//  Gym 2.0
//
//  Created by Colin Rüegg on 30.12.2026.
//

import Foundation
import SwiftData

// Local copy of the backend. The server is the single source of truth and owns all ids (serverId).
//
// Models that can be changed offline carry an optional serverId (nil until pushed) and a syncState.
// Models that can be created offline also carry a clientUUID. It is no id, only a marker the server stores to recognize
// a create that was sent twice. When pulling, a row is matched by serverId first and by clientUUID second.
// References to server-only data (users, muscles, equipment, muscle groups) are stored as fix server ids,
// so a complete resync never breaks relationships.

// V9: who can see the stats of the user (User.shareStats), whether the friends see a workout in their feed (Workout.post)
// and whether every ended workout is posted without asking (User.autoPost), all new and optional. Everything else is the
// same as in V8. See MyMigrationPlan.migrateV8toV9.

enum VersionedSchemaV9: VersionedSchema {

    static var models: [any PersistentModel.Type] {
        [User.self, Muscle.self, MuscleGroup.self, Equipment.self, Exercise.self, Workout.self, WorkoutExercise.self, WorkoutScheme.self, WorkoutSchemeExercise.self, PlateSet.self, Chat.self, ChatMember.self, Message.self]
    }

    static var versionIdentifier: Schema.Version = .init(9, 0, 0)
}


extension VersionedSchemaV9 {

    // The same type as in V3, so that the stored values of the properties that use it don't change
    typealias SyncState = VersionedSchemaV3.SyncState

    // MARK: - Users

    // The current user, friends, blocked users and users in the same group chat.
    // Only created online, can be updated offline
    @Model
    final class User {
        @Attribute(.unique)
        var serverId: Int
        // users always exist on the server, so only .synced and .updated (settings of the current user changed offline) are used
        var syncState: SyncState = SyncState.synced

        var username: String
        var profileImageUrl: String
        var profileIconUrl: String

        // only for the current user and friends
        var language: String?

        // only for the current user
        var email: String?
        var createdAt: Date?
        // can be changed offline
        var bodyweight: Double?
        var schemeColor: String? // for every user, shown as the border around the profile image
        var weightUnit: Int?
        var distanceUnit: Int?
        // the days in which the user trains every muscle once, shown on Home. Nil until the server sent it, the
        // settings use UserSettings.defaultTrainingCycleDays then.
        var trainingCycleDays: Int?
        // the plate set of the plate calculator, nil for the default (the first public set). Can be changed offline,
        // also to a set that isn't pushed yet.
        var plateSet: PlateSet?
        // which push notifications the user gets (friend requests and their acceptance; chat messages and being added
        // to a group; a friend who is working out; the reminder to end a workout) and whether the friends are told when
        // the user works out. Can be changed offline. Nil until the server sent them, they are on then.
        var notifyFriendRequests: Bool?
        var notifyMessages: Bool?
        var notifyFriendWorkouts: Bool?
        var notifyWorkoutReminders: Bool?
        var shareWorkouts: Bool?
        // the language of the exercise catalog the server delivers (ISO 639-1), independent of the language of the app.
        // Can be changed offline. Nil until the server sent it, English then.
        var dataLanguage: String?
        // who can see the totals of the user's workouts (ShareStats). Can be changed offline. Nil until the server sent
        // it, the friends then.
        var shareStats: String?
        // whether every workout the user ends is posted without asking. Can be changed offline. Nil until the server sent it,
        // off then.
        var autoPost: Bool?
        // whether the user finished or skipped the welcome tutorial (TutorialService). Can be changed offline. Nil until
        // the server sent it.
        var tutorialSeen: Bool?

        var isCurrentUser: Bool = false
        var isFriend: Bool = false
        var isBlocked: Bool = false

        init(serverId: Int, username: String, profileImageUrl: String, profileIconUrl: String) {
            self.serverId = serverId
            self.username = username
            self.profileImageUrl = profileImageUrl
            self.profileIconUrl = profileIconUrl
        }
    }

    // MARK: - Reference data

    // not creatable or modifyable
    @Model
    final class Muscle {
        @Attribute(.unique)
        var serverId: Int

        // in the data language of the user, code compares with codeName
        var name: String
        // the same in every language, nil until the first pull after the update (the name is English then)
        var englishName: String?
        var imageUrl: String

        init(serverId: Int, name: String, englishName: String? = nil, imageUrl: String) {
            self.serverId = serverId
            self.name = name
            self.englishName = englishName
            self.imageUrl = imageUrl
        }
    }

    // not creatable or modifyable
    @Model
    final class MuscleGroup {
        @Attribute(.unique)
        var serverId: Int

        // both like of a muscle
        var name: String
        var englishName: String?

        init(serverId: Int, name: String, englishName: String? = nil) {
            self.serverId = serverId
            self.name = name
            self.englishName = englishName
        }
    }

    // not creatable or modifyable
    @Model
    final class Equipment {
        @Attribute(.unique)
        var serverId: Int

        // both like of a muscle
        var name: String
        var englishName: String?

        init(serverId: Int, name: String, englishName: String? = nil) {
            self.serverId = serverId
            self.name = name
            self.englishName = englishName
        }
    }

    // MARK: - Exercises

    // Verified exercises and the custom exercises of the current user
    // can be created and updated offline
    @Model
    final class Exercise {
        var serverId: Int?
        var syncState: SyncState = SyncState.created
        // sent when creating it, so that a create sent again after a lost response returns the existing object
        var clientUUID: UUID = UUID()

        var name: String
        // the names of a verified exercise in the other languages, English included, to recognize it in an imported file
        var otherLanguageNames: [String] = []
        // other names of the exercise, only used by the search and not shown
        var aliases: [String] = []
        var exerciseDescription: String?
        // hashes of the uploaded images, e.g. one per keyframe of the movement, shown in this order followed by the
        // pending images. Removing one of a custom exercise removes it on the server with the next sync.
        var imageUrls: [String] = []
        // images of a custom exercise that were added offline, uploaded together with the exercise. Scaled down
        // JPEGs (ExerciseImageUpload), so that they can be stored in the row.
        var pendingImages: [Data] = []

        var muscleGroupId: Int
        var equipmentId: Int
        var primaryMuscleIds: [Int]
        var secondaryMuscleIds: [Int]
        var verified: Bool

        // whether the user likes (true) or dislikes (false) the exercise, nil is neutral
        var like: Bool?
        // whether the like was changed and still has to be sent to the server. It isn't part of syncState, since
        // verified exercises can be liked but not changed.
        var likePending: Bool = false

        // the note of the user on the exercise, e.g. the settings of the machine. Trimmed and never empty, nil if there
        // is none. At most Exercise.maxNoteLength characters on the server.
        var note: String?
        // whether the note was changed and still has to be sent to the server, like likePending
        var notePending: Bool = false

        // which values are tracked per set
        var tracksReps: Bool
        var tracksWeights: Bool
        var tracksTime: Bool
        var tracksIntensity: Bool
        var tracksDistance: Bool

        @Relationship(inverse: \WorkoutExercise.exercise)
        var workoutExercises: [WorkoutExercise] = []
        @Relationship(inverse: \WorkoutSchemeExercise.exercise)
        var schemeExercises: [WorkoutSchemeExercise] = []

        init(name: String, aliases: [String] = [], exerciseDescription: String? = nil, muscleGroupId: Int, equipmentId: Int, primaryMuscleIds: [Int] = [], secondaryMuscleIds: [Int] = [], verified: Bool = false, tracksReps: Bool = true, tracksWeights: Bool = true, tracksTime: Bool = false, tracksIntensity: Bool = false, tracksDistance: Bool = false) {
            self.name = name
            self.aliases = aliases
            self.exerciseDescription = exerciseDescription
            self.muscleGroupId = muscleGroupId
            self.equipmentId = equipmentId
            self.primaryMuscleIds = primaryMuscleIds
            self.secondaryMuscleIds = secondaryMuscleIds
            self.verified = verified
            self.tracksReps = tracksReps
            self.tracksWeights = tracksWeights
            self.tracksTime = tracksTime
            self.tracksIntensity = tracksIntensity
            self.tracksDistance = tracksDistance
        }
    }

    // MARK: - Workouts

    // can be created and updated offline
    @Model
    final class Workout {
        var serverId: Int?
        var syncState: SyncState = SyncState.created
        // sent when creating it, so that a create sent again after a lost response returns the existing object
        var clientUUID: UUID = UUID()

        var name: String
        var date: Date    
        var duration: Int // in minutes
        var inProgress: Bool
        // free text about the workout, nil if it has none. At most Workout.maxNotesLength characters on the server.
        var notes: String?
        // the user's last change while it is in progress, nil without one (see Workout.noteChange). The server reminds
        // the user to end the workout 20 minutes after it, and ending it long after it asks whether it ended then.
        var lastChange: Date?
        // whether the friends see it in their feed on Home once it's finished. Nil if it's not known (e.g. a workout from
        // before V9), the server keeps its value then.
        var post: Bool?

        @Relationship(deleteRule: .cascade, inverse: \WorkoutExercise.workout)
        var workoutExercises: [WorkoutExercise] = []

        init(name: String = "", date: Date = .now, duration: Int = 0, inProgress: Bool = true) {
            self.name = name
            self.date = date
            self.duration = duration
            self.inProgress = inProgress
        }
    }

    // can be created and updated offline
    @Model
    final class WorkoutExercise {
        var serverId: Int?
        var syncState: SyncState = SyncState.created
        // sent when creating it, so that a create sent again after a lost response returns the existing object
        var clientUUID: UUID = UUID()

        var workout: Workout?
        var exercise: Exercise?
        var unilateral: Bool
        var index: Int //to sort the WorkoutExercises inside a workout, SwiftData gives them in a random order

        // one value per "set", the array is nil if the metric is not tracked by the exercise. A nil inside an array is
        // a value that wasn't entered, 0 was entered, e.g. 0 reps for a failed attempt.
        var reps: [Int?]? {
            get { storedReps?.map(NotEntered.decode) }
            set { storedReps = newValue?.map(NotEntered.encode) }
        }
        var weights: [Double?]? {
            get { storedWeights?.map(NotEntered.decode) }
            set { storedWeights = newValue?.map(NotEntered.encode) }
        }
        var time: [Int?]? {
            get { storedTime?.map(NotEntered.decode) }
            set { storedTime = newValue?.map(NotEntered.encode) }
        }
        var intensity: [Double?]? {
            get { storedIntensity?.map(NotEntered.decode) }
            set { storedIntensity = newValue?.map(NotEntered.encode) }
        }
        var distance: [Double?]? {
            get { storedDistance?.map(NotEntered.decode) }
            set { storedDistance = newValue?.map(NotEntered.encode) }
        }

        // Only used by the properties above. The types have to stay the ones of V3: Core Data can't migrate an attribute
        // from [Int] to [Int?], the store wouldn't open anymore. So nil is stored as a value no set can have.
        @Attribute(originalName: "reps") var storedReps: [Int]?
        @Attribute(originalName: "weights") var storedWeights: [Double]?
        @Attribute(originalName: "time") var storedTime: [Int]?
        @Attribute(originalName: "intensity") var storedIntensity: [Double]?
        @Attribute(originalName: "distance") var storedDistance: [Double]?

        init(workout: Workout, exercise: Exercise, unilateral: Bool = false, index: Int, reps: [Int?]? = nil, weights: [Double?]? = nil, time: [Int?]? = nil, intensity: [Double?]? = nil, distance: [Double?]? = nil) {
            self.workout = workout
            self.exercise = exercise
            self.unilateral = unilateral
            self.index = index
            self.storedReps = reps?.map(NotEntered.encode)
            self.storedWeights = weights?.map(NotEntered.encode)
            self.storedTime = time?.map(NotEntered.encode)
            self.storedIntensity = intensity?.map(NotEntered.encode)
            self.storedDistance = distance?.map(NotEntered.encode)
        }
    }

    // How a value of a set that wasn't entered is stored, far outside of the limits of every metric
    enum NotEntered {
        static let int = Int.min
        static let double = -Double.greatestFiniteMagnitude

        static func encode(_ value: Int?) -> Int { value ?? int }
        static func encode(_ value: Double?) -> Double { value ?? double }
        static func decode(_ stored: Int) -> Int? { stored == int ? nil : stored }
        static func decode(_ stored: Double) -> Double? { stored == double ? nil : stored }
    }

    // MARK: - Workout schemes

    // can be created and updated offline
    @Model
    final class WorkoutScheme {
        var serverId: Int?
        var syncState: SyncState = SyncState.created
        // sent when creating it, so that a create sent again after a lost response returns the existing object
        var clientUUID: UUID = UUID()

        var name: String
        var lastPerformed: Date?

        @Relationship(deleteRule: .cascade, inverse: \WorkoutSchemeExercise.scheme)
        var exercises: [WorkoutSchemeExercise] = []

        init(name: String = "") {
            self.name = name
        }
    }

    // can be created and updated offline
    @Model
    final class WorkoutSchemeExercise {
        var scheme: WorkoutScheme?
        var exercise: Exercise?
        var index: Int

        init(scheme: WorkoutScheme, exercise: Exercise, index: Int) {
            self.scheme = scheme
            self.exercise = exercise
            self.index = index
        }
    }

    // MARK: - Plate sets

    // A barbell of the plate calculator with the plates that can be loaded onto it. The public sets come from the
    // server and can't be changed, the user's own can be created, updated and deleted offline.
    @Model
    final class PlateSet {
        var serverId: Int?
        var syncState: SyncState = SyncState.created
        // sent when creating it, so that a create sent again after a lost response returns the existing object
        var clientUUID: UUID = UUID()

        var name: String
        // the weight of the empty bar, in kilograms
        var deadweight: Double
        // the plates, heaviest first: their weights in kilograms, their colors as hex codes like "#E31B23" and how
        // many there are (for both sides together), at the same index. Arrays of values instead of an array of
        // structs, which SwiftData stores reliably.
        var plateWeights: [Double] = []
        var plateColors: [String] = []
        var plateCounts: [Int] = []
        var isPublic: Bool = false
        // the own sets are listed in the order they were created
        var createdAt: Date = Date.now

        // the users that selected it, so that deleting it clears their selection
        @Relationship(deleteRule: .nullify, inverse: \User.plateSet)
        var users: [User] = []

        init(name: String = "", deadweight: Double = 20) {
            self.name = name
            self.deadweight = deadweight
        }
    }

    // MARK: - Chats

    // only created and updated online
    @Model
    final class Chat {
        @Attribute(.unique)
        var serverId: Int

        var groupChat: Bool
        var name: String?
        var imageUrl: String?
        var createdAt: Date
        var createdById: Int?
        var isPublic: Bool

        // for the chat list, so it can be sorted without loading the messages
        var latestMessageTimestamp: Date?
        var latestMessagePreview: String?
        var latestMessageSenderId: Int?

        // local only: text in the input field, cleared when the server accepted the message
        var input: String = ""
        // sent with the message and kept for retries, cleared together with input when the server accepted the message
        var inputUUID: UUID?

        // local only: the position the user chose to send ("Current Position"), sent with pendingLocationUUID by every
        // sync. All three are set together and cleared once the server accepted or rejected it.
        var pendingLatitude: Double?
        var pendingLongitude: Double?
        var pendingLocationUUID: UUID?

        // replaced completely on every sync (read_states)
        @Relationship(deleteRule: .cascade, inverse: \ChatMember.chat)
        var members: [ChatMember] = []

        @Relationship(deleteRule: .cascade, inverse: \Message.chat)
        var messages: [Message] = []

        init(serverId: Int, groupChat: Bool, name: String? = nil, imageUrl: String? = nil, createdAt: Date, createdById: Int? = nil, isPublic: Bool = false) {
            self.serverId = serverId
            self.groupChat = groupChat
            self.name = name
            self.imageUrl = imageUrl
            self.createdAt = createdAt
            self.createdById = createdById
            self.isPublic = isPublic
        }
    }

    // only created and updated online
    @Model
    final class ChatMember {
        var chat: Chat?
        var userId: Int
        var lastReadMessageId: Int
        /// Whether the member is an admin of the group, nil for direct chats
        var admin: Bool?

        init(chat: Chat, userId: Int, lastReadMessageId: Int, admin: Bool? = nil) {
            self.chat = chat
            self.userId = userId
            self.lastReadMessageId = lastReadMessageId
            self.admin = admin
        }
    }

    // Only created and updated online, an unsent message stays in Chat.input
    @Model
    final class Message {
        @Attribute(.unique)
        var serverId: Int

        var chat: Chat?
        var senderId: Int?
        var createdAt: Date
        // the server's fallback text with the coordinates for a location message, which shows the location instead
        var content: String?
        var imageUrl: String?
        // the shared position of a location message, nil for other messages
        var latitude: Double?
        var longitude: Double?

        init(serverId: Int, chat: Chat, senderId: Int?, createdAt: Date, content: String? = nil, imageUrl: String? = nil, latitude: Double? = nil, longitude: Double? = nil) {
            self.serverId = serverId
            self.chat = chat
            self.senderId = senderId
            self.createdAt = createdAt
            self.content = content
            self.imageUrl = imageUrl
            self.latitude = latitude
            self.longitude = longitude
        }
    }
}
