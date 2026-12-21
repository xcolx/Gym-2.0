//
//  WorkoutRecap.swift
//  Gym 2.0
//
//  Created by Colin Rüegg on 07.12.2026.
//
//  What the recap of a past workout shows, seen from one of its exercises: a long press on a row of the history of an
//  exercise while doing it in a workout. It answers why that time went like it did: the notes of the workout, where
//  the exercise was in it and which exercises before it trained the same muscles. Drawn by PastWorkoutRecapView.
//

import Foundation

struct WorkoutRecapContent {

    struct ExerciseLine: Equatable, Identifiable {
        /// The position in the workout, from 1
        let number: Int
        let name: String
        let verified: Bool
        /// Its sets, e.g. "10x, 60.0 kg"
        let sets: [String]
        /// The exercise the recap was opened from
        let isFocused: Bool
        /// The primary muscles it shares with the focused exercise, only for the exercises before it
        let sharedMuscles: [String]

        var id: Int { number }
    }

    let name: String
    /// e.g. "Mon, 12 Oct 2026"
    let date: String
    /// e.g. "1 h 15 min"
    let duration: String
    /// Trimmed, nil if the workout has none
    let notes: String?
    /// All exercises in the order of the workout
    let exercises: [ExerciseLine]
    /// e.g. "Exercise 6 of 9"
    let position: String
    /// How many exercises before it trained the same muscles, nil for the first exercise or one without muscles
    let earlierExercises: String?

    init(workout: Workout, focused: WorkoutExercise, weightUnit: UnitSystem, distanceUnit: UnitSystem) {
        let sorted = workout.workoutExercises.sorted { $0.index < $1.index }
        let focusedIndex = sorted.firstIndex(of: focused) ?? 0
        let shared = Self.sharedPrimaryMuscleIds(
            of: sorted.map { $0.exercise?.primaryMuscleIds ?? [] },
            focusedIndex: focusedIndex
        )

        exercises = sorted.enumerated().map { index, workoutExercise in
            let sharedIds = index < shared.count ? shared[index] : []
            let muscles = workoutExercise.exercise?.primaryMuscles ?? []
            return ExerciseLine(
                number: index + 1,
                name: workoutExercise.exercise?.name ?? "",
                verified: workoutExercise.exercise?.verified ?? false,
                sets: (0..<workoutExercise.entryCount).map {
                    workoutExercise.entryDescription(at: $0, weightUnit: weightUnit, distanceUnit: distanceUnit)
                },
                isFocused: index == focusedIndex,
                sharedMuscles: sharedIds.compactMap { id in muscles.first { $0.serverId == id }?.name }
            )
        }

        let trimmedNotes = workout.notes?.trimmingCharacters(in: .whitespacesAndNewlines)
        name = workout.name
        date = workout.date.formatted(.dateTime.weekday(.abbreviated).day().month(.abbreviated).year())
        duration = StatsSummary.formatDuration(minutes: workout.duration)
        notes = trimmedNotes?.isEmpty == false ? trimmedNotes : nil
        position = String(localized: "Exercise \(focusedIndex + 1) of \(sorted.count)")
        earlierExercises = (focused.exercise?.primaryMuscleIds.isEmpty ?? true)
            ? nil
            : Self.earlierExercisesText(sameMuscles: shared.filter { !$0.isEmpty }.count, earlier: focusedIndex)
    }

    /// For each exercise before the focused one, the ids of its primary muscles that are primary muscles of the focused
    /// one too, in the order of the focused exercise. Secondary muscles don't count, almost every exercise has some.
    static func sharedPrimaryMuscleIds(of primaryMuscleIds: [[Int]], focusedIndex: Int) -> [[Int]] {
        guard primaryMuscleIds.indices.contains(focusedIndex) else { return [] }
        let focused = primaryMuscleIds[focusedIndex]
        return primaryMuscleIds.prefix(focusedIndex).map { ids in
            focused.filter { ids.contains($0) }
        }
    }

    /// e.g. "3 of the 5 exercises before trained the same muscles", nil for the first exercise. A sentence per case, so
    /// that a translation can say each in its own words (e.g. a verb that agrees with the count).
    static func earlierExercisesText(sameMuscles: Int, earlier: Int) -> String? {
        switch (sameMuscles, earlier) {
        case (_, 0):
            return nil
        case (0, 1):
            return String(localized: "The exercise before trained other muscles")
        case (0, _):
            return String(localized: "None of the \(earlier) exercises before trained the same muscles")
        case (1, 1):
            return String(localized: "The exercise before trained the same muscles")
        case (_, _) where sameMuscles == earlier:
            return String(localized: "All \(earlier) exercises before trained the same muscles")
        default:
            return String(localized: "\(sameMuscles) of the \(earlier) exercises before trained the same muscles")
        }
    }
}
