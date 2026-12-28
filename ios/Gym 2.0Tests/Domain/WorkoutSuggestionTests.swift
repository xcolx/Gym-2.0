//
//  WorkoutSuggestionTests.swift
//  Gym 2.0Tests
//
//  Created by Colin Rüegg on 24.12.2026.
//
//  The same cases as in web/src/lib/domain/suggest.test.ts
//

import Foundation
import Testing
@testable import Gym_2_0

@MainActor
struct WorkoutSuggestionTests {

    let store: TestStore
    let now = date(2026, 10, 15, 12)
    let settings = WorkoutSuggestion.Settings(equipmentIds: [1], minutes: 60)

    init() throws {
        store = try TestStore()
        store.insertReferenceData()
    }

    private struct SeededGenerator: RandomNumberGenerator {
        var state: UInt64
        mutating func next() -> UInt64 {
            // SplitMix64
            state &+= 0x9E37_79B9_7F4A_7C15
            var z = state
            z = (z ^ (z >> 30)) &* 0xBF58_476D_1CE4_E5B9
            z = (z ^ (z >> 27)) &* 0x94D0_49BB_1331_11EB
            return z ^ (z >> 31)
        }
    }

    private func sets(_ count: Int) -> Sets {
        Sets(reps: Array(repeating: 8, count: count), weights: Array(repeating: 50, count: count))
    }

    /// Workouts with 3 sets of every exercise, 4 minutes per set
    private func workouts(of exercises: [Exercise], daysAgo: [Double]) -> [Workout] {
        daysAgo.map { day in
            store.workout(date: now.addingTimeInterval(-day * 86400), duration: exercises.count * 12, exercises: exercises.map { ($0, sets(3)) })
        }
    }

    private func history(_ workouts: [Workout]) -> WorkoutSuggestion.History {
        WorkoutSuggestion.History(workouts: workouts, trainingCycleDays: 3, now: now)
    }

    private func exercises(_ name: String, count: Int) -> [Exercise] {
        (0..<count).map { store.exercise("\(name) \($0)", primaryMuscleIds: [$0 + 1]) }
    }

    private func suggest(_ settings: WorkoutSuggestion.Settings, _ exercises: [Exercise], _ history: WorkoutSuggestion.History, current: [Exercise] = [], locked: [Exercise] = [], seed: UInt64 = 1) -> [Exercise] {
        var generator = SeededGenerator(state: seed)
        return WorkoutSuggestion.exercises(for: settings, exercises: exercises, equipment: store.equipment, history: history, current: current, locked: Set(locked.map(\.clientUUID)), using: &generator)
    }

    // MARK: The time

    @Test func fitsTheNumberOfExercisesToTheTime() {
        #expect([15, 30, 45, 60, 90].map { WorkoutSuggestion.exerciseCount(minutes: $0, pace: .init()) } == [1, 3, 4, 5, 8])
        #expect([1, 3, 4, 5, 7, 8, 10].map(WorkoutSuggestion.newExerciseCount) == [0, 0, 1, 1, 1, 2, 2])
    }

    @Test func usesTheDefaultPaceUntilThereAreThreeWorkouts() {
        #expect(WorkoutSuggestion.Pace(workouts: workouts(of: exercises("A", count: 1), daysAgo: [1, 2])) == .init())
    }

    @Test func averagesTheTimePerExerciseAndPerSetWithoutImplausibleDurations() {
        let (bench, row) = (store.exercise("Bench"), store.exercise("Row"))
        // 0 min, and forgotten to end
        let workouts = [24, 0, 30, 900, 36].map { store.workout(duration: $0, exercises: [(bench, sets(4)), (row, sets(2))]) }
        let pace = WorkoutSuggestion.Pace(workouts: workouts)
        #expect(pace.isMeasured)
        #expect(pace.minutesPerExercise == 15)
        #expect(pace.minutesPerSet == 5)
    }

    @Test func estimatesTheDuration() {
        let bench = store.exercise("Bench")
        let run = store.exercise("Run", tracksReps: false, tracksWeights: false, tracksTime: true)
        let history = history([1, 3, 5].map { day in
            store.workout(date: now.addingTimeInterval(-day * 86400), duration: 60, exercises: [(bench, sets(5)), (run, Sets(time: [1800]))])
        })
        #expect(history.pace.minutesPerExercise == 30)
        #expect(history.pace.minutesPerSet == 10)
        #expect(history.estimatedMinutes(of: [bench]) == 50)
        #expect(history.estimatedMinutes(of: [run]) == 30)
        #expect(history.estimatedMinutes(of: [store.exercise("New")]) == 30)
    }

    // MARK: The exercises

    @Test func suggestsFourKnownExercisesAndANewOne() {
        let (known, new) = (exercises("Known", count: 6), exercises("New", count: 6))
        let history = history(workouts(of: known, daysAgo: [4, 8, 12]))
        var lists: Set<[UUID]> = []
        for seed in 1...20 {
            let suggested = suggest(settings, new + known, history, seed: UInt64(seed))
            #expect(suggested.count { known.contains($0) } == 4)
            #expect(suggested.count { new.contains($0) } == 1)
            // every muscle once
            #expect(Set(suggested.flatMap(\.primaryMuscleIds)).count == 5)
            lists.insert(suggested.map(\.clientUUID))
        }
        #expect(lists.count > 1)
    }

