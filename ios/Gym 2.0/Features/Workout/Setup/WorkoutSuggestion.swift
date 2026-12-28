//
//  WorkoutSuggestion.swift
//  Gym 2.0
//
//  Created by Colin Rüegg on 04.11.2026.
//
//  Mirrored by web/src/lib/domain/suggest.ts
//

import Foundation
import SwiftData

/// Picks the exercises of a suggested workout: mostly ones the user does often and doesn't dislike, for the muscles that
/// need it the most, and a few new or rarely done ones. As many as fit into the time at the pace of the user.
enum WorkoutSuggestion {

    struct Settings: Hashable {
        /// Server ids of the selected equipment, bodyweight exercises are always possible
        var equipmentIds: Set<Int>
        var minutes: Double
        /// Server ids of the muscles to train, empty for the full body
        var muscleIds: Set<Int> = []
    }

    /// The presets for the muscles to train
    enum Focus: CaseIterable {
        case fullBody, push, pull, legs

        var name: String {
            switch self {
            case .fullBody: String(localized: "Full body")
            case .push: String(localized: "Push")
            case .pull: String(localized: "Pull")
            case .legs: String(localized: "Legs")
            }
        }

        /// The English names of the muscles, empty for all
        private var muscleNames: Set<String> {
            switch self {
            case .fullBody: []
            case .push: ["Chest", "Front Deltoid", "Lateral Deltoid", "Triceps"]
            case .pull: ["Lats", "Trapezius", "Rear Deltoid", "Lower Back", "Biceps", "Forearms"]
            case .legs: ["Quads", "Hamstrings", "Glutes", "Calves", "Abductors", "Adductors"]
            }
        }

        func muscleIds(in muscles: [Muscle]) -> Set<Int> {
            Set(muscles.filter { muscleNames.contains($0.codeName) }.map(\.serverId))
        }
    }

    /// An exercise done in this many workouts of the history is a known one, a liked one already after the first
    static let knownAfterWorkouts = 3
    /// The sets after which the need of a muscle for training is halved
    private static let setsHalvingNeed = 3.0
    /// Picked randomly among the exercises with at least this share of the best score
    private static let randomScoreShare = 0.75

    /// Bodyweight exercises are always possible
    static func isAlwaysAvailable(_ pieceOfEquipment: Equipment) -> Bool {
        pieceOfEquipment.codeName == "Body"
    }

    /// About how many exercises fit into the time
    static func exerciseCount(minutes: Double, pace: Pace) -> Int {
        max(1, Int((minutes / pace.minutesPerExercise).rounded()))
    }

    /// The empty sets an exercise of a suggested workout starts with: three, or one if only a distance is covered, e.g. a run
    static func setCount(of exercise: Exercise) -> Int {
        exercise.tracksDistance && !exercise.tracksReps && !exercise.tracksWeights ? 1 : 3
    }

    /// How many of the exercises are new or rarely done ones: about one of five, none in a short workout
    static func newExerciseCount(of count: Int) -> Int {
        count < 4 ? 0 : Int((Double(count) / 5).rounded())
    }

    /// Partly random, so that every call can give other exercises.
    /// - Parameters:
    ///   - current: the exercises shown before a shuffle, the ones that aren't locked are less likely to be picked again
    ///   - locked: the clientUUIDs of the exercises in `current` that keep their place
    static func exercises(for settings: Settings, exercises: [Exercise], equipment: [Equipment], history: History, current: [Exercise] = [], locked: Set<UUID> = []) -> [Exercise] {
        var generator = SystemRandomNumberGenerator()
        return self.exercises(for: settings, exercises: exercises, equipment: equipment, history: history, current: current, locked: locked, using: &generator)
    }

