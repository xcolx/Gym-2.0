//
//  ExerciseStatsTests.swift
//  Gym 2.0Tests
//
//  Created by Colin Rüegg on 03.11.2026.
//
//  The values of the progress chart of an exercise
//

import Foundation
import Testing
@testable import Gym_2_0

@MainActor
struct ExerciseStatsTests {

    @Test func chartsTheMetricsTheExerciseTracks() throws {
        let store = try TestStore()
        let bench = store.exercise("Bench Press")
        let run = store.exercise("Run", tracksReps: false, tracksWeights: false, tracksTime: true, tracksDistance: true)

        #expect(ExerciseChartMetric.metrics(for: bench) == [.heaviest, .volume, .reps])
        #expect(ExerciseChartMetric.metrics(for: run) == [.time, .distance])

        let sets = store.workout(exercises: [(bench, Sets(reps: [10, 5], weights: [50, 60]))]).workoutExercises[0]
        #expect(ExerciseChartMetric.heaviest.value(of: sets, weightUnit: .metric, distanceUnit: .metric) == 60)
        #expect(ExerciseChartMetric.volume.value(of: sets, weightUnit: .metric, distanceUnit: .metric) == 800)
        #expect(ExerciseChartMetric.reps.value(of: sets, weightUnit: .metric, distanceUnit: .metric) == 15)
        #expect(ExerciseChartMetric.time.value(of: sets, weightUnit: .metric, distanceUnit: .metric) == nil)

        // a failed attempt isn't the heaviest weight
        let attempts = store.workout(exercises: [(bench, Sets(reps: [5, 0], weights: [100, 110]))]).workoutExercises[0]
        #expect(ExerciseChartMetric.heaviest.value(of: attempts, weightUnit: .metric, distanceUnit: .metric) == 100)
    }

    @Test func offersOnlyTheMetricsThatAddUpInTheCumulativeMode() throws {
        let store = try TestStore()
        let bench = store.exercise("Bench Press")
        let rowing = store.exercise("Rowing", tracksReps: false, tracksWeights: false, tracksTime: true, tracksIntensity: true, tracksDistance: true)
        let hold = store.exercise("Hold", tracksReps: false, tracksWeights: true)

        #expect(ExerciseChartMetric.metrics(for: bench, mode: .cumulative) == [.volume, .reps])
        #expect(ExerciseChartMetric.metrics(for: rowing, mode: .cumulative) == [.time, .distance])
        #expect(ExerciseChartMetric.metrics(for: rowing, mode: .single) == [.time, .intensity, .distance])
        #expect(ExerciseChartMetric.metrics(for: hold, mode: .cumulative).isEmpty)
    }

    @Test func sumsTheTimesUpToEachPointInTheCumulativeMode() throws {
        let store = try TestStore()
        let bench = store.exercise("Bench Press")
        // newest first, like the history
        let days: [(Date, [Int?])] = [
            (date(2026, 11, 3), [10, 10]),
            (date(2026, 11, 2), [nil]),
            (date(2026, 11, 1), [5]),
            (date(2026, 10, 1), [8]),
        ]
        let history = days.map { day, reps in
            store.workout(date: day, exercises: [(bench, Sets(reps: reps, weights: reps.map { _ in 50 }))]).workoutExercises[0]
        }
        let start = date(2026, 10, 15)

        func values(_ mode: ExerciseChartMode, from start: Date?) -> [Double] {
            ExerciseChartMetric.points(of: history, metric: .reps, mode: mode, from: start, weightUnit: .metric, distanceUnit: .metric)
                .map(\.value)
        }
        #expect(values(.single, from: start) == [5, 20])
        // the reps before the period count too
        #expect(values(.cumulative, from: start) == [13, 33])
        #expect(values(.cumulative, from: nil) == [8, 13, 33])
    }
}
