//
//  StatsComparison.swift
//  Gym 2.0
//
//  Created by Colin Rüegg on 24.12.2026.
//

import SwiftUI

/// How a total of a user grew, to compare the current user with another one in one chart
struct TotalSeries: Equatable {

    /// The total after a workout or day that added to it, in the units it is stored in (minutes, kg and m)
    struct Point: Equatable {
        let date: Date
        let total: Double
    }

    /// Oldest first
    let points: [Point]

    /// The series of the current user from the sums of their workouts
    init(sums: [StatsOverview.WorkoutSums], metric: TotalsMetric) {
        var total = 0.0
        points = sums
            .sorted { $0.date < $1.date }
            .compactMap { sums in
                let amount = metric.amount(of: sums)
                guard amount > 0 else { return nil }
                total += amount
                return Point(date: sums.date, total: total)
            }
    }

    /// The series of another user from the points of the server. A day is its start in the time zone of this device.
    init(stats: UserStatsDTO, metric: TotalsMetric, calendar: Calendar = .current) {
        points = stats.points(of: metric).compactMap { point in
            let parts = point.date.split(separator: "-").compactMap { Int($0) }
            guard parts.count == 3, let date = Calendar.gregorian(like: calendar).date(from: DateComponents(year: parts[0], month: parts[1], day: parts[2])) else { return nil }
            return Point(date: date, total: point.value)
        }
    }

    var total: Double {
        points.last?.total ?? 0
    }

    private func total(before start: Date) -> Double {
        points.last { $0.date < start }?.total ?? 0
    }

    /// Everything without a start
    func added(since start: Date?) -> Double {
        total - (start.map { total(before: $0) } ?? 0)
    }

    /// The points of the period in the unit of the chart, and the line through them. The line also spans the time
    /// before the first and after the last point of the period, so the two users can be compared at any time, also
    /// without a workout. The increase counts from the start of the period, so every line starts at 0 there.
    func chart(metric: TotalsMetric, mode: TotalsChartMode = .absolute, from start: Date?, to now: Date, weightUnit: UnitSystem, distanceUnit: UnitSystem) -> (points: [ChartPoint], line: [ChartPoint]) {
        guard let last = points.last else { return ([], []) }
        let before = start.map { total(before: $0) } ?? 0
        let base = mode == .increase ? before : 0
        func chartPoint(_ date: Date, _ total: Double) -> ChartPoint {
            ChartPoint(date: date, value: metric.chartValue(total - base, weightUnit: weightUnit, distanceUnit: distanceUnit))
        }
        let shown = points
            .filter { point in start.map { point.date >= $0 } ?? true }
            .map { chartPoint($0.date, $0.total) }
        var line = shown
        if let start, before > 0 || mode == .increase {
            line.insert(chartPoint(start, before), at: 0)
        }
        // The day of the other user can already be the next one
        if last.date < now { line.append(chartPoint(now, last.total)) }
        return (shown, line)
    }
}

struct ChartPoint: Equatable {
    let date: Date
    let value: Double
}

private extension Calendar {
    /// The dates of the server are Gregorian, also on a device with another calendar
    static func gregorian(like calendar: Calendar) -> Calendar {
        var gregorian = Calendar(identifier: .gregorian)
        gregorian.timeZone = calendar.timeZone
        return gregorian
    }
}

extension UserStatsDTO {
    func points(of metric: TotalsMetric) -> [StatsPointDTO] {
        switch metric {
        case .workouts: workouts
        case .trained: trained
        case .sets: sets
        case .reps: reps
        case .volume: volume
        case .distance: distance
        }
    }
}

enum ComparisonColor {

    /// Tried in this order for a user whose color looks like the one of the current user, e.g. the default one of both
    private static let fallbacks = ["#8E8E93", "#007AFF"]
    /// Of the largest distance between two colors, 441
    private static let minDistance = 110.0

    /// The color of the other user's line: their app color, or one that can be told apart from the own one
    static func hex(own: String, other: String?) -> String {
        let candidates = [other ?? UserSettings.defaultColorHex] + fallbacks
        return candidates.first { candidate in
            distance(own, candidate).map { $0 >= minDistance } ?? false
        } ?? fallbacks[0]
    }

    /// Nil if one of them is no hex code
    private static func distance(_ a: String, _ b: String) -> Double? {
        guard let a = channels(a), let b = channels(b) else { return nil }
        return zip(a, b).reduce(0) { $0 + pow($1.0 - $1.1, 2) }.squareRoot()
    }

    private static func channels(_ hex: String) -> [Double]? {
        let digits = hex.hasPrefix("#") ? String(hex.dropFirst()) : hex
        guard digits.count == 6, let value = Int(digits, radix: 16) else { return nil }
        return [16, 8, 0].map { Double((value >> $0) & 0xFF) }
    }
}
