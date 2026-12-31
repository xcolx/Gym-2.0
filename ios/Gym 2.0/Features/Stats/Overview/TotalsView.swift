//
//  TotalsView.swift
//  Gym 2.0
//
//  Created by Colin Rüegg on 17.12.2026.
//

import SwiftUI

/// How one of the totals at the top of the stats overview grew: a running total over the workouts, with what the
/// chosen period added, or only what it added
struct TotalsView: View {

    let metric: TotalsMetric

    @Environment(WorkoutTotals.self) private var workoutTotals
    @Environment(UserSettings.self) private var userSettings
    @State private var range: ExerciseChartRange = .sixMonths
    @State private var mode: TotalsChartMode = .absolute

    var body: some View {
        let sums = workoutTotals.overview?.workoutSums ?? []
        let weightUnit = userSettings.weightUnit
        let distanceUnit = userSettings.distanceUnit
        let total = sums.reduce(0) { $0 + metric.amount(of: $1) }
        let now = Date.now
        let start = range.start(from: now)
        let isIncrease = mode == .increase
        let series = TotalSeries(sums: sums, metric: metric)
        let increase = series.chart(metric: metric, mode: .increase, from: start, to: now, weightUnit: weightUnit, distanceUnit: distanceUnit)
        let points = isIncrease
            ? increase.points.map { (date: $0.date, value: $0.value) }
            : metric.points(of: sums, from: start, weightUnit: weightUnit, distanceUnit: distanceUnit)
        let amount = isIncrease
            ? "+" + metric.format(series.added(since: start), weightUnit: weightUnit, distanceUnit: distanceUnit)
            : metric.format(total, weightUnit: weightUnit, distanceUnit: distanceUnit)
        let growth: String? = if let start, let period = range.periodText {
            isIncrease ? period : metric.formatAdded(metric.added(in: sums, since: start), weightUnit: weightUnit, distanceUnit: distanceUnit) + " " + period
        } else {
            sums.first.map { String(localized: "Since \(formatDate(date: $0.date))") }
        }

        ScrollView {
            VStack(alignment: .leading, spacing: 12) {
                HStack(alignment: .bottom) {
                    VStack(alignment: .leading, spacing: 2) {
                        Text(isIncrease ? "Increase" : "Total")
                            .font(.footnote)
                            .foregroundStyle(.secondary)
                        Text(amount)
                            .font(.title.bold())
                            .fontDesign(.rounded)
                            .monospacedDigit()
                            .lineLimit(1)
                            .minimumScaleFactor(0.5)
                        if let growth {
                            Text(growth)
                                .font(.subheadline.weight(.semibold))
                                .foregroundStyle(userSettings.appColor)
                        }
                    }
                    Spacer()
                    Text(metric.chartUnit(weightUnit: weightUnit, distanceUnit: distanceUnit))
                        .font(.footnote)
                        .foregroundStyle(.secondary)
                }
                .accessibilityElement(children: .combine)

                AppColorSegmentedPicker(options: TotalsChartMode.allCases, selection: $mode) { $0.title }

                ProgressLineChart(points: points, line: isIncrease ? increase.line : nil, valueTitle: metric.title)

                AppColorSegmentedPicker(options: ExerciseChartRange.allCases, selection: $range) { $0.title }
            }
            .padding()
            .cardBackground()
            .padding()
            .redacted(reason: workoutTotals.overview == nil ? .placeholder : [])
        }
        .background(Color(.systemGroupedBackground))
        .navigationTitle(metric.title)
    }
}

/// One of the totals at the top of the stats overview, in the order of the tiles
enum TotalsMetric: String, Hashable, CaseIterable {
    case workouts
    case trained
    case sets
    case reps
    case volume
    case distance

    var title: String {
        switch self {
        case .workouts: String(localized: "Workouts")
        case .trained: String(localized: "Trained")
        case .sets: String(localized: "Sets")
        case .reps: String(localized: "Reps")
        case .volume: String(localized: "Volume")
        case .distance: String(localized: "Distance")
        }
    }

