//
//  PersonalRecords.swift
//  Gym 2.0
//
//  Created by Colin Rüegg on 13.12.2026.
//
//  Mirrored by web/src/lib/domain/personal-record.ts
//

import Foundation

/// The metrics an exercise tracks, they decide how its sets are compared
struct TrackedMetrics: Sendable {
    var reps = false
    var weights = false
    var time = false
    var intensity = false
    var distance = false
}

extension Exercise {
    /// The metrics it tracks, to compare its sets
    var recordMetrics: TrackedMetrics {
        TrackedMetrics(reps: tracksReps, weights: tracksWeights, time: tracksTime, intensity: tracksIntensity, distance: tracksDistance)
    }
}

/// The values of one set, nil if not entered. Of a unilateral set the average of the right and the left side (of the
/// sides that have a value), so reps can have decimals.
struct SetRecordValues: Equatable, Sendable {
    var reps: Double?
    var weights: Double?
    var time: Double?
    var intensity: Double?
    var distance: Double?

    subscript(metric: SetMetric) -> Double? {
        switch metric {
        case .reps: reps
        case .weights: weights
        case .time: time
        case .intensity: intensity
        case .distance: distance
        }
    }

    /// The values of the set that starts at the entry `index`, both sides of a unilateral set averaged
    init(of workoutExercise: WorkoutExercise, at index: Int) {
        let entries = workoutExercise.unilateral ? 2 : 1
        func average(_ metric: SetMetric) -> Double? {
            let values = (index..<index + entries).compactMap { workoutExercise.value(of: metric, at: $0) }
            return values.isEmpty ? nil : values.reduce(0, +) / Double(values.count)
        }
        self.init(reps: average(.reps), weights: average(.weights), time: average(.time), intensity: average(.intensity), distance: average(.distance))
    }

    init(reps: Double? = nil, weights: Double? = nil, time: Double? = nil, intensity: Double? = nil, distance: Double? = nil) {
        self.reps = reps
        self.weights = weights
        self.time = time
        self.intensity = intensity
        self.distance = distance
    }
}

/// One set of a workout exercise that holds a record
struct RecordSet {
    let workoutExercise: WorkoutExercise
    /// The first entry of the set, of a unilateral set the right side
    let index: Int
    /// 1, or 2 for a unilateral set (right and left)
    let entries: Int
    let values: SetRecordValues

    /// Whether the entry belongs to the set, both sides of a unilateral set do
    func contains(_ workoutExercise: WorkoutExercise, entry: Int) -> Bool {
        self.workoutExercise == workoutExercise && (index..<index + entries).contains(entry)
    }
}

/// The personal records of an exercise in the times it was done
struct PersonalRecords {

    /// The best set, see `order(for:)`
    var best: RecordSet?
    /// The set with the highest estimated one-rep max, only of exercises that track reps and weight
    var oneRepMax: RecordSet?

    /// The estimated one-rep max of `oneRepMax`
    var oneRepMaxValue: Double? {
        oneRepMax.flatMap { Self.estimatedOneRepMax($0.values) }
    }

    struct Key: Equatable {
        let metric: SetMetric
        let higherIsBetter: Bool
    }

    /// `history` is the newest first: of equal sets, the first one done holds the record
    init(of tracks: TrackedMetrics, in history: [WorkoutExercise]) {
        let tracksOneRepMax = tracks.reps && tracks.weights
        for workoutExercise in history.reversed() {
            let entries = workoutExercise.unilateral ? 2 : 1
            for index in stride(from: 0, to: workoutExercise.entryCount, by: entries) {
                let values = SetRecordValues(of: workoutExercise, at: index)
                guard Self.canBeRecord(tracks, values) else { continue }
                let set = RecordSet(workoutExercise: workoutExercise, index: index, entries: entries, values: values)

                if best == nil || Self.compare(tracks, values, best!.values) > 0 {
                    best = set
                }
                if tracksOneRepMax, Self.estimatedOneRepMax(values) != nil,
                   oneRepMax == nil || Self.compareOneRepMaxes(values, oneRepMax!.values) > 0 {
                    oneRepMax = set
                }
            }
        }
    }

    /// The records of the exercise as they were right after the workout was done, for looking back at it: the later
    /// workouts are left out. The first time an exercise was done sets its first records.
    init(of exercise: Exercise, asOf workout: Workout) {
        let date = workout.date
        let untilThen = exercise.workoutExercises
            .compactMap { workoutExercise -> (workoutExercise: WorkoutExercise, date: Date)? in
                guard !workoutExercise.isGone, let other = workoutExercise.workout, !other.isGone, !other.inProgress,
                      other == workout || other.date < date
                else { return nil }
                return (workoutExercise, other.date)
            }
            .sorted { $0.date != $1.date ? $0.date > $1.date : $0.workoutExercise.index > $1.workoutExercise.index }
        self.init(of: exercise.recordMetrics, in: untilThen.map(\.workoutExercise))
    }

    /// Which record a set holds, the personal record if it holds both
    enum Kind {
        case best, oneRepMax
    }

    /// The record that the entry of the workout exercise belongs to (both sides of a unilateral set do), nil if none.
    /// `isFirst` is its first entry, which shows the trophy.
    func record(of workoutExercise: WorkoutExercise, entry: Int) -> (kind: Kind, isFirst: Bool)? {
        if let best, best.contains(workoutExercise, entry: entry) { return (.best, best.index == entry) }
        if let oneRepMax, oneRepMax.contains(workoutExercise, entry: entry) { return (.oneRepMax, oneRepMax.index == entry) }
        return nil
    }

