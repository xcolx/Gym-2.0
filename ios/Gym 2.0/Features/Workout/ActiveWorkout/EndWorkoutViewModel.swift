//
//  EndWorkoutViewModel.swift
//  Gym 2.0
//
//  Created by Colin Rüegg on 22.10.2026.
//

import Foundation
import Observation
import OSLog

/// Ending the workout in progress, or discarding it if nothing was entered. A workout started from a scheme whose
/// exercises were changed asks first whether the changes are saved to the scheme.
@MainActor
@Observable
final class EndWorkoutViewModel {

    /// What happened to the workout, the view leaves it then
    enum Outcome: Equatable {
        /// Saved with its duration in minutes and the emojis it earned for the celebration, see CelebrationBadges
        case ended(duration: Int, badges: [String])
        /// Deleted, nothing was saved
        case discarded

        /// The duration in minutes if it was saved
        var duration: Int? {
            if case .ended(let duration, _) = self { duration } else { nil }
        }
    }

    let workout: Workout
    @ObservationIgnored private let workouts: WorkoutRepository

    /// Set while asking whether the workout ended at the last change, see Workout.suggestedEnd
    var suggestedEnd: Date? = nil
    /// Set when nothing was entered, ending would delete the workout
    var asksToDiscardEmpty = false
    /// Set while asking whether the exercises changed during the workout are saved to its scheme, see
    /// Workout.schemeChanges. The workout ends with the answer.
    var schemeChanges: SchemeChangesQuestion? = nil

    struct SchemeChangesQuestion {
        let changes: Workout.SchemeChanges
        /// When the workout ends
        let end: Date
    }

    init(workout: Workout, workouts: WorkoutRepository) {
        self.workout = workout
        self.workouts = workouts
    }

    /// Asks first if nothing was entered or the workout probably ended earlier. Returns the outcome if it ended right away.
    func requestEnd(bodyWeight: Double) -> Outcome? {
        if !workout.hasEnteredValues(bodyWeight: bodyWeight) {
            asksToDiscardEmpty = true
        } else if let end = workout.suggestedEnd() {
            suggestedEnd = end
        } else {
            return confirmEnd(bodyWeight: bodyWeight)
        }
        return nil
    }

    /// Ends the workout at `end`, unless its exercises were changed: then it asks first whether the changes are saved to
    /// the scheme. Returns the outcome if it ended right away.
    func confirmEnd(at end: Date = .now, bodyWeight: Double) -> Outcome? {
        if let changes = workout.schemeChanges(in: workouts.context) {
            schemeChanges = SchemeChangesQuestion(changes: changes, end: end)
            return nil
        }
        return self.end(at: end, bodyWeight: bodyWeight)
    }

    /// The answer to the question of `schemeChanges`: the workout ends in both cases
    func answerSchemeChanges(_ question: SchemeChangesQuestion, save: Bool, bodyWeight: Double) -> Outcome {
        if save, !question.changes.scheme.isDeleted {
            let scheme = question.changes.scheme
            WorkoutSchemeRepository(context: workouts.context).update(scheme, name: scheme.name, exercises: question.changes.exercises)
        }
        return end(at: question.end, bodyWeight: bodyWeight)
    }

    /// Saves the workout ended at `end`. A workout without entered values is deleted instead.
    func end(at end: Date = .now, bodyWeight: Double) -> Outcome {
        // saved first so the workout isn't in progress anymore when it leaves the path, see MainView
        if let duration = workouts.end(workout, bodyWeight: bodyWeight, at: end) {
            let badges = CelebrationBadges.badges(of: workout, comparedWith: workouts.finishedWorkouts())
            return .ended(duration: duration, badges: badges)
        }
        return .discarded
    }

    /// Like cancelling it, nothing is saved
    func discard() {
        WorkoutLastChange.remove(workout.clientUUID)
        WorkoutSchemeOrigin.remove(workout.clientUUID)
        do {
            try workouts.delete(workout)
        } catch {
            Logger.workout.error("Saving the context after discarding the workout failed: \(error.localizedDescription, privacy: .public)")
        }
    }

    // The time, with the day if it wasn't today
    static func format(_ date: Date) -> String {
        date.formatted(date: Calendar.current.isDateInToday(date) ? .omitted : .abbreviated, time: .shortened)
    }
}