    /// What one workout adds to the total, in the units it is stored in: minutes, kg and m
    func amount(of sums: StatsOverview.WorkoutSums) -> Double {
        switch self {
        case .workouts: 1
        case .trained: Double(sums.minutes)
        case .sets: Double(sums.sets)
        case .reps: sums.reps
        case .volume: sums.volume
        case .distance: sums.distance
        }
    }

    /// The total of all workouts, in the same units
    func total(of summary: StatsSummary) -> Double {
        switch self {
        case .workouts: Double(summary.workouts)
        case .trained: Double(summary.duration)
        case .sets: Double(summary.sets)
        case .reps: summary.reps.total
        case .volume: summary.volume
        case .distance: summary.distance.total
        }
    }

    /// The total as on its tile, e.g. "12", "2.5 h" or "12.5k kg"
    func format(_ amount: Double, weightUnit: UnitSystem, distanceUnit: UnitSystem) -> String {
        switch self {
        case .workouts, .sets, .reps: "\(Int(amount))"
        case .trained: StatsSummary.formatHours(minutes: Int(amount))
        case .volume: weightUnit.formatVolume(kilograms: amount)
        case .distance: distanceUnit.formatDistance(meters: amount)
        }
    }

    /// With a plus, and the unit for a count, e.g. "+12 workouts" or "+2.5 h"
    func formatAdded(_ amount: Double, weightUnit: UnitSystem, distanceUnit: UnitSystem) -> String {
        let count = Int(amount)
        switch self {
        case .workouts: return String(localized: "+\(count) workouts")
        case .sets: return String(localized: "+\(count) sets")
        case .reps: return String(localized: "+\(count) reps")
        case .trained, .volume, .distance: return "+" + format(amount, weightUnit: weightUnit, distanceUnit: distanceUnit)
        }
    }

    /// The unit of the chart: totals get large, so the time is in hours and the distance in km or miles
    func chartUnit(weightUnit: UnitSystem, distanceUnit: UnitSystem) -> String {
        switch self {
        case .workouts: String(localized: "workouts")
        case .trained: "h"
        case .sets: String(localized: "sets")
        case .reps: String(localized: "reps")
        case .volume: weightUnit.weightSymbol
        case .distance: distanceUnit == .metric ? "km" : "mi"
        }
    }

    func chartValue(_ amount: Double, weightUnit: UnitSystem, distanceUnit: UnitSystem) -> Double {
        switch self {
        case .trained: amount / 60
        case .volume: weightUnit.weight(fromKilograms: amount)
        case .distance: amount / (distanceUnit == .metric ? 1000 : 1609.344)
        case .workouts, .sets, .reps: amount
        }
    }

    /// The total after each workout that added to it, oldest first, in the unit of the chart. Only from `start` on, but
    /// the workouts before count too, so the line keeps growing from where it was.
    func points(of sums: [StatsOverview.WorkoutSums], from start: Date?, weightUnit: UnitSystem, distanceUnit: UnitSystem) -> [(date: Date, value: Double)] {
        var total = 0.0
        return sums
            .sorted { $0.date < $1.date }
            .compactMap { sums -> (date: Date, value: Double)? in
                let amount = amount(of: sums)
                // a workout without it, e.g. without distance, would only repeat the last point
                guard amount > 0 else { return nil }
                total += amount
                return (sums.date, chartValue(total, weightUnit: weightUnit, distanceUnit: distanceUnit))
            }
            .filter { point in start.map { point.date >= $0 } ?? true }
    }

    /// What the workouts since `start` added, in the units it is stored in
    func added(in sums: [StatsOverview.WorkoutSums], since start: Date) -> Double {
        sums.filter { $0.date >= start }.reduce(0) { $0 + amount(of: $1) }
    }
}

/// Whether the chart of a total shows the total itself, or what was added to it since the start of the period
enum TotalsChartMode: String, Hashable, CaseIterable {
    case absolute
    case increase

    var title: String {
        switch self {
        case .absolute: String(localized: "Absolute")
        case .increase: String(localized: "Increase")
        }
    }
}

extension ExerciseChartRange {

    /// e.g. "in the last 6 months", nil for all
    var periodText: String? {
        switch self {
        case .threeMonths: String(localized: "in the last 3 months")
        case .sixMonths: String(localized: "in the last 6 months")
        case .year: String(localized: "in the last year")
        case .all: nil
        }
    }
}
