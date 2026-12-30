//
//  PersonalRecordsTests.swift
//  Gym 2.0Tests
//
//  Created by Colin Rüegg on 13.12.2026.
//
//  Mirrors web/src/lib/domain/personal-record.test.ts
//

import Foundation
import Testing
@testable import Gym_2_0

@MainActor
struct PersonalRecordsTests {

    let store: TestStore
    let bench = TrackedMetrics(reps: true, weights: true)
    let plank = TrackedMetrics(weights: true, time: true)
    let run = TrackedMetrics(time: true, distance: true)
    let burpees = TrackedMetrics(reps: true, time: true)
    let bike = TrackedMetrics(time: true, intensity: true)

    init() throws {
        store = try TestStore()
    }

    /// One workout exercise per set, the newest first
    private func history(_ sets: Sets...) -> [WorkoutExercise] {
        let exercise = store.exercise()
        return sets.flatMap { store.workout(exercises: [(exercise, $0)]).workoutExercises }
    }

    /// The position of the workout exercise in the history and the index of the set
    private func position(_ set: RecordSet?, in history: [WorkoutExercise]) -> [Int]? {
        guard let set, let offset = history.firstIndex(of: set.workoutExercise) else { return nil }
        return [offset, set.index]
    }

    @Test func putsTheTimeFirstIfItsTheEffortLastIfItsWhatTheSetCost() {
        #expect(PersonalRecords.order(for: plank).map(\.metric) == [.time, .weights])
        #expect(PersonalRecords.order(for: bench).map(\.metric) == [.weights, .reps])
        #expect(PersonalRecords.order(for: run) == [.init(metric: .distance, higherIsBetter: true), .init(metric: .time, higherIsBetter: false)])
        #expect(PersonalRecords.order(for: burpees).map(\.metric) == [.reps, .time])
        #expect(PersonalRecords.order(for: bike).map(\.metric) == [.time, .intensity])
    }

    @Test func findsTheLongestPlankNotTheFirstOneWithTheSameBodyweight() {
        // 18.11., 13.11. and 11.11. of the bug report
        let planks = history(
            Sets(weights: [82.3, 82.3], time: [60, 35]),
            Sets(weights: [82.3], time: [60]),
            Sets(weights: [82.3, 82.3], time: [40, 40])
        )
        let records = PersonalRecords(of: plank, in: planks)
        #expect(position(records.best, in: planks) == [1, 0])
        #expect(records.oneRepMax == nil)
    }

    @Test func doesntCountMoreBodyweightAsALongerPlank() {
        let heavier = history(Sets(weights: [84], time: [59]), Sets(weights: [82.3], time: [60]))
        #expect(position(PersonalRecords(of: plank, in: heavier).best, in: heavier) == [1, 0])
        // the weight breaks a tie
        let tie = history(Sets(weights: [84], time: [60]), Sets(weights: [82.3], time: [60]))
        #expect(position(PersonalRecords(of: plank, in: tie).best, in: tie) == [0, 0])
    }

    @Test func findsTheHeaviestWeightWithTheMostRepsAndTheHighestEstimatedOneRepMax() throws {
        let sets = history(Sets(reps: [10], weights: [95]), Sets(reps: [1, 1], weights: [100, 100]))
        let records = PersonalRecords(of: bench, in: sets)
        // the first single with 100 kg
        #expect(position(records.best, in: sets) == [1, 0])
        // 95 × (1 + 10 / 30)
        #expect(position(records.oneRepMax, in: sets) == [0, 0])
        #expect(abs(try #require(records.oneRepMaxValue) - 126.667) < 0.001)

        let moreReps = history(Sets(reps: [6], weights: [100]), Sets(reps: [5], weights: [100]))
        let moreRepsRecords = PersonalRecords(of: bench, in: moreReps)
        #expect(position(moreRepsRecords.best, in: moreReps) == [0, 0])
        #expect(position(moreRepsRecords.oneRepMax, in: moreReps) == [0, 0])
    }

    @Test func holdsTheRecordWithTheFirstOfEqualSets() {
        let sets = history(Sets(reps: [5], weights: [100]), Sets(reps: [3, 5], weights: [100, 100]))
        let records = PersonalRecords(of: bench, in: sets)
        #expect(position(records.best, in: sets) == [1, 1])
        #expect(position(records.oneRepMax, in: sets) == [1, 1])
    }

    @Test func doesntCountAFailedAttemptButASetWhoseRepsWerentEntered() {
        let failed = history(Sets(reps: [5, 0], weights: [100, 120]))
        #expect(position(PersonalRecords(of: bench, in: failed).best, in: failed) == [0, 0])
        let onlyFailed = PersonalRecords(of: bench, in: history(Sets(reps: [0], weights: [120])))
        #expect(onlyFailed.best == nil && onlyFailed.oneRepMax == nil)

        let notEntered = history(Sets(reps: [5, nil], weights: [100, 120]))
        let records = PersonalRecords(of: bench, in: notEntered)
        #expect(position(records.best, in: notEntered) == [0, 1])
        // no one-rep max without reps
        #expect(position(records.oneRepMax, in: notEntered) == [0, 0])
    }

