//
//  StatsComparisonView.swift
//  Gym 2.0
//
//  Created by Colin Rüegg on 24.12.2026.
//

import Charts
import SwiftUI

/// A total of another user to compare with the current user's, opened from their profile with the stats it loaded
struct StatsComparison: Hashable {
    let username: String
    /// The app color of the user as a hex code
    let color: String?
    let stats: UserStatsDTO
    let metric: TotalsMetric
}

/// How a total of the current user and of another user grew, in one chart
struct StatsComparisonView: View {

    let comparison: StatsComparison

    @Environment(WorkoutTotals.self) private var workoutTotals
    @Environment(UserSettings.self) private var userSettings
    @State private var range: ExerciseChartRange = .sixMonths
    @State private var mode: TotalsChartMode = .absolute

    private struct Person: Identifiable {
        let id: Int
        let name: String
        let color: Color
        let isDashed: Bool
        let series: TotalSeries
    }

    private var people: [Person] {
        let metric = comparison.metric
        let otherColor = Color(hex: ComparisonColor.hex(own: userSettings.schemeColor, other: comparison.color)) ?? .gray
        return [
            Person(id: 0, name: String(localized: "You"), color: userSettings.appColor, isDashed: false, series: TotalSeries(sums: workoutTotals.overview?.workoutSums ?? [], metric: metric)),
            Person(id: 1, name: comparison.username, color: otherColor, isDashed: true, series: TotalSeries(stats: comparison.stats, metric: metric))
        ]
    }

    var body: some View {
        let metric = comparison.metric
        let weightUnit = userSettings.weightUnit
        let distanceUnit = userSettings.distanceUnit
        let now = Date.now
        let start = range.start(from: now)
        let people = people

        ScrollView {
            VStack(alignment: .leading, spacing: 12) {
                HStack(alignment: .top, spacing: 12) {
                    ForEach(people) { person in
                        header(person, start: start)
                    }
                }

                Text(metric.chartUnit(weightUnit: weightUnit, distanceUnit: distanceUnit))
                    .font(.footnote)
                    .foregroundStyle(.secondary)
                    .frame(maxWidth: .infinity, alignment: .trailing)

                AppColorSegmentedPicker(options: TotalsChartMode.allCases, selection: $mode) { $0.title }

                ComparisonLineChart(
                    lines: people.map { person in
                        let chart = person.series.chart(metric: metric, mode: mode, from: start, to: now, weightUnit: weightUnit, distanceUnit: distanceUnit)
                        return ComparisonLineChart.Line(id: person.id, name: person.name, color: person.color, isDashed: person.isDashed, points: chart.points, line: chart.line)
                    },
                    valueTitle: metric.title
                )
                .accessibilityLabel("Comparison with \(comparison.username)")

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

    /// The line and the name of the user, their total and what the period added, or only what it added
    private func header(_ person: Person, start: Date?) -> some View {
        let metric = comparison.metric
        let weightUnit = userSettings.weightUnit
        let distanceUnit = userSettings.distanceUnit
        let added = person.series.added(since: start)
        let amount = mode == .increase
            ? "+" + metric.format(added, weightUnit: weightUnit, distanceUnit: distanceUnit)
            : metric.format(person.series.total, weightUnit: weightUnit, distanceUnit: distanceUnit)
        return VStack(alignment: .leading, spacing: 2) {
            HStack(spacing: 6) {
                LineSample(color: person.color, isDashed: person.isDashed)
                Text(person.name)
                    .font(.footnote)
                    .foregroundStyle(.secondary)
                    .lineLimit(1)
            }
            Text(amount)
                .font(.title2.bold())
                .fontDesign(.rounded)
                .monospacedDigit()
                .lineLimit(1)
                .minimumScaleFactor(0.5)
            if let period = range.periodText {
                Text(mode == .increase ? period : metric.formatAdded(added, weightUnit: weightUnit, distanceUnit: distanceUnit) + " " + period)
                    .font(.footnote.weight(.medium))
                    .foregroundStyle(.secondary)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .accessibilityElement(children: .combine)
    }
}

/// A piece of the line of a user, in place of a legend
private struct LineSample: View {
    let color: Color
    let isDashed: Bool

    var body: some View {
        Path { path in
            path.move(to: CGPoint(x: 1.5, y: 4))
            path.addLine(to: CGPoint(x: 18.5, y: 4))
        }
        .stroke(color, style: ComparisonLineChart.stroke(width: 3, isDashed: isDashed))
        .frame(width: 20, height: 8)
        .accessibilityHidden(true)
    }
}

/// Like ProgressLineChart, with a line per user
private struct ComparisonLineChart: View {

    struct Line: Identifiable {
        let id: Int
        let name: String
        let color: Color
        let isDashed: Bool
        let points: [ChartPoint]
        /// What the line goes through, also before the first and after the last of the points
        let line: [ChartPoint]
    }

    let lines: [Line]
    let valueTitle: String
    /// Never shown, the lines are only told apart by it
    private let seriesTitle = "User"

    static func stroke(width: CGFloat, isDashed: Bool) -> StrokeStyle {
        StrokeStyle(lineWidth: width, lineCap: .round, lineJoin: .round, dash: isDashed ? [4, 5] : [])
    }

    var body: some View {
        Group {
            if lines.allSatisfy(\.line.isEmpty) {
                Text("No values in this period.")
                    .font(.subheadline)
                    .foregroundStyle(.secondary)
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
            } else {
                Chart(lines) { line in
                    ForEach(Array(line.line.enumerated()), id: \.offset) { _, point in
                        LineMark(x: .value("Date", point.date), y: .value(valueTitle, point.value), series: .value(seriesTitle, line.id))
                            .interpolationMethod(.monotone)
                            .lineStyle(Self.stroke(width: 2, isDashed: line.isDashed))
                    }
                    .foregroundStyle(line.color)
                    ForEach(Array(line.points.enumerated()), id: \.offset) { _, point in
                        PointMark(x: .value("Date", point.date), y: .value(valueTitle, point.value))
                            .symbolSize(lines.contains { $0.points.count > 30 } ? 12 : 30)
                            .accessibilityLabel(Text(verbatim: "\(line.name), \(point.date.formatted(date: .abbreviated, time: .omitted))"))
                    }
                    .foregroundStyle(line.color)
                }
                .chartYScale(domain: .automatic(includesZero: false))
                // time runs from left to right in every language, like in the web app
                .environment(\.layoutDirection, .leftToRight)
            }
        }
        .frame(height: 220)
    }
}
