//
//  Exercise+Helpers.swift
//  Gym 2.0
//
//  Created by Colin Rüegg on 05.10.2026.
//

import Foundation
import SwiftData

extension Exercise {

    // English names of the equipment for which the bodyweight is the default weight of a set
    static let bodyweightEquipmentNames: Set<String> = ["Body", "Pull Up Bar"]

    // At most this many images, e.g. one per keyframe of the movement (MAX_EXERCISE_IMAGES of the server)
    static let maxImages = 10

    // The reference data is stored by server id, these look the models up in the context of the exercise

    var muscleGroup: MuscleGroup? {
        let id = muscleGroupId
        return try? modelContext?.fetch(FetchDescriptor<MuscleGroup>(predicate: #Predicate { $0.serverId == id })).first
    }

    var equipment: Equipment? {
        let id = equipmentId
        return try? modelContext?.fetch(FetchDescriptor<Equipment>(predicate: #Predicate { $0.serverId == id })).first
    }

    var primaryMuscles: [Muscle] {
        muscles(ids: primaryMuscleIds)
    }

    var secondaryMuscles: [Muscle] {
        muscles(ids: secondaryMuscleIds)
    }

    // The shown name first, then the aliases, which are only used by the search
    var searchNames: [String] {
        [name] + aliases
    }

    var usesBodyweight: Bool {
        Self.bodyweightEquipmentNames.contains(equipment?.codeName ?? "")
    }

    // A tap on the thumbs up (true) or down (false), the active one takes the like or dislike back.
    // Also possible for verified exercises, sent to the server by the next sync.
    func toggleLike(_ tapped: Bool) {
        like = like == tapped ? nil : tapped
        likePending = true
    }

    /// The limit of the server for the note of the user, in Unicode scalars
    static let maxNoteLength = 256

    /// The note to store of the text of the note field: trimmed and cut to the limit of the server, nil if empty
    static func note(from text: String) -> String? {
        let limited = text.trimmingCharacters(in: .whitespacesAndNewlines)
            .prefix(unicodeScalars: maxNoteLength)
            .trimmingCharacters(in: .whitespacesAndNewlines)
        return limited.isEmpty ? nil : limited
    }

    /// Sets the note of the user, also on a verified exercise, sent to the server by the next sync. Returns false if
    /// the note stays the same.
    @discardableResult
    func setNote(_ text: String) -> Bool {
        let newNote = Self.note(from: text)
        guard newNote != note else { return false }
        note = newNote
        notePending = true
        return true
    }

    // The metrics tracked per set, in the order they are shown
    var trackedMetrics: [SetMetric] {
        SetMetric.allCases.filter(tracks)
    }

    func tracks(_ metric: SetMetric) -> Bool {
        switch metric {
        case .reps: tracksReps
        case .weights: tracksWeights
        case .time: tracksTime
        case .intensity: tracksIntensity
        case .distance: tracksDistance
        }
    }

    // Verified exercises can't be changed. The set data of performed workouts depends on the tracked metrics,
    // so those can't be changed once the exercise is part of a workout.
    var canEdit: Bool {
        !verified
    }

    var canChangeTrackedMetrics: Bool {
        !verified && workoutExercises.isEmpty
    }

    private func muscles(ids: [Int]) -> [Muscle] {
        guard let muscles = try? modelContext?.fetch(FetchDescriptor<Muscle>(predicate: #Predicate { ids.contains($0.serverId) })) else {
            return []
        }
        // in the order of the ids
        return ids.compactMap { id in muscles.first { $0.serverId == id } }
    }
}

extension Array where Element == Exercise {

    /// The muscles these exercises train, as the main ones of at least one exercise and the ones that are only
    /// secondary. Looked up in the given muscles, which are fetched once by the view.
    func musclesWorked(in muscles: [Muscle]) -> (primary: [Muscle], secondary: [Muscle]) {
        // a deleted exercise crashes when it's read
        let exercises = filter { !$0.isGone }
        let primaryIds = Set(exercises.flatMap(\.primaryMuscleIds))
        let secondaryIds = Set(exercises.flatMap(\.secondaryMuscleIds)).subtracting(primaryIds)
        return (muscles.filter { primaryIds.contains($0.serverId) }, muscles.filter { secondaryIds.contains($0.serverId) })
    }
}
