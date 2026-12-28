//
//  WorkoutExercise+Helpers.swift
//  Gym 2.0
//
//  Created by Colin Rüegg on 24.02.2025.
//

import Foundation

// The values that can be tracked per set, weights in kilograms, time in seconds and distance in meters
enum SetMetric: CaseIterable, Hashable {
    case reps, weights, time, intensity, distance

    var name: String {
        switch self {
        case .reps: String(localized: "Reps")
        case .weights: String(localized: "Weight")
        case .time: String(localized: "Time")
        case .intensity: String(localized: "Intensity")
        case .distance: String(localized: "Distance")
        }
    }

    // The limits of the server in the stored units, reps are limited lower than on the server
    var range: ClosedRange<Double> {
        switch self {
        case .reps: 0...999
        case .weights: 0...9999.9
        case .time: 0...86400
        case .intensity: -9999.99...9999.99
        case .distance: 0...999999.999
        }
    }

    // The values the server accepts, a workout with other values is refused. Negative weights can't be entered in the
    // app, but may come from the import of the legacy data.
    var serverRange: ClosedRange<Double> {
        switch self {
        case .reps: 0...9999
        case .weights: -9999.9...9999.9
        default: range
        }
    }
}

extension WorkoutExercise {

    // Number of entries in the set arrays, unilateral exercises have two entries (right and left) per set
    var entryCount: Int {
        let counts: [Int?] = [reps?.count, weights?.count, time?.count, intensity?.count, distance?.count]
        return counts.compactMap { $0 }.first ?? 0
    }

    func getNumberOfSets() -> Int{

        if self.unilateral {
            return entryCount / 2
        } else {
            return entryCount
        }
    }

    var totalReps: Int {
        (reps ?? []).reduce(0) { $0 + ($1 ?? 0) }
    }

    // Sum of reps x weight, 0 if the exercise does not track both
    var volume: Double {
        guard let reps, let weights else { return 0 }
        return zip(reps, weights).reduce(0) { $0 + Double($1.0 ?? 0) * ($1.1 ?? 0) }
    }

    // 0 reps were entered: the set was tried but no rep succeeded, so its weight wasn't lifted and is no record. False
    // if the reps weren't entered or aren't tracked.
    func isFailedAttempt(at index: Int) -> Bool {
        value(of: .reps, at: index) == 0
    }

    // Starts the set arrays of a new workout exercise with empty sets (one by default) for every metric the exercise tracks
    func startSets(count: Int = 1, bodyWeight: Double) {
        guard let exercise else { return }
        reps = exercise.tracksReps ? [] : nil
        weights = exercise.tracksWeights ? [] : nil
        time = exercise.tracksTime ? [] : nil
        intensity = exercise.tracksIntensity ? [] : nil
        distance = exercise.tracksDistance ? [] : nil
        for _ in 0..<count * (unilateral ? 2 : 1) {
            appendEntry(bodyWeight: bodyWeight)
        }
    }

    // Marks the synced exercise as changed, so that its sets are pushed with the next sync. The functions that change
    // the sets call it, also while the workout is in progress, since it's synced then too.
    func markChanged() {
        if syncState == .synced {
            syncState = .updated
        }
    }

    // Adds one entry without values to every tracked metric, the weight starts with the bodyweight (if the user entered
    // it) for bodyweight exercises
    func appendEntry(bodyWeight: Double) {
        reps?.append(nil)
        weights?.append(exercise?.usesBodyweight == true && bodyWeight != 0 ? bodyWeight : nil)
        time?.append(nil)
        intensity?.append(nil)
        distance?.append(nil)
        markChanged()
    }

    func removeEntry(at index: Int) {
        reps?.remove(safe: index)
        weights?.remove(safe: index)
        time?.remove(safe: index)
        intensity?.remove(safe: index)
        distance?.remove(safe: index)
        markChanged()
        workout?.noteChange()
    }

    // Converts the entries together with the switch, a sync that sets unilateral from the server must not convert them
    // again: they were converted on the device that switched it
    func setUnilateral(_ unilateral: Bool) {
        guard unilateral != self.unilateral else { return }
        convertEntries(toUnilateral: unilateral)
        self.unilateral = unilateral
        workout?.noteChange()
    }

    // Takes the sets of a past workout of the exercise over: as many sets, unilateral if they were, and the values of the
    // metrics tracked now. A metric that wasn't tracked then stays empty, the weight of a bodyweight exercise starts with
    // the bodyweight as in a new set. At least one set is kept.
    func copySets(from past: WorkoutExercise, bodyWeight: Double) {
        let unilateral = past.unilateral
        var count = max(past.entryCount, 1)
        // A set of a unilateral exercise has two entries, an imported one can have an odd count
        if unilateral && count % 2 == 1 {
            count += 1
        }
        let emptyWeight = exercise?.usesBodyweight == true && bodyWeight != 0 ? bodyWeight : nil

        func copy<T>(_ current: [T?]?, _ values: [T?]?, empty: T? = nil) -> [T?]? {
            guard current != nil else { return nil }
            return (0..<count).map { (values?[safe: $0] ?? nil) ?? empty }
        }
        reps = copy(reps, past.reps)
        weights = copy(weights, past.weights, empty: emptyWeight)
        time = copy(time, past.time)
        intensity = copy(intensity, past.intensity)
        distance = copy(distance, past.distance)
        self.unilateral = unilateral
        markChanged()
        workout?.noteChange()
    }

