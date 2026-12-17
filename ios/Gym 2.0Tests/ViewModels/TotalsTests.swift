//
//  TotalsTests.swift
//  Gym 2.0Tests
//
//  Created by Colin Rüegg on 17.12.2026.
//
//  How the totals at the top of the stats overview grew
//

import Foundation
import Testing
@testable import Gym_2_0

@MainActor
struct TotalsTests {

    /// Newest first, like the finished workouts
    private func sums(in store: TestStore) -> [StatsOverview.WorkoutSums] {
        let bench = store.exercise("Bench Press")
        let run = store.exercise("Run", tracksReps: false, tracksWeights: false, tracksTime: true, tracksDistance: true)
        let workouts = [
            store.workout(date: date(2026, 11, 3), duration: 30, exercises: [(run, Sets(time: [1200], distance: [5000]))]),
            store.workout(date: date(2026, 11, 1), duration: 60, exercises: [(bench, Sets(reps: [10, 8], weights: [50, 60]))]),
            store.workout(date: date(2026, 9, 1), duration: 90, exercises: [(bench, Sets(reps: [5], weights: [100]))]),
        ]
        return StatsOverview.make(workouts: workouts, equipment: [], muscleGroups: [], user: nil).workoutSums
    }

    @Test func sumsEachWorkoutOldestFirst() throws {
        let store = try TestStore()
        let sums = sums(in: store)

        #expect(sums.map(\.date) == [date(2026, 9, 1), date(2026, 11, 1), date(2026, 11, 3)])
        #expect(sums[1] == StatsOverview.WorkoutSums(date: date(2026, 11, 1), minutes: 60, sets: 2, reps: 18, volume: 980, distance: 0))
        #expect(TotalsMetric.workouts.amount(of: sums[1]) == 1)
        #expect(TotalsMetric.distance.amount(of: sums[2]) == 5000)
    }

    @Test func sumsTheWorkoutsUpToEachPointAlsoThoseBeforeThePeriod() throws {
        let store = try TestStore()
        let sums = sums(in: store)
        let start = date(2026, 10, 1)

        func values(_ metric: TotalsMetric, from start: Date?, _ unit: UnitSystem = .metric) -> [Double] {
            metric.points(of: sums, from: start, weightUnit: unit, distanceUnit: unit).map(\.value)
        }
        #expect(values(.reps, from: nil) == [5, 23])
        #expect(values(.workouts, from: start) == [2, 3])
        #expect(values(.trained, from: nil) == [1.5, 2.5, 3])
        // a workout without distance adds no point
        #expect(values(.distance, from: nil) == [5])
        #expect(abs(values(.distance, from: nil, .imperial)[0] - 3.107) < 0.001)
    }

    @Test func addsUpThePeriodAndFormatsItLikeTheTiles() throws {
        let store = try TestStore()
        let sums = sums(in: store)
        let start = date(2026, 10, 1)

        #expect(TotalsMetric.workouts.added(in: sums, since: start) == 2)
        #expect(TotalsMetric.workouts.formatAdded(2, weightUnit: .metric, distanceUnit: .metric) == "+2 workouts")
        #expect(TotalsMetric.sets.formatAdded(1, weightUnit: .metric, distanceUnit: .metric) == "+1 set")
        #expect(TotalsMetric.trained.formatAdded(TotalsMetric.trained.added(in: sums, since: start), weightUnit: .metric, distanceUnit: .metric) == "+1.5 h")
        #expect(TotalsMetric.volume.format(1480, weightUnit: .metric, distanceUnit: .metric) == "1.5k kg")
        #expect(TotalsMetric.distance.format(5000, weightUnit: .metric, distanceUnit: .metric) == "5 km")
        #expect(TotalsMetric.distance.chartUnit(weightUnit: .imperial, distanceUnit: .imperial) == "mi")
    }
}
