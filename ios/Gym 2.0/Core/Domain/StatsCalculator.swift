//
//  StatsCalculator.swift
//  Gym 2.0
//
//  Created by Colin Rüegg on 12.09.2024.
//

import Foundation

/// Sums, averages and records over the sets of workouts, in the units they are stored in (kg, m, s).
///
/// Every metric is only tracked by some exercises: an exercise that doesn't track it has nil instead of an array
/// and is left out. Averages are per entry, so the right and the left side of a unilateral set count separately,
/// and only over the entries in which the value was entered (not nil, an entered 0 counts).
struct StatsSummary: Sendable {

    var workouts = 0
    /// In minutes, only for summaries of whole workouts
    var duration = 0
    /// A right and a left entry of a unilateral exercise are one set
    var sets = 0

    var reps = Metric()
    /// Sum of reps x weight, only of exercises that track both
    var volume = 0.0
    var weights = Metric()
    /// In seconds
    var time = Metric()
    var intensity = Metric()
    /// In meters
    var distance = Metric()

    struct Metric: Sendable {
        /// Whether any of the exercises tracks it
        var isTracked = false
        var total = 0.0
        /// Entries with an entered value, also 0
        var count = 0
        var max = 0.0

        var average: Double? {
            count > 0 ? total / Double(count) : nil
        }

        fileprivate mutating func add<Value: BinaryInteger>(_ values: [Value?]?) {
            add(values?.map { $0.map(Double.init) })
        }

        fileprivate mutating func add(_ values: [Double?]?) {
            guard let values else { return }
            isTracked = true
            for case let value? in values {
                total += value
                count += 1
                max = Swift.max(max, value)
            }
        }
    }
}

enum StatsCalculator {

    /// Over the finished workouts, including their duration
    static func summary(of workouts: [Workout]) -> StatsSummary {
        var summary = summary(of: workouts.flatMap(\.workoutExercises))
        summary.workouts = workouts.count
        summary.duration = workouts.reduce(0) { $0 + $1.duration }
        return summary
    }

    /// Over single exercises of workouts, e.g. all the times one exercise was done. `workouts` counts the workouts
    /// they are part of, `duration` stays 0.
    static func summary(of workoutExercises: [WorkoutExercise]) -> StatsSummary {
        var summary = StatsSummary()
        summary.workouts = Set(workoutExercises.compactMap { $0.workout?.persistentModelID }).count

        for workoutExercise in workoutExercises {
            summary.sets += workoutExercise.getNumberOfSets()
            summary.reps.add(workoutExercise.reps)
            summary.weights.add(workoutExercise.weights)
            summary.time.add(workoutExercise.time)
            summary.intensity.add(workoutExercise.intensity)
            summary.distance.add(workoutExercise.distance)
            summary.volume += workoutExercise.volume
        }
        return summary
    }
}

// MARK: - Formatting

extension StatsSummary {

    /// e.g. "1 h 5 min"
    static func formatDuration(minutes: Int) -> String {
        if minutes < 60 {
            return "\(minutes) min".leftToRight
        }
        return "\(minutes / 60) h \(minutes % 60) min".leftToRight
    }

    /// Short for the totals, e.g. "45 min", "2.5 h" or "168 h"
    static func formatHours(minutes: Int, locale: Locale = .current) -> String {
        if minutes < 60 {
            return "\(minutes) min".leftToRight
        } else if minutes < 598 { // 598 and 599 are rounded up to 10.0, which is ugly
            return (UnitSystem.fixed(Double(minutes) / 60, decimals: 1, locale: locale) + " h").leftToRight
        } else {
            return (UnitSystem.fixed(Double(minutes) / 60, decimals: 0, locale: locale) + " h").leftToRight
        }
    }

    /// e.g. "45 s", "2 min 5 s" or "1 h 2 min"
    static func formatTime(seconds: Double) -> String {
        let seconds = Int(seconds.rounded())
        if seconds < 60 {
            return "\(seconds) s".leftToRight
        } else if seconds < 3600 {
            return (seconds % 60 == 0 ? "\(seconds / 60) min" : "\(seconds / 60) min \(seconds % 60) s").leftToRight
        }
        return formatDuration(minutes: seconds / 60)
    }

    /// The time of a single set, e.g. "0:45", "1:30" or "1:00:00"
    static func formatSetTime(seconds: Int) -> String {
        if seconds >= 3600 {
            return String(format: "%d:%02d:%02d", seconds / 3600, seconds / 60 % 60, seconds % 60)
        }
        return String(format: "%d:%02d", seconds / 60, seconds % 60)
    }

    /// e.g. "lvl 5.5"
    static func formatIntensity(_ intensity: Double) -> String {
        "lvl " + UnitSystem.number(intensity, maxDecimals: 1)
    }
}
