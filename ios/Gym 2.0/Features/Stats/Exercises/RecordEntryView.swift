//
//  RecordEntryView.swift
//  Gym 2.0
//
//  Created by Colin Rüegg on 30.12.2026.
//

import SwiftUI

/// An entry of a set, highlighted if the set holds a record. The set of the personal record has a trophy in the app
/// color, the set of the highest estimated one-rep max a silver one, unless it's the same set. The trophy is on the
/// first entry of the set, of a unilateral set the right side.
struct RecordEntryView: View {

    let workoutExercise: WorkoutExercise
    let entry: Int
    let records: PersonalRecords?
    /// Behind the description, so that descriptions aligned at their start stay aligned
    var trophyAfter = false

    @Environment(UserSettings.self) private var userSettings

    var body: some View {
        let record = records?.record(of: workoutExercise, entry: entry)
        HStack(spacing: 4) {
            if !trophyAfter, let record, record.isFirst {
                trophy(record.kind)
            }
            Text(workoutExercise.entryDescription(at: entry, weightUnit: userSettings.weightUnit, distanceUnit: userSettings.distanceUnit))
                .fontWeight(record != nil ? .semibold : .regular)
            if trophyAfter, let record, record.isFirst {
                trophy(record.kind)
            }
        }
        .foregroundStyle(record?.kind == .best ? userSettings.appColor : .primary)
    }

    @ViewBuilder
    private func trophy(_ kind: PersonalRecords.Kind) -> some View {
        switch kind {
        case .best:
            Image(systemName: "trophy.fill")
                .font(.caption)
                .accessibilityLabel("Personal record")
        case .oneRepMax:
            Image(systemName: "trophy.fill")
                .font(.caption)
                .foregroundStyle(Color(.systemGray))
                .accessibilityLabel("Highest estimated one-rep max")
        }
    }
}
