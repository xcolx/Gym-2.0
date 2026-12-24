//
//  TotalTile.swift
//  Gym 2.0
//
//  Created by Colin Rüegg on 24.12.2026.
//

import SwiftUI

/// The tiles with the totals, at the top of the stats overview and in the profile of another user
struct TotalsGrid<Tile: View>: View {

    /// In the units it is stored in, nil while loading
    let total: ((TotalsMetric) -> Double)?
    /// Makes the tile open how the total grew
    @ViewBuilder let link: (TotalsMetric, TotalTile) -> Tile

    @Environment(UserSettings.self) private var userSettings

    var body: some View {
        LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 10), count: 3), spacing: 10) {
            ForEach(TotalsMetric.allCases, id: \.self) { metric in
                link(metric, TotalTile(metric: metric, value: metric.format(total?(metric) ?? 0, weightUnit: userSettings.weightUnit, distanceUnit: userSettings.distanceUnit)))
            }
        }
        .buttonStyle(.plain)
        .redacted(reason: total == nil ? .placeholder : [])
    }
}

/// One of the totals
struct TotalTile: View {
    let metric: TotalsMetric
    let value: String

    @Environment(UserSettings.self) private var userSettings

    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            HStack {
                Image(systemName: metric.systemImage)
                    .font(.subheadline)
                    .foregroundStyle(userSettings.appColor)
                Spacer()
                Image(systemName: "chevron.forward")
                    .font(.caption2.weight(.semibold))
                    .foregroundStyle(.tertiary)
            }
            .accessibilityHidden(true)
            Text(value)
                .font(.title3.bold())
                .fontDesign(.rounded)
                .monospacedDigit()
                // large numbers shrink instead of wrapping out of the tile
                .lineLimit(1)
                .minimumScaleFactor(0.5)
            Text(metric.title)
                .font(.footnote)
                .foregroundStyle(.secondary)
        }
        .padding(12)
        .frame(maxWidth: .infinity, alignment: .leading)
        .cardBackground()
        .accessibilityElement(children: .combine)
    }
}

private extension TotalsMetric {
    var systemImage: String {
        switch self {
        case .workouts: "figure.strengthtraining.traditional"
        case .trained: "clock"
        case .sets: "square.stack.3d.up"
        case .reps: "repeat"
        case .volume: "scalemass"
        case .distance: "figure.run"
        }
    }
}