    @Test func ranksByRepsIfNoWeightWasEntered() {
        let sets = history(Sets(reps: [12, 15], weights: [nil, nil]))
        #expect(position(PersonalRecords(of: bench, in: sets).best, in: sets) == [0, 1])
        #expect(PersonalRecords(of: bench, in: history(Sets(reps: [12], weights: [nil]))).oneRepMax == nil)
    }

    @Test func averagesTheRightAndTheLeftSideOfAUnilateralSet() throws {
        let sets = history(
            Sets(reps: [10, 8, 12, 6], weights: [20, 20, 20, 20], unilateral: true),
            Sets(reps: [9, 9], weights: [20, 20], unilateral: true)
        )
        // 9 reps on average, all three times: the first one holds it
        let best = try #require(PersonalRecords(of: bench, in: sets).best)
        #expect(position(best, in: sets) == [1, 0])
        #expect(best.entries == 2)
        #expect(best.values == SetRecordValues(reps: 9, weights: 20))

        let sides = try #require(PersonalRecords(of: bench, in: history(Sets(reps: [10, 8, 10, 9], weights: [20, 20, 20, 22.5], unilateral: true))).best)
        #expect(sides.index == 2)
        #expect(sides.values == SetRecordValues(reps: 9.5, weights: 21.25))
    }

    @Test func takesTheSideWithAValueOfAUnilateralSetAndAFailedAttemptOnlyOnBothSides() throws {
        let records = PersonalRecords(of: bench, in: history(Sets(reps: [8, nil, 0, 0, 10, 0], weights: [20, nil, 30, 30, 25, 25], unilateral: true)))
        // 8 reps on the right only, both sides failed with 30 kg, 5 reps on average with 25 kg
        let best = try #require(records.best)
        #expect(best.index == 4)
        #expect(best.values == SetRecordValues(reps: 5, weights: 25))
        #expect(records.oneRepMax?.index == 4)

        let oneSide = try #require(PersonalRecords(of: bench, in: history(Sets(reps: [8, nil], weights: [20, nil], unilateral: true))).best)
        #expect(oneSide.index == 0 && oneSide.entries == 2)
        #expect(oneSide.values == SetRecordValues(reps: 8, weights: 20))
    }

    @Test func findsTheLongestDistanceThenTheFastestTime() {
        func best(_ sets: Sets...) -> [Int]? {
            let entries = sets.flatMap { history($0) }
            return position(PersonalRecords(of: run, in: entries).best, in: entries)
        }
        #expect(best(Sets(time: [1440], distance: [5000]), Sets(time: [1500], distance: [5000])) == [0, 0])
        #expect(best(Sets(time: [1440], distance: [5000]), Sets(time: [2100], distance: [5100])) == [1, 0])
        // a time without distance is no record
        #expect(best(Sets(time: [600], distance: [nil])) == nil)
        // a distance without time beats nothing with the same distance
        #expect(best(Sets(time: [nil], distance: [5000]), Sets(time: [1500], distance: [5000])) == [1, 0])
    }

    @Test func findsTheMostRepsThenTheShortestTime() {
        func best(_ sets: Sets...) -> [Int]? {
            let entries = sets.flatMap { history($0) }
            return position(PersonalRecords(of: burpees, in: entries).best, in: entries)
        }
        #expect(best(Sets(reps: [20], time: [55]), Sets(reps: [20], time: [60])) == [0, 0])
        #expect(best(Sets(reps: [20], time: [55]), Sets(reps: [21], time: [70])) == [1, 0])
    }

    @Test func breaksTiesWithTheIntensity() {
        let sets = history(Sets(time: [600], intensity: [8]), Sets(time: [600], intensity: [6]))
        #expect(position(PersonalRecords(of: bike, in: sets).best, in: sets) == [0, 0])
    }

    // MARK: Estimated one-rep max

    @Test func isTheWeightOfASingleAndCapsLongSetsAt12Reps() throws {
        #expect(PersonalRecords.estimatedOneRepMax(SetRecordValues(reps: 1, weights: 100)) == 100)
        #expect(abs(try #require(PersonalRecords.estimatedOneRepMax(SetRecordValues(reps: 5, weights: 100))) - 116.667) < 0.001)
        #expect(abs(try #require(PersonalRecords.estimatedOneRepMax(SetRecordValues(reps: 50, weights: 20))) - 28) < 1e-9)
        #expect(PersonalRecords.estimatedOneRepMax(SetRecordValues(reps: nil, weights: 20)) == nil)
        #expect(PersonalRecords.estimatedOneRepMax(SetRecordValues(reps: 5, weights: 0)) == nil)
    }

    @Test func ranksCappedSetsByTheirReps() {
        let sets = history(Sets(reps: [30], weights: [20]), Sets(reps: [20], weights: [20]))
        #expect(position(PersonalRecords(of: bench, in: sets).oneRepMax, in: sets) == [0, 0])
    }

