//
//  MigrationTests.swift
//  Gym 2.0Tests
//
//  Created by Colin Rüegg on 21.10.2026.
//
//  Core/Persistence/Schema: stores of earlier versions are migrated to the current schema. V2 data can't be converted
//  (V3 references server ids), so the V2 → V3 migration writes it to LegacyV2Data.json and empties the store.
//

import CryptoKit
import Foundation
import SwiftData
import Testing
@testable import Gym_2_0

@MainActor
struct SchemaTests {

    @Test func opensAnInMemoryStoreWithTheCurrentSchema() throws {
        let store = try TestStore()
        store.insertReferenceData()
        let exercise = store.exercise("Squat", serverId: 1)
        store.workout(exercises: [(exercise, Sets(reps: [5], weights: [100]))])
        try store.context.save()
        #expect(try store.context.fetchAll(Workout.self).first?.workoutExercises.first?.exercise?.name == "Squat")
    }

    @Test func theMigrationPlanEndsWithTheCurrentSchema() {
        #expect(MyMigrationPlan.schemas.last.map(ObjectIdentifier.init) == ObjectIdentifier(CurrentVersionOfSchema.self))
        #expect(MyMigrationPlan.schemas.count == MyMigrationPlan.stages.count + 1)
        #expect(CurrentVersionOfSchema.versionIdentifier == Schema.Version(9, 0, 0))
        #expect(CurrentVersionOfSchema.models.count == 13)
    }

    /// The fingerprints of the versions that are in a released app, never change one. SwiftData only opens a store whose
    /// models are exactly the ones of a version: after a change, everyone who updates would start with an empty store and
    /// lose what wasn't uploaded yet. A change needs a new version instead.
    static let releasedVersions: [(version: any VersionedSchema.Type, fingerprint: String)] = [
        (VersionedSchemaV1.self, "b8dfab439705ee54"),
        (VersionedSchemaV2.self, "814f35a5b789bb2c"),
        (VersionedSchemaV3.self, "a3eeabe5e93e7932"),
        (VersionedSchemaV4.self, "e5c0f416d9d2d777"),
        (VersionedSchemaV5.self, "8c1abb0463c6aac3"),
        (VersionedSchemaV6.self, "ac22337fefa22380"),
        (VersionedSchemaV7.self, "42f17205af796cfd"),
        (VersionedSchemaV8.self, "c1f001f4aa82095b")
    ]

    @Test(arguments: releasedVersions.indices)
    func theReleasedVersionsNeverChange(index: Int) {
        let released = Self.releasedVersions[index]
        #expect(fingerprint(of: released.version) == released.fingerprint, "\(released.version) is in a released app, add a new version instead")
    }

    /// A hash of the models with their attributes and relationships
    private func fingerprint(of version: any VersionedSchema.Type) -> String {
        let entities = Schema(versionedSchema: version).entities.map { entity in
            let attributes = entity.attributes.map { "\($0.name) \($0.originalName) \($0.valueType) \($0.isOptional) \($0.isUnique) \($0.isTransformable)" }
            let relationships = entity.relationships.map { "\($0.name) \($0.originalName) \($0.destination) \($0.isOptional) \($0.isToOneRelationship) \($0.inverseName ?? "") \($0.deleteRule)" }
            return ([entity.name] + attributes.sorted() + relationships.sorted()).joined(separator: "\n")
        }
        let hash = SHA256.hash(data: Data(entities.sorted().joined(separator: "\n\n").utf8))
        return hash.prefix(8).map { String(format: "%02x", $0) }.joined()
    }
}

extension GlobalStateTests {

    @MainActor
    @Suite struct MigrationTests {

        let globalState = GlobalStateSnapshot()
        let directory = URL.temporaryDirectory.appending(path: "MigrationTests-\(UUID().uuidString)", directoryHint: .isDirectory)
        var storeURL: URL { directory.appending(path: "test.store") }

        init() throws {
            try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
        }

        /// Opens the store like CustomContainer does, with the current schema and the migration plan
        func openCurrent() throws -> ModelContainer {
            let schema = Schema(versionedSchema: CurrentVersionOfSchema.self)
            return try ModelContainer(for: schema, migrationPlan: MyMigrationPlan.self, configurations: ModelConfiguration(schema: schema, url: storeURL))
        }

        func create<Version: VersionedSchema>(_ version: Version.Type, fill: (ModelContext) throws -> Void) throws {
            let schema = Schema(versionedSchema: version)
            let container = try ModelContainer(for: schema, configurations: ModelConfiguration(schema: schema, url: storeURL))
            let context = ModelContext(container)
            try fill(context)
            try context.save()
        }