    static func exercises(for settings: Settings, exercises: [Exercise], equipment: [Equipment], history: History, current: [Exercise] = [], locked: Set<UUID> = [], using generator: inout some RandomNumberGenerator) -> [Exercise] {
        let availableEquipmentIds = Set(equipment.filter { isAlwaysAvailable($0) || settings.equipmentIds.contains($0.serverId) }.map(\.serverId))
        let possible = exercises.filter {
            availableEquipmentIds.contains($0.equipmentId) && $0.like != false && !locked.contains($0.clientUUID)
                && matches($0, muscleIds: settings.muscleIds)
        }
        var known = possible.filter { history.isKnown($0) }
        var new = possible.filter { !history.isKnown($0) }

        let lockedExercises = current.enumerated().filter { locked.contains($0.element.clientUUID) }
        let replacedIds = Set(current.map(\.clientUUID)).subtracting(locked)
        let highestFrequency = known.map(history.frequency(of:)).max() ?? 0

        var muscleSets = history.muscleSets
        var remainingMinutes = settings.minutes
        var picked: [Exercise] = []

        func plan(_ exercise: Exercise) {
            remainingMinutes -= history.minutes(of: exercise)
            let sets = Double(history.sets(of: exercise))
            for id in exercise.primaryMuscleIds { muscleSets[id, default: 0] += sets }
            for id in exercise.secondaryMuscleIds { muscleSets[id, default: 0] += StatsOverview.secondaryMuscleShare * sets }
        }

        func score(_ exercise: Exercise) -> Double {
            let muscleIds = exercise.primaryMuscleIds.filter { settings.muscleIds.isEmpty || settings.muscleIds.contains($0) }
            // the need of the muscles for training, from 1 (not trained lately) towards 0
            let needs = muscleIds.map { 1 / (1 + muscleSets[$0, default: 0] / setsHalvingNeed) }
            var score = needs.isEmpty ? 0.3 : needs.reduce(0, +) / Double(needs.count)
            if history.isKnown(exercise), highestFrequency > 0 {
                score *= 0.5 + 0.5 * history.frequency(of: exercise) / highestFrequency
            }
            if exercise.like == true { score *= 1.3 }
            switch history.workoutsSince(exercise) {
            case 0: score *= 0.8
            case 1: score *= 0.9
            default: break
            }
            if replacedIds.contains(exercise.clientUUID) { score *= 0.5 }
            return score
        }

        /// Picks from the pool until the time without the reserve is used or the limit is reached
        func pick(from pool: inout [Exercise], reservedMinutes: Double = 0, limit: Int = .max) {
            var count = 0
            while count < limit, !pool.isEmpty {
                let scores = pool.map(score)
                let best = scores.max() ?? 0
                let candidates = scores.indices.filter { scores[$0] >= best * randomScoreShare }
                var random = Double.random(in: 0..<1, using: &generator) * candidates.reduce(0) { $0 + scores[$1] }
                let index = candidates.first { random -= scores[$0]; return random < 0 } ?? candidates[candidates.count - 1]
                let exercise = pool[index]
                // it may take a bit longer, if that is closer to the time than without the exercise
                let fits = remainingMinutes - reservedMinutes >= history.minutes(of: exercise) / 2
                guard fits || (picked.isEmpty && lockedExercises.isEmpty) else { return }
                pool.remove(at: index)
                picked.append(exercise)
                plan(exercise)
                count += 1
            }
        }

        lockedExercises.forEach { plan($0.element) }
        let lockedNewCount = lockedExercises.count { !history.isKnown($0.element) }
        let newCount = max(0, newExerciseCount(of: exerciseCount(minutes: settings.minutes, pace: history.pace)) - lockedNewCount)
        pick(from: &known, reservedMinutes: new.isEmpty ? 0 : Double(newCount) * history.pace.minutesPerNewExercise)
        pick(from: &new, limit: newCount)
        // there may be too few of one kind
        pick(from: &known)
        pick(from: &new)

        // the exercises for the most muscles first, while the user is fresh
        func muscleCount(_ exercise: Exercise) -> Int { exercise.primaryMuscleIds.count + exercise.secondaryMuscleIds.count }
        var result = picked.enumerated()
            .sorted { (muscleCount($0.element), $1.offset) > (muscleCount($1.element), $0.offset) }
            .map(\.element)
        for (index, exercise) in lockedExercises {
            result.insert(exercise, at: min(index, result.count))
        }
        return result
    }

    /// Whether at least half of the main muscles are among the ones to train
    private static func matches(_ exercise: Exercise, muscleIds: Set<Int>) -> Bool {
        guard !muscleIds.isEmpty else { return true }
        let count = exercise.primaryMuscleIds.count { muscleIds.contains($0) }
        return count > 0 && count * 2 >= exercise.primaryMuscleIds.count
    }
}

extension WorkoutSuggestion {

    /// How long the user takes on average, the breaks included
    struct Pace: Equatable {
        var minutesPerExercise = 12.0
        var minutesPerSet = 4.0
        /// Whether it was calculated from the workouts of the user, otherwise it's the default
        var isMeasured = false

        /// The sets of an exercise the user hasn't done yet
        var setsPerExercise: Int {
            max(1, Int((minutesPerExercise / minutesPerSet).rounded()))
        }

        var minutesPerNewExercise: Double {
            Double(setsPerExercise) * minutesPerSet
        }

        init() {}

        /// The average of the newest workouts, the default if there are too few. Without the ones whose duration can't be
        /// right, e.g. because the user forgot to end them or entered them later.
        init(workouts: [Workout]) {
            var minutes = 0
            var exercises = 0
            var sets = 0
            var count = 0
            for workout in workouts where count < Self.maxWorkouts {
                let workoutSets = workout.workoutExercises.reduce(0) { $0 + $1.getNumberOfSets() }
                guard workoutSets > 0, Self.plausibleMinutesPerSet.contains(Double(workout.duration) / Double(workoutSets)) else { continue }
                minutes += workout.duration
                exercises += workout.workoutExercises.count
                sets += workoutSets
                count += 1
            }
            guard count >= Self.minWorkouts else { return }
            minutesPerExercise = Double(minutes) / Double(exercises)
            minutesPerSet = Double(minutes) / Double(sets)
            isMeasured = true
        }

