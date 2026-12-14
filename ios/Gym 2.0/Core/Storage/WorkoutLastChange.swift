//
//  WorkoutLastChange.swift
//  Gym 2.0
//
//  Created by Colin Rüegg on 16.10.2026.
//

import Foundation

/// The user's last change of a workout in progress is `Workout.lastChange`, synced with the server like the other
/// fields. The server reminds the user with a push notification to end a workout that wasn't changed for 20 minutes,
/// and when the workout is ended long after the last change, the user is asked whether it ended then instead of now
/// (`Workout.suggestedEnd`), e.g. after forgetting to end it.
enum WorkoutLastChange {
    /// Ending the workout more than this after the last change asks whether it ended then
    static let questionAfter: TimeInterval = 5 * 60

    /// The last changes were kept in the UserDefaults up to 4.3.0, only on the device. Removed with the logout.
    private static let legacyKey = "workoutLastChange"

    static func removeLegacyStore() {
        UserDefaults.standard.removeObject(forKey: legacyKey)
    }
}

extension Workout {

    /// Called by the changes of the user, records the last change while the workout is in progress (past workouts keep
    /// the one they had), which the next sync sends to the server
    func noteChange(at date: Date = .now) {
        guard inProgress else { return }
        lastChange = date
        markChanged(includingExercises: false)
    }

    /// The end to suggest instead of now: the last change, if it was after the start and more than
    /// `WorkoutLastChange.questionAfter` ago. Nil without a last change.
    func suggestedEnd(now: Date = .now) -> Date? {
        guard let lastChange, lastChange > date else { return nil }
        return now.timeIntervalSince(lastChange) > WorkoutLastChange.questionAfter ? lastChange : nil
    }
}