        func cleanUp() {
            try? FileManager.default.removeItem(at: directory)
        }

        @Test func createsANewStoreWithTheCurrentSchema() throws {
            defer { cleanUp() }
            do {
                let container = try openCurrent()
                container.mainContext.insert(Workout(name: "Legs"))
                try container.mainContext.save()
            }
            let reopened = try openCurrent()
            #expect(try reopened.mainContext.fetchAll(Workout.self).map(\.name) == ["Legs"])
            #expect(!LegacyV2Data.exists)
        }

        @Test func storesZeroAndNotEnteredApart() throws {
            defer { cleanUp() }
            do {
                let container = try openCurrent()
                let workout = Workout(name: "Legs")
                let exercise = Exercise(name: "Squat", muscleGroupId: 1, equipmentId: 1)
                container.mainContext.insert(workout)
                container.mainContext.insert(exercise)
                container.mainContext.insert(WorkoutExercise(workout: workout, exercise: exercise, index: 0, reps: [0, nil], weights: [nil, 0], intensity: [-1.5, nil]))
                try container.mainContext.save()
            }
            let reopened = try openCurrent()
            let workoutExercise = try #require(try reopened.mainContext.fetchAll(WorkoutExercise.self).first)
            #expect(workoutExercise.reps == [0, nil])
            #expect(workoutExercise.weights == [nil, 0])
            #expect(workoutExercise.intensity == [-1.5, nil])
            #expect(workoutExercise.time == nil)
        }

        @Test func storesTheLikeOfAnExercise() throws {
            defer { cleanUp() }
            do {
                let container = try openCurrent()
                let exercise = Exercise(name: "Squat", muscleGroupId: 1, equipmentId: 1, verified: true)
                container.mainContext.insert(exercise)
                exercise.toggleLike(false)
                try container.mainContext.save()
            }
            let reopened = try openCurrent()
            let exercise = try #require(try reopened.mainContext.fetchAll(Exercise.self).first)
            #expect(exercise.like == false)
            #expect(exercise.likePending)
        }

        @Test func storesTheNoteOfAnExercise() throws {
            defer { cleanUp() }
            do {
                let container = try openCurrent()
                let exercise = Exercise(name: "Squat", muscleGroupId: 1, equipmentId: 1, verified: true)
                container.mainContext.insert(exercise)
                exercise.setNote("Seat 4")
                try container.mainContext.save()
            }
            let reopened = try openCurrent()
            let exercise = try #require(try reopened.mainContext.fetchAll(Exercise.self).first)
            #expect(exercise.note == "Seat 4")
            #expect(exercise.notePending)
        }

        @Test func migratesAV8StoreToV9AndDoesntKnowWhetherTheWorkoutsArePosted() throws {
            defer { cleanUp() }
            try create(VersionedSchemaV8.self) { context in
                let user = VersionedSchemaV8.User(serverId: 1, username: "colin", profileImageUrl: "", profileIconUrl: "")
                user.isCurrentUser = true
                context.insert(user)
                let workout = VersionedSchemaV8.Workout(name: "Legs")
                workout.notes = "Heavy"
                context.insert(workout)
            }

            let container = try openCurrent()
            let user = try #require(try container.mainContext.fetchAll(User.self).first)
            #expect(user.username == "colin")
            // added in V9, only the friends see the stats and nothing is posted automatically until the first sync loads them
            #expect(user.shareStats == nil)
            #expect(user.autoPost == nil)
            let workout = try #require(try container.mainContext.fetchAll(Workout.self).first)
            #expect(workout.name == "Legs")
            #expect(workout.notes == "Heavy")
            // added in V9, the server keeps its value until the next pull
            #expect(workout.post == nil)
        }

