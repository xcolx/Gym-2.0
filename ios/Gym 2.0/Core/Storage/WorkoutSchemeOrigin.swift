//
//  WorkoutSchemeOrigin.swift
//  Gym 2.0
//
//  Created by Colin Rüegg on 05.12.2026.
//

import Foundation
import SwiftData

/// The scheme a workout in progress was started from on this device and the exercises it started with, by client UUID
/// of the workout. When the exercises were changed during the workout, ending it asks whether the changes are saved to
/// the scheme (`Workout.schemeChanges`). Only stored in the UserDefaults, never synced: on another device the workout
/// has no origin and ends without the question.
enum WorkoutSchemeOrigin {
    private static let key = "workoutSchemeOrigin"

    struct Origin: Codable, Equatable {
        /// The client UUID of the scheme
        let scheme: UUID
        /// The client UUIDs of the exercises the workout started with, in their order
        let exercises: [UUID]
    }

    private static var all: [UUID: Origin] {
        guard let data = UserDefaults.standard.data(forKey: key) else { return [:] }
        return (try? JSONDecoder().decode([UUID: Origin].self, from: data)) ?? [:]
    }

    static func record(_ workoutClientUUID: UUID, scheme: UUID, exercises: [UUID]) {
        var origins = all
        origins[workoutClientUUID] = Origin(scheme: scheme, exercises: exercises)
        save(origins)
    }

    static func origin(of workoutClientUUID: UUID) -> Origin? {
        all[workoutClientUUID]
    }

    /// When the workout is ended or cancelled
    static func remove(_ workoutClientUUID: UUID) {
        var origins = all
        guard origins.removeValue(forKey: workoutClientUUID) != nil else { return }
        save(origins)
    }

    static func removeAll() {
        UserDefaults.standard.removeObject(forKey: key)
    }

    private static func save(_ origins: [UUID: Origin]) {
        UserDefaults.standard.set(try? JSONEncoder().encode(origins), forKey: key)
    }
}

extension Workout {

    /// Exercises changed during a workout started from a scheme, offered to be saved to the scheme when it ends
    struct SchemeChanges {
        let scheme: WorkoutScheme
        /// The exercises of the workout in their order, the new list of the scheme
        let exercises: [Exercise]
    }

    /// The exercises of the workout if they were added, removed or reordered since it was started from a scheme on this
    /// device. Nil without changes, without exercises, if the workout wasn't started from a scheme here (e.g. on another
    /// device) or if the scheme was deleted.
    func schemeChanges(in context: ModelContext) -> SchemeChanges? {
        guard let origin = WorkoutSchemeOrigin.origin(of: clientUUID) else { return nil }
        let schemeUUID = origin.scheme
        let descriptor = FetchDescriptor<WorkoutScheme>(predicate: #Predicate { $0.clientUUID == schemeUUID })
        guard let scheme = (try? context.fetch(descriptor))?.first else { return nil }
        let exercises = workoutExercises.sorted { $0.index < $1.index }.compactMap(\.exercise).filter { !$0.isGone }
        guard !exercises.isEmpty, exercises.map(\.clientUUID) != origin.exercises else { return nil }
        return SchemeChanges(scheme: scheme, exercises: exercises)
    }
}
