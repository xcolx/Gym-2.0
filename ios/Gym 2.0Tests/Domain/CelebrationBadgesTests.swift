//
//  CelebrationBadgesTests.swift
//  Gym 2.0Tests
//
//  Created by Colin Rüegg on 04.12.2026.
//
//  Mirrors the celebrationBadges tests of web/src/lib/domain/celebration.test.ts
//

import Foundation
import Testing
@testable import Gym_2_0

@MainActor
struct CelebrationBadgesTests {

    let store: TestStore
    let bench: Exercise
    let squat: Exercise
    let run: Exercise
    let history: [Workout]

    init() throws {
        store = try TestStore()
        bench = store.exercise("Bench Press")
        squat = store.exercise("Squat")
        run = store.exercise("Run", tracksReps: false, tracksWeights: false, tracksDistance: true)
        // three workouts a week apart, none on consecutive days
        let bench = bench, squat = squat, run = run
        history = [
            Self.workout(store, 1, [(bench, Sets(reps: [10], weights: [80])), (run, Sets(distance: [5000]))], duration: 90),
            Self.workout(store, 8, [(bench, Sets(reps: [8], weights: [85])), (squat, Sets(reps: [5], weights: [100]))], duration: 70),
            Self.workout(store, 15, [(squat, Sets(reps: [10], weights: [100]))], duration: 50),
        ]
    }

    /// A workout at noon of the day in October 2026
    static func workout(_ store: TestStore, _ day: Int, _ exercises: [(Exercise, Sets)], duration: Int = 60, hour: Int = 12) -> Workout {
        store.workout(date: date(2026, 10, day, hour), duration: duration, exercises: exercises)
    }

    func badges(_ workout: Workout, _ others: [Workout]) -> [String] {
        CelebrationBadges.badges(of: workout, comparedWith: others, calendar: testCalendar())
    }

    @Test func givesNoneToAnOrdinaryWorkout() {
        let ended = Self.workout(store, 22, [(bench, Sets(reps: [5], weights: [60]))], duration: 30)
        #expect(badges(ended, history) == [])
    }

    @Test func givesEveryBadgeInOrderATrophyPerBeatenExerciseRecord() {
        let ended = Self.workout(store, 17, [
            (bench, Sets(reps: [10, 10], weights: [90, 90])),
            (squat, Sets(reps: [11], weights: [100])),
            (run, Sets(distance: [6000])),
        ], duration: 80, hour: 6)
        let yesterday = Self.workout(store, 16, [(bench, Sets(reps: [1], weights: [20]))], duration: 10)
        // bench, squat and the longer run
        #expect(badges(ended, history + [yesterday, ended]) == ["⏳", "🏆", "🏆", "🏆", "🌅", "🔥", "📏", "🏋️‍♂️", "📈"])
    }

    @Test func givesATrophyForALongerPlankAndAHigherEstimatedOneRepMax() {
        let plank = store.exercise("Plank", tracksReps: false, tracksWeights: true, tracksTime: true)
        let before = [Self.workout(store, 1, [(plank, Sets(weights: [82.3], time: [60])), (bench, Sets(reps: [5], weights: [100]))])]
        #expect(badges(Self.workout(store, 22, [(plank, Sets(weights: [84], time: [59]))]), before) == [])
        #expect(badges(Self.workout(store, 22, [(plank, Sets(weights: [82.3], time: [61]))]), before) == ["🏆"])
        // 95 × 8 has a higher estimated one-rep max than 100 × 5
        #expect(badges(Self.workout(store, 22, [(bench, Sets(reps: [8], weights: [95]))]), before).contains("🏆"))
        #expect(badges(Self.workout(store, 22, [(bench, Sets(reps: [4], weights: [100]))]), before) == [])
    }

    @Test func givesAWhaleWhenTheTotalVolumePassesAnother150Tons() {
        let heavy = Self.workout(store, 2, [(squat, Sets(reps: [100], weights: [1490]))], duration: 30) // 149 t
        #expect(badges(Self.workout(store, 22, [(bench, Sets(reps: [1], weights: [10]))], duration: 5), [heavy]) == [])
        #expect(badges(Self.workout(store, 22, [(bench, Sets(reps: [10], weights: [100]))], duration: 5), [heavy]).contains("🐳"))
    }

    @Test func givesAMoonWhenItEndsAfter2130() {
        #expect(badges(Self.workout(store, 22, [], duration: 31, hour: 21), history) == ["🌙"])
        #expect(badges(Self.workout(store, 22, [], duration: 30, hour: 21), history) == [])
        // past midnight
        #expect(badges(Self.workout(store, 22, [], duration: 180, hour: 22), history).contains("🌙"))
        #expect(badges(Self.workout(store, 22, [], duration: 5, hour: 20), history) == [])
    }

    @Test func givesTheFirstWorkoutARocketButNoRecords() {
        let first = Self.workout(store, 1, [(bench, Sets(reps: [10], weights: [80])), (run, Sets(distance: [5000]))], duration: 90)
        #expect(badges(first, [first]) == ["🚀"])
    }

    @Test func aFailedAttemptGivesNoTrophy() {
        let before = Self.workout(store, 8, [(bench, Sets(reps: [5], weights: [100]))], duration: 60)
        let failed = Self.workout(store, 15, [(bench, Sets(reps: [3, 0], weights: [100, 120]))], duration: 60)
        #expect(!badges(failed, [before]).contains("🏆"))
        let lifted = Self.workout(store, 22, [(bench, Sets(reps: [3, 1], weights: [100, 120]))], duration: 60)
        #expect(badges(lifted, [before, failed]).contains("🏆"))
    }
}