        @Test func migratesAV7StoreToV8AndKeepsTheUserWithoutADataLanguage() throws {
            defer { cleanUp() }
            try create(VersionedSchemaV7.self) { context in
                let user = VersionedSchemaV7.User(serverId: 1, username: "colin", profileImageUrl: "", profileIconUrl: "")
                user.isCurrentUser = true
                user.language = "de"
                user.notifyWorkoutReminders = false
                context.insert(user)
                context.insert(VersionedSchemaV7.Equipment(serverId: 1, name: "Barbell"))
                context.insert(VersionedSchemaV7.Exercise(name: "Squat", muscleGroupId: 1, equipmentId: 1))
            }

            let container = try openCurrent()
            let barbell = try #require(try container.mainContext.fetchAll(Equipment.self).first)
            // added in V8, until the next pull the name is the English one
            #expect(barbell.englishName == nil && barbell.codeName == "Barbell")
            #expect(try container.mainContext.fetchAll(Exercise.self).map(\.otherLanguageNames) == [[]])
            let user = try #require(try container.mainContext.fetchAll(User.self).first)
            #expect(user.username == "colin")
            #expect(user.language == "de")
            #expect(user.notifyWorkoutReminders == false)
            // added in V8, the first sync loads it (shown as English until then)
            #expect(user.dataLanguage == nil)
            // added in V8, the tutorial isn't shown before the server said that the user hasn't seen it
            #expect(user.tutorialSeen == nil)
            // added in V9, only the friends see the stats until the first sync loads it
            #expect(user.shareStats == nil)
        }

        @Test func migratesAV6StoreToV7AndKeepsTheWorkoutsWithoutALastChange() throws {
            defer { cleanUp() }
            try create(VersionedSchemaV6.self) { context in
                let workout = VersionedSchemaV6.Workout(name: "Legs")
                workout.notes = "Heavy"
                context.insert(workout)
                let user = VersionedSchemaV6.User(serverId: 1, username: "colin", profileImageUrl: "", profileIconUrl: "")
                user.isCurrentUser = true
                user.notifyFriendWorkouts = false
                context.insert(user)
                let squat = VersionedSchemaV6.Exercise(name: "Squat", muscleGroupId: 1, equipmentId: 1, verified: true)
                squat.like = true
                context.insert(squat)
            }

            let container = try openCurrent()
            let context = container.mainContext
            // added in V7, no note until the next pull
            let squat = try #require(try context.fetchAll(Exercise.self).first)
            #expect(squat.like == true)
            #expect(squat.note == nil)
            #expect(!squat.notePending)
            let user = try #require(try context.fetchAll(User.self).first)
            #expect(user.notifyFriendWorkouts == false)
            // added in V7, the first sync loads it (shown as on until then)
            #expect(user.notifyWorkoutReminders == nil)
            let workout = try #require(try context.fetchAll(Workout.self).first)
            #expect(workout.name == "Legs")
            #expect(workout.notes == "Heavy")
            #expect(workout.inProgress)
            // added in V7
            #expect(workout.lastChange == nil)

            let lastChange = Date(timeIntervalSince1970: 1_800_000_000)
            workout.lastChange = lastChange
            try context.save()
            #expect(try context.fetchAll(Workout.self).first?.lastChange == lastChange)
        }

        @Test func migratesAV5StoreToV6AndAddsThePlateSetsAndNotificationPreferences() throws {
            defer { cleanUp() }
            try create(VersionedSchemaV5.self) { context in
                let user = VersionedSchemaV5.User(serverId: 1, username: "colin", profileImageUrl: "", profileIconUrl: "")
                user.isCurrentUser = true
                user.trainingCycleDays = 5
                context.insert(user)
            }

            let container = try openCurrent()
            let context = container.mainContext
            let user = try #require(try context.fetchAll(User.self).first)
            #expect(user.trainingCycleDays == 5)
            // added in V6, the first sync loads the sets and the preferences (shown as on until then)
            #expect(user.plateSet == nil)
            #expect(try context.fetchAll(PlateSet.self).isEmpty)
            #expect(user.notifyFriendRequests == nil)
            #expect(user.notifyMessages == nil)
            #expect(user.notifyFriendWorkouts == nil)
            #expect(user.shareWorkouts == nil)

            let plateSet = PlateSet(name: "Garage", deadweight: 15)
            plateSet.plates = [Plate(color: "#FF0000", weight: 5), Plate(color: "#00FF00", weight: 10)]
            context.insert(plateSet)
            user.plateSet = plateSet
            try context.save()
            let stored = try #require(try context.fetchAll(User.self).first?.plateSet)
            #expect(stored.plates == [Plate(color: "#00FF00", weight: 10), Plate(color: "#FF0000", weight: 5)])

            // Deleting the selected set clears the selection
            context.delete(stored)
            try context.save()
            #expect(try context.fetchAll(User.self).first?.plateSet == nil)
        }

