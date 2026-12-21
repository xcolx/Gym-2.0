//
//  ExerciseHistoryCard.swift
//  Gym 2.0
//
//  Created by Colin Rüegg on 05.11.2026.
//

import SwiftUI

/// The past times an exercise was done as a card, the newest first: the date, the workout and every set. The set of the
/// personal record has a trophy in the app color, the set of the highest estimated one-rep max a silver one, unless
/// it's the same set. In the exercise stats and while the exercise is done in a workout, where a long press on a row
/// shows the recap of that workout (PastWorkoutRecapView) and a tap on it opens the recap as a sheet.
struct ExerciseHistoryCard: View {

    /// The newest first
    let workoutExercises: [WorkoutExercise]
    let records: PersonalRecords?
    /// In the workout in progress: the card takes the space it gets and its rows scroll inside it
    var scrolls = false
    /// In the workout in progress: a long press on a row shows the recap of its workout
    var previewsWorkouts = false
    /// In the workout in progress: a long press on a row offers to take its sets over into the exercise being done
    var onUseSets: ((WorkoutExercise) -> Void)? = nil

    @Environment(UserSettings.self) private var userSettings
    @State private var shownRecap: ShownRecap?

    var body: some View {
        Group {
            if scrolls {
                ScrollView {
                    rows
                }
                .frame(maxHeight: .infinity, alignment: .top)
                .clipShape(RoundedRectangle(cornerRadius: 20, style: .continuous))
            } else {
                rows
            }
        }
        // The opaque rows would cast the shadow of the card each
        .cardBackground(composited: onUseSets != nil || previewsWorkouts)
        .sheet(item: $shownRecap) { recap in
            PastWorkoutRecapSheet(content: recap.content)
        }
    }

    private var rows: some View {
        LazyVStack(spacing: 0) {
            ForEach(workoutExercises) { workoutExercise in
                if previewsWorkouts, workoutExercise.workout != nil {
                    row(workoutExercise)
                        // The row lifts on the card, not on the dimmed page
                        .background(Color(.secondarySystemGroupedBackground))
                        // hosted by UIKit, see contextMenuPreview
                        .environment(userSettings)
                        .contextMenuPreview(actions: menuActions(for: workoutExercise)) {
                            if let content = recap(of: workoutExercise) {
                                PastWorkoutRecapView(content: content)
                                    .background(Color(.systemGroupedBackground))
                                    .environment(userSettings)
                            }
                        }
                } else if let onUseSets {
                    row(workoutExercise)
                        // The preview of the menu shows the row on the card, not on the dimmed page
                        .background(Color(.secondarySystemGroupedBackground))
                        .contentShape(.contextMenuPreview, RoundedRectangle(cornerRadius: 12, style: .continuous))
                        .contextMenu {
                            Button {
                                onUseSets(workoutExercise)
                            } label: {
                                Label("Use these sets", systemImage: "doc.on.doc")
                            }
                        }
                } else {
                    row(workoutExercise)
                }

                if workoutExercise != workoutExercises.last {
                    Divider()
                        .padding(.leading)
                }
            }
        }
    }

    /// "Show workout" first, which a tap on the preview runs too, then "Use these sets" in the workout in progress
    private func menuActions(for workoutExercise: WorkoutExercise) -> [ContextMenuAction] {
        var actions = [
            ContextMenuAction(title: "Show workout", systemImage: "list.bullet.rectangle") {
                shownRecap = recap(of: workoutExercise).map(ShownRecap.init)
            }
        ]
        if let onUseSets {
            actions.append(ContextMenuAction(title: "Use these sets", systemImage: "doc.on.doc") {
                onUseSets(workoutExercise)
            })
        }
        return actions
    }

    /// The recap of the workout of a row, nil if the workout is gone
    private func recap(of workoutExercise: WorkoutExercise) -> WorkoutRecapContent? {
        guard !workoutExercise.isGone, let workout = workoutExercise.workout else { return nil }
        return WorkoutRecapContent(workout: workout, focused: workoutExercise, weightUnit: userSettings.weightUnit, distanceUnit: userSettings.distanceUnit)
    }

    /// The date, the workout and the sets
    private func row(_ workoutExercise: WorkoutExercise) -> some View {
        HStack(alignment: .top) {
            Text(formatDate(date: workoutExercise.workout?.date ?? .now))
                .foregroundStyle(.secondary)
            Spacer()
            Text(workoutExercise.workout?.name ?? "")
            Spacer()
            VStack(alignment: .trailing) {
                ForEach(0..<workoutExercise.entryCount, id: \.self) { set in
                    let best = records?.best
                    let oneRepMax = (best?.isSameSet(as: records?.oneRepMax) ?? false) ? nil : records?.oneRepMax
                    let isRecord = best?.contains(workoutExercise, entry: set) ?? false
                    let isOneRepMax = !isRecord && (oneRepMax?.contains(workoutExercise, entry: set) ?? false)
                    HStack(spacing: 4) {
                        // The trophy on the first entry of the set, of a unilateral set the right side
                        if isRecord && best?.index == set {
                            Image(systemName: "trophy.fill")
                                .font(.caption)
                                .accessibilityLabel("Personal record")
                        } else if isOneRepMax && oneRepMax?.index == set {
                            Image(systemName: "trophy.fill")
                                .font(.caption)
                                .foregroundStyle(Color(.systemGray))
                                .accessibilityLabel("Highest estimated one-rep max")
                        }
                        Text(workoutExercise.entryDescription(at: set, weightUnit: userSettings.weightUnit, distanceUnit: userSettings.distanceUnit))
                            .fontWeight(isRecord || isOneRepMax ? .semibold : .regular)
                    }
                    .foregroundStyle(isRecord ? userSettings.appColor : .primary)
                }
            }
        }
        .font(.subheadline)
        .padding(.vertical, 12)
        .padding(.horizontal)
        // the whole row lifts with the long press
        .contentShape(Rectangle())
    }
}

/// The recap the sheet shows, made when it opens
private struct ShownRecap: Identifiable {
    let id = UUID()
    let content: WorkoutRecapContent
}