    /// The order in which the values of two sets are compared, the first that differs decides:
    /// - The time is the effort (longer is better) if the exercise tracks neither reps nor distance, e.g. a plank. Then
    ///   it comes first, the weight only breaks ties.
    /// - Otherwise weight, reps and distance, more is better, then the time as what the set cost (shorter is better),
    ///   e.g. 5 km in 24 min beat 5 km in 25 min.
    /// - The intensity only breaks the last ties.
    static func order(for tracks: TrackedMetrics) -> [Key] {
        let timeIsEffort = tracks.time && !tracks.reps && !tracks.distance
        var keys: [Key] = []
        if timeIsEffort { keys.append(Key(metric: .time, higherIsBetter: true)) }
        if tracks.weights { keys.append(Key(metric: .weights, higherIsBetter: true)) }
        if tracks.reps { keys.append(Key(metric: .reps, higherIsBetter: true)) }
        if tracks.distance { keys.append(Key(metric: .distance, higherIsBetter: true)) }
        if tracks.time && !timeIsEffort { keys.append(Key(metric: .time, higherIsBetter: false)) }
        if tracks.intensity { keys.append(Key(metric: .intensity, higherIsBetter: true)) }
        return keys
    }

    /// A positive value, nil if not entered or 0 (no value counts more than a 0 or less than nothing)
    private static func positive(_ value: Double?) -> Double? {
        value.flatMap { $0 > 0 ? $0 : nil }
    }

    /// Positive if `a` is the better set, negative if `b` is, 0 if they are equal. A missing value is worse than any.
    static func compare(_ tracks: TrackedMetrics, _ a: SetRecordValues, _ b: SetRecordValues) -> Int {
        for key in order(for: tracks) {
            let valueA = positive(a[key.metric])
            let valueB = positive(b[key.metric])
            if valueA == valueB { continue }
            guard let valueA else { return -1 }
            guard let valueB else { return 1 }
            return (valueA > valueB) == key.higherIsBetter ? 1 : -1
        }
        return 0
    }

    /// The estimated one-rep max after Epley, `weight × (1 + reps / 30)`. A single is its own weight, more than 12 reps
    /// count as 12: the formula overrates long sets. Nil without weight or reps.
    static func estimatedOneRepMax(_ values: SetRecordValues) -> Double? {
        guard let weight = positive(values.weights), let reps = positive(values.reps) else { return nil }
        if reps <= 1 { return weight }
        return weight * (1 + min(reps, 12) / 30)
    }

    /// Like `compare` by the estimated one-rep max, then the weight, then the reps
    static func compareOneRepMaxes(_ a: SetRecordValues, _ b: SetRecordValues) -> Int {
        let oneRepMaxA = estimatedOneRepMax(a) ?? 0
        let oneRepMaxB = estimatedOneRepMax(b) ?? 0
        if oneRepMaxA != oneRepMaxB { return oneRepMaxA > oneRepMaxB ? 1 : -1 }
        return compare(TrackedMetrics(reps: true, weights: true), a, b)
    }

    /// Whether the set can hold a record: something it should have more of (not the time it cost) was entered, and it
    /// isn't a failed attempt (0 reps entered, on both sides of a unilateral set).
    private static func canBeRecord(_ tracks: TrackedMetrics, _ values: SetRecordValues) -> Bool {
        if tracks.reps && values.reps == 0 { return false }
        return order(for: tracks).contains { $0.higherIsBetter && positive(values[$0.metric]) != nil }
    }

    /// Whether these records beat `before`: a better set or a higher estimated one-rep max. Nothing beats no record.
    func beat(_ before: PersonalRecords, tracks: TrackedMetrics) -> Bool {
        if let best, let previous = before.best, Self.compare(tracks, best.values, previous.values) > 0 {
            return true
        }
        if let oneRepMax, let previous = before.oneRepMax, Self.compareOneRepMaxes(oneRepMax.values, previous.values) > 0 {
            return true
        }
        return false
    }

    /// e.g. "10x 100.0 kg", "82.3 kg, 1:00" or "24:00, 5 km", the entered values in the order of the set table. The
    /// averaged reps of a unilateral set can have a decimal.
    static func format(_ values: SetRecordValues, weightUnit: UnitSystem, distanceUnit: UnitSystem) -> String {
        var parts: [String] = []
        let weight = values.weights.map { weightUnit.formatWeight(kilograms: $0) }
        let reps = values.reps.map { UnitSystem.number($0, maxDecimals: 1) + "x" }
        if let reps, let weight, (values.reps ?? 0) > 0 {
            parts.append("\(reps) \(weight)")
        } else {
            if let reps { parts.append(reps) }
            if let weight { parts.append(weight) }
        }
        if let time = values.time { parts.append(StatsSummary.formatSetTime(seconds: Int(time.rounded()))) }
        if let intensity = values.intensity { parts.append(StatsSummary.formatIntensity(intensity)) }
        if let distance = values.distance { parts.append(distanceUnit.formatDistance(meters: distance)) }
        return parts.isEmpty ? "–" : parts.joined(separator: ", ").leftToRight
    }
}