        @Test func migratesAV4StoreToV5AndKeepsTheUsersAndTheirSettings() throws {
            defer { cleanUp() }
            try create(VersionedSchemaV4.self) { context in
                let user = VersionedSchemaV4.User(serverId: 1, username: "colin", profileImageUrl: "", profileIconUrl: "")
                user.isCurrentUser = true
                user.weightUnit = UnitSystem.imperial.rawValue
                user.syncState = .updated
                context.insert(user)
                context.insert(VersionedSchemaV4.Workout(name: "Legs"))
            }

            let container = try openCurrent()
            let context = container.mainContext
            let user = try #require(try context.fetchAll(User.self).first)
            #expect(user.isCurrentUser)
            #expect(user.weightUnit == UnitSystem.imperial.rawValue)
            #expect(user.syncState == .updated)
            // added in V5, the settings use the default until the next pull
            #expect(user.trainingCycleDays == nil)
            #expect(try context.fetchAll(Workout.self).map(\.name) == ["Legs"])

            user.trainingCycleDays = 7
            try context.save()
            #expect(try context.fetchAll(User.self).first?.trainingCycleDays == 7)
        }

        @Test func migratesAV3StoreToV4AndKeepsTheChatsAndWorkouts() throws {
            defer { cleanUp() }
            try create(VersionedSchemaV3.self) { context in
                let chat = VersionedSchemaV3.Chat(serverId: 4, groupChat: false, createdAt: isoDate("2026-10-01T08:00:00Z"))
                chat.input = "Draft"
                context.insert(chat)
                context.insert(VersionedSchemaV3.Message(serverId: 10, chat: chat, senderId: 1, createdAt: isoDate("2026-10-01T09:00:00Z"), content: "Hi"))
                let workout = VersionedSchemaV3.Workout(name: "Legs")
                context.insert(workout)
                let squat = VersionedSchemaV3.Exercise(name: "Squat", muscleGroupId: 1, equipmentId: 1)
                context.insert(squat)
                let workoutExercise = VersionedSchemaV3.WorkoutExercise(workout: workout, exercise: squat, index: 0, reps: [5, 0], weights: [100, 0])
                workoutExercise.syncState = .synced
                context.insert(workoutExercise)
            }

            // The container is kept: a context without its container crashes on the first fetch
            let container = try openCurrent()
            let context = container.mainContext
            let chat = try #require(try context.fetchAll(Chat.self).first)
            #expect(chat.input == "Draft")
            #expect(chat.pendingLocation == nil)
            let message = try #require(chat.messages.first)
            #expect(message.content == "Hi")
            #expect(message.location == nil)
            let workouts = try context.fetchAll(Workout.self)
            #expect(workouts.map(\.name) == ["Legs"])
            // added in V4, empty for the workouts of V3
            #expect(workouts.first?.notes == nil)
            // added in V4, neutral for the exercises of V3
            let squat = try #require(try context.fetchAll(Exercise.self).first)
            #expect(squat.like == nil)
            #expect(!squat.likePending)
            // the values that weren't entered were 0 in V3
            let workoutExercise = try #require(workouts.first?.workoutExercises.first)
            #expect(workoutExercise.reps == [5, nil])
            #expect(workoutExercise.weights == [100, nil])
            #expect(workoutExercise.time == nil)
            #expect(workoutExercise.syncState == .synced)
            #expect(!LegacyV2Data.exists)
        }

