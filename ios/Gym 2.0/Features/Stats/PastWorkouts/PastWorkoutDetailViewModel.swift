//
//  PastWorkoutDetailViewModel.swift
//  Gym 2.0
//
//  Created by Colin Rüegg on 22.05.2025.
//

import Foundation
import Observation
import OSLog

/// Continuing, repeating, posting and deleting a finished workout, and saving it as one of the user's own workouts
@MainActor
@Observable
final class PastWorkoutDetailViewModel {

    @ObservationIgnored private let workouts: WorkoutRepository

    init(workouts: WorkoutRepository) {
        self.workouts = workouts
    }

    /// Continues the workout if no other one is in progress, returns whether it was continued
    func continueWorkout(_ workout: Workout) -> Bool {
        if workouts.inProgressWorkouts()?.isEmpty ?? false {
            workout.inProgress = true
            // Started its duration ago, so that the timer continues where it stopped
            workout.date = Date().addingTimeInterval(-Double(workout.duration) * 60)
            // Continuing is a change: the reminder to end it and the question when it ends count from now
            workout.lastChange = .now
            workout.markChanged(includingExercises: false)
            return true
        }
        return false
    }

    // The exercises of the workout in the order they were done, deleted ones left out.
    // nil while a workout is in progress, which the workout tab would show instead.
    func exercisesToRepeat(_ workout: Workout) -> [Exercise]? {
        guard workouts.inProgressWorkouts()?.isEmpty ?? false else { return nil }
        return exercisesDone(in: workout)
    }

    /// The exercises of the workout in the order they were done, deleted ones left out: the exercises of the
    /// workout scheme made from it
    func exercisesDone(in workout: Workout) -> [Exercise] {
        workout.workoutExercises
            .sorted { $0.index < $1.index }
            .compactMap(\.exercise)
            .filter { !$0.isGone }
    }

    /// Adds the workout to the feed of the friends, or removes it if it's there
    func togglePost(_ workout: Workout) {
        workouts.setPost(workout.post != true, for: workout)
    }

    /// Deletes the workout, also on the server with the next sync
    func delete(_ workout: Workout) {
        do {
            try workouts.delete(workout)
        } catch {
            Logger.workout.error("Saving the context after deleting the workout failed: \(error.localizedDescription, privacy: .public)")
        }
    }
}