    @Test func fillsUpWithNewExercisesIfNoneIsKnown() {
        let suggested = suggest(settings, exercises("New", count: 6), .init())
        #expect(suggested.count == 5)
        #expect(Set(suggested).count == 5)
    }

    @Test func neverSuggestsADislikedExerciseOrOneWithoutTheEquipment() {
        let disliked = store.exercise("Disliked", primaryMuscleIds: [1])
        disliked.like = false
        let pullUp = store.exercise("Pull Up", equipmentId: 3, primaryMuscleIds: [2])
        let pushUp = store.exercise("Push Up", equipmentId: 2, primaryMuscleIds: [3])
        let all = [disliked, pullUp, pushUp]
        #expect(suggest(.init(equipmentIds: [], minutes: 60), all, history(workouts(of: all, daysAgo: [1, 2, 3]))) == [pushUp])
    }

    @Test func countsALikedExerciseAsKnownAfterOneWorkout() {
        let (liked, neutral) = (store.exercise("Liked", primaryMuscleIds: [1]), store.exercise("Neutral", primaryMuscleIds: [1]))
        liked.like = true
        let history = history(workouts(of: [liked, neutral], daysAgo: [20]))
        for seed in 1...20 {
            #expect(suggest(.init(equipmentIds: [1], minutes: 15), [neutral, liked], history, seed: UInt64(seed)) == [liked])
        }
    }

    @Test func prefersTheMusclesThatWerentTrainedLately() {
        let known = exercises("Known", count: 2)
        let history = history(workouts(of: known, daysAgo: [20, 25, 30]) + workouts(of: [known[0]], daysAgo: [1]))
        for seed in 1...20 {
            #expect(suggest(.init(equipmentIds: [1], minutes: 15), known, history, seed: UInt64(seed)) == [known[1]])
        }
    }

    @Test func onlyTrainsTheMusclesOfTheFocus() {
        let (known, new) = (exercises("Known", count: 6), exercises("New", count: 6))
        let both = store.exercise("Both", primaryMuscleIds: [1, 2])
        let mostlyOther = store.exercise("Mostly other", primaryMuscleIds: [1, 3, 4])
        let settings = WorkoutSuggestion.Settings(equipmentIds: [1], minutes: 60, muscleIds: [1])
        let suggested = suggest(settings, known + new + [both, mostlyOther], history(workouts(of: known, daysAgo: [4, 8, 12])))
        #expect(Set(suggested) == [known[0], new[0], both])
    }

    @Test func keepsTheLockedExercisesInTheirPlace() {
        let (known, new) = (exercises("Known", count: 6), exercises("New", count: 6))
        let history = history(workouts(of: known, daysAgo: [4, 8, 12]))
        let current = [known[0], known[1], new[2], known[3], known[4]]
        for seed in 1...20 {
            let suggested = suggest(settings, new + known, history, current: current, locked: [known[1], new[2]], seed: UInt64(seed))
            #expect(suggested.count == 5)
            #expect(Set(suggested).count == 5)
            #expect(Array(suggested[1...2]) == [known[1], new[2]])
            // the locked one is the new one already
            #expect(suggested.filter { new.contains($0) } == [new[2]])
        }
    }

    @Test func startsWithTheExercisesForTheMostMuscles() {
        let curl = store.exercise("Curl", primaryMuscleIds: [2])
        let bench = store.exercise("Bench", primaryMuscleIds: [1], secondaryMuscleIds: [2, 3])
        #expect(suggest(settings, [curl, bench], .init()) == [bench, curl])
    }

    @Test func startsWithThreeEmptySetsAndARunWithOne() {
        let bench = store.exercise("Bench")
        let plank = store.exercise("Plank", tracksReps: false, tracksWeights: false, tracksTime: true)
        let run = store.exercise("Run", tracksReps: false, tracksWeights: false, tracksTime: true, tracksDistance: true)
        let workout = Workout.create(name: "Suggested", exercises: [bench, plank, run], bodyWeight: 80, setCount: WorkoutSuggestion.setCount)
        let sets = workout.sortedWorkoutExercises
        #expect(sets[0].reps == [nil, nil, nil])
        #expect(sets[0].weights == [nil, nil, nil])
        #expect(sets[1].time == [nil, nil, nil])
        #expect(sets[2].distance == [nil])
    }

    @Test func findsTheMusclesOfTheFocusByTheirEnglishNames() throws {
        let muscles = try store.context.fetchAll(Muscle.self)
        for muscle in muscles {
            muscle.englishName = muscle.name
            muscle.name = "Muskel"
        }
        #expect(WorkoutSuggestion.Focus.allCases.map { $0.muscleIds(in: muscles) } == [[], [1, 2, 3], [], [4]])
    }

    @Test func readsTheHistoryFromTheStore() {
        let known = exercises("Known", count: 2)
        _ = workouts(of: known, daysAgo: [4, 8, 12, 400])
        store.workout(date: now, inProgress: true, exercises: [(known[0], sets(3))])
        let history = WorkoutSuggestion.History(context: store.context, trainingCycleDays: 3, now: now)
        #expect(history.isKnown(known[0]))
        #expect(history.workoutsSince(known[0]) == 0)
        #expect(history.frequency(of: known[0]) < 3)
    }
}