        @Test func migratesAV2StoreToV3AndKeepsItsDataForTheImport() throws {
            defer { cleanUp() }
            let workoutDate = isoDate("2025-03-01T10:00:00Z")
            try create(VersionedSchemaV2.self) { context in
                let bench = VersionedSchemaV2.Exercise(name: "Bench Press", muscleGroup: .chest, primaryMuscles: [.chest], secondaryMuscles: [.triceps], equipment: .barbell, verified: true)
                let unused = VersionedSchemaV2.Exercise(name: "Unused", verified: true)
                let curl = VersionedSchemaV2.Exercise(name: "My Curl", exerciseDescription: "Slow", muscleGroup: .arms, primaryMuscles: [.biceps], equipment: .dumbbell, verified: false)
                curl.image = Data([0xFF, 0xD8, 0xFF])
                [bench, unused, curl].forEach(context.insert)

                let workout = VersionedSchemaV2.Workout(name: "Push", date: workoutDate, time: 75, inProgress: false)
                context.insert(workout)
                let workoutExercise = VersionedSchemaV2.WorkoutExercise(exercise: bench, unilateral: true, reps: [10, 8], weight: [60, 62.5], workout: workout, index: 0)
                context.insert(workoutExercise)
                workout.workoutExercises = [workoutExercise]

                let row = VersionedSchemaV2.ExerciseWithIndex(exercise: curl, index: 0)
                context.insert(row)
                let scheme = VersionedSchemaV2.WorkoutScheme(name: "Arms", exercises: [row])
                context.insert(scheme)

                let friend = VersionedSchemaV2.Friend(uid: "1", username: "anna")
                context.insert(friend)
                let chat = VersionedSchemaV2.Chat(friend: friend)
                context.insert(chat)
                context.insert(VersionedSchemaV2.Message(content: "Hi", sender: "anna", chat: chat))
            }

            let container = try openCurrent()
            let context = container.mainContext
            // The store is empty, everything is loaded from the server
            #expect(try context.fetchAll(Workout.self).isEmpty)
            #expect(try context.fetchAll(Exercise.self).isEmpty)
            #expect(try context.fetchAll(WorkoutScheme.self).isEmpty)
            #expect(try context.fetchAll(Chat.self).isEmpty)

            let legacy = try #require(try LegacyV2Data.read())
            #expect(Set(legacy.exercises.map(\.name)) == ["Bench Press", "My Curl"])
            let curl = try #require(legacy.exercises.first { $0.name == "My Curl" })
            #expect(!curl.verified)
            #expect(curl.exerciseDescription == "Slow")
            #expect(curl.image == Data([0xFF, 0xD8, 0xFF]))
            #expect(curl.muscleGroup == "Arms")
            #expect(curl.primaryMuscles == ["Biceps"])
            #expect(curl.equipment == "Dumbbell")

            let workout = try #require(legacy.workouts.first)
            #expect(legacy.workouts.count == 1)
            #expect(workout.name == "Push")
            #expect(workout.date == workoutDate)
            #expect(workout.duration == 75)
            #expect(workout.exercises.count == 1)
            #expect(workout.exercises.first?.exerciseName == "Bench Press")
            #expect(workout.exercises.first?.unilateral == true)
            #expect(workout.exercises.first?.reps == [10, 8])
            #expect(workout.exercises.first?.weights == [60, 62.5])

            #expect(legacy.schemes.map(\.name) == ["Arms"])
            #expect(legacy.schemes.first?.exercises.map(\.exerciseName) == ["My Curl"])

            // The new store works
            context.insert(Workout(name: "New"))
            try context.save()
        }

        @Test func doesntWriteAFileForAnEmptyV2Store() throws {
            defer { cleanUp() }
            try create(VersionedSchemaV2.self) { context in
                // Only data that isn't imported
                context.insert(VersionedSchemaV2.Chat(name: "Gym-AI"))
                context.insert(VersionedSchemaV2.Exercise(name: "Verified", verified: true))
            }
            let container = try openCurrent()
            #expect(try container.mainContext.fetchAll(Chat.self).isEmpty)
            #expect(!LegacyV2Data.exists)
        }

        @Test func keepsTheFileOfAnEarlierAttempt() throws {
            defer { cleanUp() }
            let earlier = LegacyV2Data(exercises: [], workouts: [LegacyV2Data.Workout(name: "Earlier", date: .now, duration: 1, inProgress: false, exercises: [])], schemes: [])
            try earlier.write()
            try create(VersionedSchemaV2.self) { context in
                context.insert(VersionedSchemaV2.Workout(name: "Later"))
            }
            _ = try openCurrent()
            #expect(try LegacyV2Data.read()?.workouts.map(\.name) == ["Earlier"])
            try LegacyV2Data.delete()
            #expect(!LegacyV2Data.exists)
        }

        @Test func migratesAV1StoreThroughV2ToV3() throws {
            defer { cleanUp() }
            try create(VersionedSchemaV1.self) { context in
                let squat = VersionedSchemaV1.Exercise(name: "Squat", muscleGroup: .legs, primaryMuscles: [.quads], equipment: .barbell, verified: true)
                context.insert(squat)
                let workout = VersionedSchemaV1.Workout(name: "Legs", time: 50, inProgress: false)
                context.insert(workout)
                let workoutExercise = VersionedSchemaV1.WorkoutExercise(exercise: squat, reps: [5], weight: [100], workout: workout, index: 0)
                context.insert(workoutExercise)
                workout.workoutExercises = [workoutExercise]
                context.insert(VersionedSchemaV1.Settings(bodyWeight: 80))
            }

            let container = try openCurrent()
            #expect(try container.mainContext.fetchAll(Workout.self).isEmpty)
            let legacy = try #require(try LegacyV2Data.read())
            #expect(legacy.workouts.map(\.name) == ["Legs"])
            #expect(legacy.workouts.first?.exercises.first?.exerciseName == "Squat")
            #expect(legacy.exercises.map(\.name) == ["Squat"])
        }
    }
}
