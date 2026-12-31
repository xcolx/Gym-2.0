//
//  StatsComparisonTests.swift
//  Gym 2.0Tests
//
//  Created by Colin Rüegg on 24.12.2026.
//
//  The totals of two users in one chart, like web/src/lib/domain/stats-comparison.test.ts
//

import Foundation
import Testing
@testable import Gym_2_0

@MainActor
struct StatsComparisonTests {

    let start = date(2026, 10, 1)
    let now = date(2026, 12, 24).addingTimeInterval(12 * 3600)

    let stats = UserStatsDTO(
        workouts: [StatsPointDTO(date: "2026-08-01", value: 2), StatsPointDTO(date: "2026-11-05", value: 3), StatsPointDTO(date: "2026-12-24", value: 5)],
        trained: [StatsPointDTO(date: "2026-08-01", value: 90)],
        sets: [],
        reps: [],
        volume: [StatsPointDTO(date: "2026-11-05", value: 1000)],
        distance: []
    )

    private func chart(_ metric: TotalsMetric, mode: TotalsChartMode = .absolute, from start: Date?, to now: Date? = nil, weightUnit: UnitSystem = .metric) -> (points: [ChartPoint], line: [ChartPoint]) {
        TotalSeries(stats: stats, metric: metric).chart(metric: metric, mode: mode, from: start, to: now ?? self.now, weightUnit: weightUnit, distanceUnit: .metric)
    }

    @Test func sumsUpTheOwnWorkoutsWithoutThoseThatAddNothing() {
        let sums = [
            StatsOverview.WorkoutSums(date: date(2026, 11, 3), reps: 0),
            StatsOverview.WorkoutSums(date: date(2026, 11, 1), reps: 18),
            StatsOverview.WorkoutSums(date: date(2026, 9, 1), reps: 5),
        ]
        let reps = TotalSeries(sums: sums, metric: .reps)
        #expect(reps.points == [.init(date: date(2026, 9, 1), total: 5), .init(date: date(2026, 11, 1), total: 23)])
        #expect(TotalSeries(sums: sums, metric: .workouts).total == 3)
    }

    @Test(arguments: ["Europe/Zurich", "UTC", "America/Los_Angeles", "Pacific/Auckland"])
    func takesTheDaysOfTheServerAsLocalDays(timeZone: String) throws {
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = try #require(TimeZone(identifier: timeZone))
        let day = try #require(calendar.date(from: DateComponents(year: 2026, month: 8, day: 1)))
        #expect(TotalSeries(stats: stats, metric: .trained, calendar: calendar).points == [.init(date: day, total: 90)])
        #expect(TotalSeries(stats: stats, metric: .sets).total == 0)
    }

    @Test func knowsWhatAPeriodAdded() {
        let series = TotalSeries(stats: stats, metric: .workouts)
        #expect(series.added(since: start) == 3)
        #expect(series.added(since: date(2026, 1, 1)) == 5)
        #expect(series.added(since: nil) == 5)
        #expect(TotalSeries(stats: stats, metric: .sets).added(since: start) == 0)
    }

    @Test func drawsTheLineOverTheWholePeriod() {
        let workouts = chart(.workouts, from: start)
        #expect(workouts.points.map(\.value) == [3, 5])
        #expect(workouts.line.map(\.value) == [2, 3, 5, 5])
        #expect(workouts.line.first?.date == start)
        #expect(workouts.line.last?.date == now)
        // everything, and a user who started in the period
        #expect(chart(.workouts, from: nil).line.map(\.value) == [2, 3, 5, 5])
        #expect(chart(.volume, from: start).line.map(\.value) == [1000, 1000])
    }

    @Test func isAFlatLineWithoutAWorkoutInThePeriod() {
        let trained = chart(.trained, from: start)
        #expect(trained.points.isEmpty)
        #expect(trained.line == [ChartPoint(date: start, value: 1.5), ChartPoint(date: now, value: 1.5)])
        #expect(abs(chart(.volume, from: start, weightUnit: .imperial).points[0].value - 2204.62) < 0.1)
    }

    @Test func startsTheIncreaseAtZeroAtTheStartOfThePeriod() {
        let workouts = chart(.workouts, mode: .increase, from: start)
        #expect(workouts.points.map(\.value) == [1, 3])
        #expect(workouts.line.map(\.value) == [0, 1, 3, 3])
        #expect(workouts.line.first?.date == start)
        #expect(workouts.line.last?.date == now)
        // a user who started in the period, and one without a workout in it
        #expect(chart(.volume, mode: .increase, from: start).line.map(\.value) == [0, 1000, 1000])
        #expect(chart(.trained, mode: .increase, from: start).line == [ChartPoint(date: start, value: 0), ChartPoint(date: now, value: 0)])
    }

    @Test func increasesByTheWholeTotalOverEverything() {
        #expect(chart(.workouts, mode: .increase, from: nil).line == chart(.workouts, from: nil).line)
    }

    @Test func hasNothingForATotalOfZeroAndEndsAtADayThatHasntStartedHere() {
        #expect(chart(.sets, from: start).line.isEmpty)
        #expect(chart(.workouts, from: start, to: date(2026, 12, 23)).line.map(\.value) == [2, 3, 5])
    }

    @Test func usesAnotherColorOnlyIfTheLinesCouldntBeToldApart() {
        #expect(ComparisonColor.hex(own: "#FF0000", other: "#34C759") == "#34C759")
        #expect(ComparisonColor.hex(own: "#FF0000", other: "#FF2D55") == "#8E8E93")
        #expect(ComparisonColor.hex(own: "#FF0000", other: nil) == "#8E8E93")
        #expect(ComparisonColor.hex(own: "#8E8E93", other: "#909090") == "#007AFF")
        #expect(ComparisonColor.hex(own: "#FF0000", other: "red") == "#8E8E93")
    }
}
