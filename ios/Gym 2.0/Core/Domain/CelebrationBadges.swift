//
//  CelebrationBadges.swift
//  Gym 2.0
//
//  Created by Colin Rüegg on 04.12.2026.
//
//  Mirrors celebrationBadges in web/src/lib/domain/celebration.ts
//

import Foundation
import SwiftData

/// The emojis an ended workout earned for its celebration besides the biceps
enum CelebrationBadges {

    /// Shown at 1.5 times the size of the biceps emojis, so that they stand out
    static let scale: CGFloat = 1.5

    /// How many consecutive days with a workout (the one of the ended workout included) give a 🔥
    static let streakDays = 3
    /// The ended workout gets a ⏳ if it's among this many longest workouts
    static let longestWorkouts = 3

    /// The badges in this order:
    /// - 🚀 the first workout ever recorded
    /// - ⏳ among the 3 longest workouts (once there are at least 3 others to compare with)
    /// - 🐳 the total volume of all workouts passed another blue whale (see the "Heavy Lifter" interesting fact)
    /// - 🏆 for every exercise whose personal record (the heaviest weight with the most reps) it beat
    /// - 🌅 started before 8:00, 🌙 ended after 21:30 of the day it started, also past midnight (local time)
    /// - 🔥 a workout on at least 3 consecutive days up to the day of the workout
    /// - 📏 the longest total distance, 🏋️‍♂️ the highest volume, 📈 the most total reps of any workout
    ///
    /// The records need an earlier value to beat, so that the first workout or exercise doesn't earn them all.
    ///
    /// - Parameters:
    ///   - workout: the ended workout
    ///   - others: the other finished workouts, the ended one may be among them (it's left out)
    static func badges(of workout: Workout, comparedWith others: [Workout], calendar: Calendar = .current) -> [String] {
        let previous = others.filter { $0.persistentModelID != workout.persistentModelID }
        var badges: [String] = []

        // 🚀
        if previous.isEmpty {
            badges.append("🚀")
        }

        // ⏳
        if previous.count >= longestWorkouts && previous.filter({ $0.duration > workout.duration }).count < longestWorkouts {
            badges.append("⏳")
        }

        func volume(of workout: Workout) -> Double {
            workout.workoutExercises.reduce(0) { $0 + $1.volume }
        }
        func reps(of workout: Workout) -> Double {
            Double(workout.workoutExercises.reduce(0) { $0 + $1.totalReps })
        }
        func distance(of workout: Workout) -> Double {
            workout.workoutExercises.reduce(0) { $0 + ($1.distance ?? []).reduce(0) { $0 + ($1 ?? 0) } }
        }

        // 🐳
        let whale = InterestingFactsCalculator.blueWhaleKilograms
        let volumeBefore = previous.reduce(0) { $0 + volume(of: $1) }
        let volumeAfter = volumeBefore + volume(of: workout)
        if (volumeAfter / whale).rounded(.down) > (volumeBefore / whale).rounded(.down) {
            badges.append("🐳")
        }

        // 🏆, once per exercise, in the order of the workout
        var seenExercises = Set<PersistentIdentifier>()
        let exercises = workout.workoutExercises.sorted { $0.index < $1.index }.compactMap(\.exercise)
            .filter { seenExercises.insert($0.persistentModelID).inserted }
        for exercise in exercises {
            func ofExercise(_ workout: Workout) -> [WorkoutExercise] {
                workout.workoutExercises.filter { $0.exercise?.persistentModelID == exercise.persistentModelID }
            }
            if let record = StatsCalculator.summary(of: ofExercise(workout)).personalRecord,
               let before = StatsCalculator.summary(of: previous.flatMap(ofExercise)).personalRecord,
               record.weight > before.weight || (record.weight == before.weight && record.reps > before.reps) {
                badges.append("🏆")
            }
        }

        // 🌅 / 🌙
        if calendar.component(.hour, from: workout.date) < 8 {
            badges.append("🌅")
        }
        let end = workout.date.addingTimeInterval(TimeInterval(workout.duration * 60))
        if let lateEvening = calendar.date(bySettingHour: 21, minute: 30, second: 0, of: workout.date), end > lateEvening {
            badges.append("🌙")
        }

        // 🔥
        let workoutDays = Set(previous.map { calendar.startOfDay(for: $0.date) })
        var streak = 1
        var day = calendar.startOfDay(for: workout.date)
        while streak < streakDays,
              let dayBefore = calendar.date(byAdding: .day, value: -1, to: day),
              workoutDays.contains(dayBefore) {
            streak += 1
            day = dayBefore
        }
        if streak >= streakDays {
            badges.append("🔥")
        }

        // 📏, 🏋️‍♂️ and 📈
        func isRecord(_ value: (Workout) -> Double) -> Bool {
            let current = value(workout)
            let best = previous.map(value).max() ?? 0
            return current > 0 && best > 0 && current > best
        }
        if isRecord(distance) { badges.append("📏") }
        if isRecord(volume) { badges.append("🏋️‍♂️") }
        if isRecord(reps) { badges.append("📈") }

        return badges
    }
}
