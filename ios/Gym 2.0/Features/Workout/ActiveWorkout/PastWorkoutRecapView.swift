//
//  PastWorkoutRecapView.swift
//  Gym 2.0
//
//  Created by Colin Rüegg on 07.12.2026.
//

import SwiftUI

/// The recap of a past workout, seen from one of its exercises (WorkoutRecapContent): the name, date and duration, the
/// notes, where the exercise was in the workout and every exercise with its sets. The preview of a long press on a row
/// of the history while doing the exercise, and the sheet a tap on that preview opens. The preview can't scroll, so
/// what explains the most comes first.
struct PastWorkoutRecapView: View {

    let content: WorkoutRecapContent

    @Environment(UserSettings.self) private var userSettings

    var body: some View {
        VStack(alignment: .leading, spacing: 14) {
            VStack(alignment: .leading, spacing: 2) {
                Text(content.name)
                    .font(.title3.bold())
                Text(verbatim: "\(content.date) · \(content.duration)")
                    .font(.subheadline)
                    .foregroundStyle(.secondary)
            }
            .padding(.horizontal, 4)

            WorkoutNotesCard(notes: content.notes)

            position

            exercises
        }
        .padding()
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    private var position: some View {
        Label {
            VStack(alignment: .leading, spacing: 2) {
                Text(content.position)
                    .font(.headline)
                if let earlier = content.earlierExercises {
                    Text(earlier)
                        .font(.subheadline)
                        .foregroundStyle(.secondary)
                }
            }
        } icon: {
            Image(systemName: "list.number")
                .foregroundStyle(userSettings.appColor)
        }
        .padding()
        .frame(maxWidth: .infinity, alignment: .leading)
        .cardBackground()
        .accessibilityElement(children: .combine)
    }

    private var exercises: some View {
        VStack(spacing: 0) {
            ForEach(content.exercises) { line in
                HStack(alignment: .firstTextBaseline, spacing: 10) {
                    Text("\(line.number)")
                        .font(.subheadline.weight(line.isFocused ? .bold : .regular))
                        .monospacedDigit()
                        .foregroundStyle(line.isFocused ? userSettings.appColor : .secondary)
                        .frame(minWidth: 20, alignment: .trailing)
                    VStack(alignment: .leading, spacing: 3) {
                        ExerciseNameText(name: line.name, verified: line.verified)
                            .font(.subheadline.weight(line.isFocused ? .semibold : .regular))
                        Text(line.sets.joined(separator: " · "))
                            .font(.caption)
                            .foregroundStyle(.secondary)
                        if !line.sharedMuscles.isEmpty {
                            Text(line.sharedMuscles.joined(separator: ", "))
                                .font(.caption2.weight(.semibold))
                                .foregroundStyle(userSettings.appColor)
                                .padding(.horizontal, 6)
                                .padding(.vertical, 2)
                                .background(userSettings.appColor.opacity(0.15), in: Capsule())
                                .accessibilityLabel("Same muscles: \(line.sharedMuscles.joined(separator: ", "))")
                        }
                    }
                    Spacer(minLength: 0)
                }
                .padding(.vertical, 10)
                .padding(.horizontal)
                .background(line.isFocused ? userSettings.appColor.opacity(0.12) : .clear)
                .accessibilityElement(children: .combine)

                if line != content.exercises.last {
                    Divider()
                        .padding(.leading)
                }
            }
        }
        .clipShape(RoundedRectangle(cornerRadius: 20, style: .continuous))
        .cardBackground()
    }
}

/// The recap as a sheet, which scrolls and closes with "Done"
struct PastWorkoutRecapSheet: View {

    let content: WorkoutRecapContent

    @Environment(\.dismiss) private var dismiss

    var body: some View {
        NavigationStack {
            ScrollView {
                PastWorkoutRecapView(content: content)
            }
            .background(Color(.systemGroupedBackground))
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .confirmationAction) {
                    Button("Done") { dismiss() }
                }
            }
        }
    }
}
