//
//  ProgressLineChart.swift
//  Gym 2.0
//
//  Created by Colin Rüegg on 17.12.2026.
//

import Charts
import SwiftUI

/// The line chart of a progress over time: a point per workout, in the app color, with a scale that doesn't start at 0.
/// Shared by the progress of an exercise and the totals of the stats overview.
struct ProgressLineChart: View {

    /// Oldest first
    let points: [(date: Date, value: Double)]
    /// What the line goes through if it's more than the points, e.g. until today
    var line: [ChartPoint]?
    /// What the values are, for VoiceOver
    let valueTitle: String

    @Environment(UserSettings.self) private var userSettings

    var body: some View {
        let line = line ?? points.map { ChartPoint(date: $0.date, value: $0.value) }
        Group {
            if line.isEmpty {
                Text("No values in this period.")
                    .font(.subheadline)
                    .foregroundStyle(.secondary)
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
            } else {
                Chart {
                    ForEach(Array(line.enumerated()), id: \.offset) { _, point in
                        LineMark(x: .value("Date", point.date), y: .value(valueTitle, point.value))
                            .interpolationMethod(.monotone)
                    }
                    ForEach(Array(points.enumerated()), id: \.offset) { _, point in
                        PointMark(x: .value("Date", point.date), y: .value(valueTitle, point.value))
                            .symbolSize(points.count > 30 ? 12 : 30)
                    }
                }
                .foregroundStyle(userSettings.appColor)
                .chartYScale(domain: .automatic(includesZero: false))
                // time runs from left to right in every language, like in the web app
                .environment(\.layoutDirection, .leftToRight)
            }
        }
        .frame(height: 180)
    }
}