    // MARK: Records back then

    @Test func givesTheRecordsBackThenAlsoIfTheyWereBeatenSince() {
        let exercise = store.exercise()
        let other = store.exercise("Other")
        // stored in any order
        let latest = store.workout(date: date(2026, 10, 4), exercises: [(exercise, Sets(reps: [8], weights: [100]))])
        let first = store.workout(date: date(2026, 10, 1), exercises: [(exercise, Sets(reps: [5], weights: [80])), (other, Sets(reps: [5], weights: [200]))])
        let worse = store.workout(date: date(2026, 10, 3), exercises: [(exercise, Sets(reps: [5], weights: [70]))])
        let second = store.workout(date: date(2026, 10, 2), exercises: [(exercise, Sets(reps: [1, 12], weights: [90, 85]))])
        store.workout(date: date(2026, 9, 30), inProgress: true, exercises: [(exercise, Sets(reps: [5], weights: [300]))])

        func expectRecords(asOf workout: Workout, in holder: Workout, best: Int, oneRepMax: Int) {
            let records = PersonalRecords(of: exercise, asOf: workout)
            #expect(records.best?.workoutExercise.workout == holder && records.best?.index == best)
            #expect(records.oneRepMax?.workoutExercise.workout == holder && records.oneRepMax?.index == oneRepMax)
        }
        expectRecords(asOf: first, in: first, best: 0, oneRepMax: 0)
        expectRecords(asOf: second, in: second, best: 0, oneRepMax: 1)
        // it beat nothing
        expectRecords(asOf: worse, in: second, best: 0, oneRepMax: 1)
        expectRecords(asOf: latest, in: latest, best: 0, oneRepMax: 0)
    }

    @Test func holdsTheRecordBackThenWithTheFirstOfEqualSetsOfTheWorkout() {
        let exercise = store.exercise()
        let sets = Sets(reps: [5], weights: [80])
        let workout = store.workout(exercises: [(exercise, sets), (exercise, sets)])
        #expect(PersonalRecords(of: exercise, asOf: workout).best?.workoutExercise.index == 0)
    }

    @Test func findsTheRecordOfAnEntryThePersonalRecordIfTheSetHoldsBoth() {
        let sets = history(Sets(reps: [1, 12, 3], weights: [90, 85, 50]))
        let records = PersonalRecords(of: bench, in: sets)
        #expect(records.record(of: sets[0], entry: 0)?.kind == .best)
        #expect(records.record(of: sets[0], entry: 1)?.kind == .oneRepMax)
        #expect(records.record(of: sets[0], entry: 2) == nil)

        let unilateral = history(Sets(reps: [8, 8], weights: [20, 20], unilateral: true))
        let both = PersonalRecords(of: bench, in: unilateral)
        #expect(both.record(of: unilateral[0], entry: 0)?.kind == .best)
        #expect(both.record(of: unilateral[0], entry: 0)?.isFirst == true)
        #expect(both.record(of: unilateral[0], entry: 1)?.isFirst == false)
    }

    // MARK: Beating records

    @Test func isBeatenByABetterSetOrAHigherEstimatedOneRepMax() {
        let before = PersonalRecords(of: bench, in: history(Sets(reps: [5], weights: [100])))
        func beats(_ sets: Sets) -> Bool {
            PersonalRecords(of: bench, in: history(sets)).beat(before, tracks: bench)
        }
        #expect(beats(Sets(reps: [6], weights: [100])))
        // 95 × 8 is 120.3 against 116.7
        #expect(beats(Sets(reps: [8], weights: [95])))
        #expect(!beats(Sets(reps: [5], weights: [100])))
        #expect(!beats(Sets(reps: [5], weights: [90])))
        // nothing beats no record
        #expect(!PersonalRecords(of: bench, in: history(Sets(reps: [5], weights: [100]))).beat(PersonalRecords(of: bench, in: []), tracks: bench))
    }

    // MARK: Formatting

    @Test func showsTheEnteredValuesLikeTheSetTable() {
        func format(_ values: SetRecordValues) -> String {
            PersonalRecords.format(values, weightUnit: .metric, distanceUnit: .metric)
        }
        #expect(format(SetRecordValues(reps: 10, weights: 100)) == "10x 100.0 kg")
        #expect(format(SetRecordValues(weights: 100)) == "100.0 kg")
        // 21.25 rounds to the even digit like everywhere (printf)
        #expect(format(SetRecordValues(reps: 9.5, weights: 21.25)) == "9.5x 21.2 kg")
        #expect(format(SetRecordValues(weights: 82.3, time: 60)) == "82.3 kg, 1:00")
        #expect(format(SetRecordValues(time: 1440, distance: 5000)) == "24:00, 5 km")
        #expect(format(SetRecordValues(reps: 20)) == "20x")
        #expect(format(SetRecordValues(time: 600, intensity: 7.5)) == "10:00, lvl 7.5")
        #expect(format(SetRecordValues()) == "–")
    }
}