    // A value was entered in a set, the unchanged bodyweight of a bodyweight exercise doesn't count
    func hasEnteredValues(bodyWeight: Double) -> Bool {
        (0..<entryCount).contains { !isEntryEmpty(at: $0, bodyWeight: bodyWeight) }
    }

    // Doubles every entry (right and left) when switching to unilateral, keeps only the right side when switching back
    private func convertEntries(toUnilateral unilateral: Bool) {
        func convert<T: Numeric>(_ values: [T?]?) -> [T?]? {
            guard let values else { return nil }
            if unilateral {
                return values.flatMap { [$0, nil] }
            }
            return values.enumerated().filter { $0.offset % 2 == 0 }.map(\.element)
        }
        reps = convert(reps)
        weights = convert(weights)
        time = convert(time)
        intensity = convert(intensity)
        distance = convert(distance)
        markChanged()
    }

    // An entry is empty if no value was entered, an entered 0 counts. The weight of a bodyweight exercise starts with
    // the bodyweight (in kilograms), so it counts as not entered as long as it wasn't changed.
    func isEntryEmpty(at index: Int, bodyWeight: Double) -> Bool {
        trackedMetrics.allSatisfy { metric in
            guard let value = value(of: metric, at: index) else { return true }
            return metric == .weights && exercise?.usesBodyweight == true && value == bodyWeight
        }
    }

    // The metrics with a set array, in the order they are shown
    var trackedMetrics: [SetMetric] {
        SetMetric.allCases.filter(tracks)
    }

    func tracks(_ metric: SetMetric) -> Bool {
        switch metric {
        case .reps: reps != nil
        case .weights: weights != nil
        case .time: time != nil
        case .intensity: intensity != nil
        case .distance: distance != nil
        }
    }

    // Reps and time are stored as Int, they are converted from and to Double so that all metrics can be edited the same way.
    // Nil if the value wasn't entered, the metric is not tracked or its array is shorter, as in synced or imported workouts.
    func value(of metric: SetMetric, at index: Int) -> Double? {
        switch metric {
        case .reps: (reps?[safe: index] ?? nil).map(Double.init)
        case .weights: weights?[safe: index] ?? nil
        case .time: (time?[safe: index] ?? nil).map(Double.init)
        case .intensity: intensity?[safe: index] ?? nil
        case .distance: distance?[safe: index] ?? nil
        }
    }

    // Nil removes the value. Does nothing if the metric is not tracked. A shorter array of a synced or imported workout is
    // filled up with empty entries.
    func setValue(_ value: Double?, of metric: SetMetric, at index: Int) {
        switch metric {
        case .reps: reps?.set(value.map { Int($0.rounded()) }, at: index, filling: nil)
        case .weights: weights?.set(value.map(UnitSystem.storedKilograms), at: index, filling: nil)
        case .time: time?.set(value.map { Int($0.rounded()) }, at: index, filling: nil)
        case .intensity: intensity?.set(value, at: index, filling: nil)
        case .distance: distance?.set(value, at: index, filling: nil)
        }
        markChanged()
        workout?.noteChange()
    }

    // e.g. "R 10x, 50.0 kg" for the entry at the index, in the units the user picked. A value that wasn't entered is left
    // out, "0x, 50.0 kg" is a failed attempt. "–" if nothing was entered.
    func entryDescription(at index: Int, weightUnit: UnitSystem, distanceUnit: UnitSystem) -> String {
        var parts: [String] = []
        if let reps = reps?[safe: index] ?? nil { parts.append("\(reps)x") }
        if let weight = weights?[safe: index] ?? nil { parts.append(weightUnit.formatWeight(kilograms: weight)) }
        if let time = time?[safe: index] ?? nil { parts.append(StatsSummary.formatSetTime(seconds: time)) }
        if let intensity = intensity?[safe: index] ?? nil { parts.append(StatsSummary.formatIntensity(intensity)) }
        if let distance = distance?[safe: index] ?? nil { parts.append(distanceUnit.formatDistance(meters: distance)) }

        let description = parts.isEmpty ? "–" : parts.joined(separator: ", ")
        if unilateral {
            return ((index % 2 == 0 ? "R " : "L ") + description).leftToRight
        }
        return description.leftToRight
    }
}

// The set arrays of a workout exercise can differ in length when they come from the server or an import
extension Array {
    subscript(safe index: Int) -> Element? {
        indices.contains(index) ? self[index] : nil
    }

    /// Does nothing if the index is out of range
    mutating func remove(safe index: Int) {
        if indices.contains(index) {
            remove(at: index)
        }
    }

    /// Appends `filling` up to the index first if the array is shorter
    mutating func set(_ element: Element, at index: Int, filling: Element) {
        guard index >= 0 else { return }
        while count <= index {
            append(filling)
        }
        self[index] = element
    }
}