        private static let plausibleMinutesPerSet = 1.0...10.0
        private static let minWorkouts = 3
        private static let maxWorkouts = 30
    }

    /// What the suggestion needs to know about the past workouts, calculated once
    struct History {

        /// How far back the workouts count
        static let days = 365

        private struct Performances {
            /// In how many workouts
            var count = 0
            /// The same, but older ones count less
            var frequency = 0.0
            /// The workouts since the last time, 0 if it was in the last workout
            var workoutsSince: Int
            /// Of the newest times
            var sets: [Int] = []
            /// The tracked time of the newest times, in minutes
            var minutes: [Double] = []
        }

        private(set) var pace = Pace()
        /// The sets of each muscle by its server id, older ones count less
        private(set) var muscleSets: [Int: Double] = [:]
        private var performances: [UUID: Performances] = [:]

        /// The days after which a performance only counts half for how often an exercise is done
        private static let frequencyHalfLife = 90.0
        /// So many of the newest times decide how many sets an exercise takes
        private static let newestTimes = 5

        init() {}

        /// Of the finished workouts in the store
        init(context: ModelContext, trainingCycleDays: Int, now: Date = .now) {
            let start = now.addingTimeInterval(-Double(Self.days) * 86400)
            var descriptor = FetchDescriptor<Workout>(predicate: Workout.recent(since: start))
            descriptor.relationshipKeyPathsForPrefetching = [\.workoutExercises]
            self.init(workouts: (try? context.fetch(descriptor)) ?? [], trainingCycleDays: trainingCycleDays, now: now)
        }

        /// - Parameters:
        ///   - workouts: the workouts of the user, the ones in progress and the ones older than `days` are ignored
        ///   - trainingCycleDays: the days after which a set only counts half for its muscles
        init(workouts: [Workout], trainingCycleDays: Int, now: Date = .now) {
            let start = now.addingTimeInterval(-Double(Self.days) * 86400)
            let workouts = workouts.filter { !$0.inProgress && $0.date >= start }.sorted { $0.date > $1.date }
            pace = Pace(workouts: workouts)

            for (index, workout) in workouts.enumerated() {
                let age = max(0, now.timeIntervalSince(workout.date) / 86400)
                let muscleWeight = pow(0.5, age / Double(max(1, trainingCycleDays)))
                var doneExercises: Set<UUID> = []
                for workoutExercise in workout.workoutExercises {
                    guard let exercise = workoutExercise.exercise else { continue }
                    let sets = workoutExercise.getNumberOfSets()
                    for id in exercise.primaryMuscleIds { muscleSets[id, default: 0] += muscleWeight * Double(sets) }
                    for id in exercise.secondaryMuscleIds {
                        muscleSets[id, default: 0] += StatsOverview.secondaryMuscleShare * muscleWeight * Double(sets)
                    }

                    var performance = performances[exercise.clientUUID] ?? Performances(workoutsSince: index)
                    if doneExercises.insert(exercise.clientUUID).inserted {
                        performance.count += 1
                        performance.frequency += pow(0.5, age / Self.frequencyHalfLife)
                    }
                    if performance.sets.count < Self.newestTimes {
                        performance.sets.append(sets)
                        performance.minutes.append(Double((workoutExercise.time ?? []).reduce(0) { $0 + ($1 ?? 0) }) / 60)
                    }
                    performances[exercise.clientUUID] = performance
                }
            }
        }

        func isKnown(_ exercise: Exercise) -> Bool {
            let count = performances[exercise.clientUUID]?.count ?? 0
            return count >= (exercise.like == true ? 1 : WorkoutSuggestion.knownAfterWorkouts)
        }

        func frequency(of exercise: Exercise) -> Double {
            performances[exercise.clientUUID]?.frequency ?? 0
        }

        func workoutsSince(_ exercise: Exercise) -> Int? {
            performances[exercise.clientUUID]?.workoutsSince
        }

        /// The sets the user usually does of the exercise
        func sets(of exercise: Exercise) -> Int {
            guard let sets = performances[exercise.clientUUID]?.sets, !sets.isEmpty else { return pace.setsPerExercise }
            return max(1, sets.sorted()[sets.count / 2])
        }

        /// How long the user probably takes for the exercise: its usual sets at the average time per set, or its tracked
        /// time if that is longer, e.g. of a run
        func minutes(of exercise: Exercise) -> Double {
            let tracked = performances[exercise.clientUUID]?.minutes.sorted() ?? []
            return max(Double(sets(of: exercise)) * pace.minutesPerSet, tracked.isEmpty ? 0 : tracked[tracked.count / 2])
        }

        /// The estimated duration of a workout with the exercises, in steps of 5 minutes
        func estimatedMinutes(of exercises: [Exercise]) -> Int {
            max(1, Int((exercises.reduce(0) { $0 + minutes(of: $1) } / 5).rounded())) * 5
        }
    }
}
