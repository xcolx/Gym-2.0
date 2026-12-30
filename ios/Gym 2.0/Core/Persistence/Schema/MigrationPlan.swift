//
//  MigrationPlan.swift
//  Gym 2.0
//
//  Created by Colin Rüegg on 17.02.2025.
//

import Foundation
import OSLog
import SwiftData

enum MyMigrationPlan: SchemaMigrationPlan {
    static var schemas: [any VersionedSchema.Type] {
        [VersionedSchemaV1.self, VersionedSchemaV2.self, VersionedSchemaV3.self, VersionedSchemaV4.self, VersionedSchemaV5.self, VersionedSchemaV6.self, VersionedSchemaV7.self, VersionedSchemaV8.self, VersionedSchemaV9.self]
    }
    
    static var stages: [MigrationStage] {
        [migrateV1toV2, migrateV2toV3, migrateV3toV4, migrateV4toV5, migrateV5toV6, migrateV6toV7, migrateV7toV8, migrateV8toV9]
    }
    
    static let migrateV1toV2 = MigrationStage.custom(
        fromVersion: VersionedSchemaV1.self,
        toVersion: VersionedSchemaV2.self,
        willMigrate: nil){ context in
            
            let gymAIChat = VersionedSchemaV2.Chat(name: "Gym-AI")
            context.insert(gymAIChat)
            try? context.save()
        }

    // V2 data cannot be converted, since V3 references server ids. Workouts, schemes and exercises are written
    // to a file for a later import, chats, messages and friends are dropped. The store is emptied before the
    // schema changes, so that no V2 row has to be mapped to V3.
    static let migrateV2toV3 = MigrationStage.custom(
        fromVersion: VersionedSchemaV2.self,
        toVersion: VersionedSchemaV3.self,
        willMigrate: { context in

            // If a previous attempt already wrote the file, the store may already be empty
            if try LegacyV2Data.read() == nil {
                let legacyData = try LegacyV2Data(context: context)
                Logger.legacyImport.info("Legacy data: \(legacyData.workouts.count) workouts, \(legacyData.schemes.count) schemes, \(legacyData.exercises.count) exercises")
                if !legacyData.isEmpty {
                    try legacyData.write()
                }
            }

            // Children first, since their relationships to the parents are not optional
            try context.delete(model: VersionedSchemaV2.WorkoutExercise.self)
            try context.delete(model: VersionedSchemaV2.Workout.self)
            try context.delete(model: VersionedSchemaV2.ExerciseWithIndex.self)
            try context.delete(model: VersionedSchemaV2.WorkoutScheme.self)
            try context.delete(model: VersionedSchemaV2.Message.self)
            try context.delete(model: VersionedSchemaV2.Chat.self)
            try context.delete(model: VersionedSchemaV2.Friend.self)
            try context.delete(model: VersionedSchemaV2.Exercise.self)
            try context.save()
        },
        didMigrate: nil
    )

    // Optional properties and ones with a default were added (the locations of the chats, the notes of the workouts and
    // the likes of the exercises), and the set arrays can contain nil (their attributes are only renamed, see
    // WorkoutExercise.storedReps). In V3 every 0 was a value that wasn't entered, the server converted its rows the same
    // way. The sync state stays, there is nothing to push.
    static let migrateV3toV4 = MigrationStage.custom(
        fromVersion: VersionedSchemaV3.self,
        toVersion: VersionedSchemaV4.self,
        willMigrate: nil,
        didMigrate: { context in
            for workoutExercise in try context.fetch(FetchDescriptor<VersionedSchemaV4.WorkoutExercise>()) {
                workoutExercise.reps = workoutExercise.reps?.map { $0 == 0 ? nil : $0 }
                workoutExercise.weights = workoutExercise.weights?.map { $0 == 0 ? nil : $0 }
                workoutExercise.time = workoutExercise.time?.map { $0 == 0 ? nil : $0 }
                workoutExercise.intensity = workoutExercise.intensity?.map { $0 == 0 ? nil : $0 }
                workoutExercise.distance = workoutExercise.distance?.map { $0 == 0 ? nil : $0 }
            }
            try context.save()
        }
    )

    // Only User.trainingCycleDays was added, optional, so the store is migrated by SwiftData itself. The users of V4 have
    // none until the next pull, the settings show the default until then.
    static let migrateV4toV5 = MigrationStage.lightweight(
        fromVersion: VersionedSchemaV4.self,
        toVersion: VersionedSchemaV5.self
    )

    // Only the plate sets (a new model), User.plateSet and the notification preferences of User (all optional) were added,
    // so the store is migrated by SwiftData itself. The first sync loads the plate sets and the preferences, the plate
    // calculator uses the default set and the settings show the preferences as on until then.
    static let migrateV5toV6 = MigrationStage.lightweight(
        fromVersion: VersionedSchemaV5.self,
        toVersion: VersionedSchemaV6.self
    )

    // Only Workout.lastChange, User.notifyWorkoutReminders, Exercise.note (all optional) and Exercise.notePending (with a
    // default) were added, so the store is migrated by SwiftData itself. The exercises of V6 have no notes until the
    // next pull. The workouts of V6 have none until the next change or pull: ending one asks nothing, the server reminds 20
    // minutes after its start. The settings show the reminders as on until the first sync loads the preference.
    static let migrateV6toV7 = MigrationStage.lightweight(
        fromVersion: VersionedSchemaV6.self,
        toVersion: VersionedSchemaV7.self
    )

    // Only User.dataLanguage, User.tutorialSeen, User.shareStats, the englishName of the equipment, muscle groups and
    // muscles (all optional) and Exercise.otherLanguageNames (with a default) were added, so the store is migrated by SwiftData itself. The
    // settings show English until the first sync loads the language, and the names of V7 are English.
    static let migrateV7toV8 = MigrationStage.lightweight(
        fromVersion: VersionedSchemaV7.self,
        toVersion: VersionedSchemaV8.self
    )

    // Only Workout.post and User.autoPost (both optional) were added, so the store is migrated by SwiftData itself. The
    // workouts of V8 don't know whether they are posted until their next pull, and don't send it until then.
    static let migrateV8toV9 = MigrationStage.lightweight(
        fromVersion: VersionedSchemaV8.self,
        toVersion: VersionedSchemaV9.self
    )
}
