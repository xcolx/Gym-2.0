//
//  EditWorkoutExerciseView.swift
//  Gym 2.0
//
//  Created by Colin Rüegg on 13.09.2024.
//

import SwiftUI

/// The set table of an exercise of a workout, with the buttons to add and remove a set and the unilateral switch below
struct EditWorkoutExerciseView: View {

    @State var workoutExercise: WorkoutExercise
    /// See NumberInsertView.limitsRows
    var limitsRows = true
    @Environment(UserSettings.self) var userSettings

    // Triggers of the haptics. Not the number of entries, which the unilateral switch changes too.
    @State private var addedSets = 0
    @State private var removedSets = 0

    private var bodyWeight: Double {
        userSettings.bodyweight ?? 0
    }

    /// One set is always left, a unilateral set has an entry per side
    private var canRemoveSet: Bool {
        workoutExercise.entryCount > (workoutExercise.unilateral ? 2 : 1)
    }

    var body: some View {
        // Removed from the workout and deleted: the view can be updated once more before it is removed, and reading a
        // deleted exercise crashes
        if !workoutExercise.isGone {
            content
        }
    }

    private var content: some View {
        VStack(spacing: 14) {
            NumberInsertView(workoutExercise: workoutExercise, limitsRows: limitsRows)

            // A row wider than the card would widen the whole page. With the label it only fits short translations like
            // the English one, and with large text not even the icons and the switch fit next to each other.
            ViewThatFits(in: .horizontal) {
                HStack(spacing: 8) {
                    addButton(showsTitle: true)
                    removeButton
                    Spacer(minLength: 8)
                    toggle.fixedSize()
                }
                HStack(spacing: 8) {
                    addButton(showsTitle: false)
                    removeButton
                    Spacer(minLength: 8)
                    toggle.fixedSize()
                }
                VStack(alignment: .leading, spacing: 14) {
                    HStack(spacing: 8) {
                        addButton(showsTitle: false)
                        removeButton
                    }
                    // not fixed in size, so that the text can wrap
                    toggle
                }
                .frame(maxWidth: .infinity, alignment: .leading)
            }
        }
        .sensoryFeedback(.increase, trigger: addedSets)
        .sensoryFeedback(.decrease, trigger: removedSets)
    }

    private func addButton(showsTitle: Bool) -> some View {
        Button(action: addSet) {
            if showsTitle {
                Label("Add set", systemImage: "plus")
                    .font(.subheadline.weight(.semibold))
                    .foregroundStyle(userSettings.appColor)
                    .padding(.horizontal, 12)
                    .padding(.vertical, 8)
                    .background(userSettings.appColor.opacity(0.15), in: Capsule())
                    .fixedSize()
            } else {
                Image(systemName: "plus")
                    .font(.subheadline.weight(.semibold))
                    .foregroundStyle(userSettings.appColor)
                    .frame(width: 36, height: 36)
                    .background(userSettings.appColor.opacity(0.15), in: Circle())
            }
        }
        .buttonStyle(.plain)
        .accessibilityLabel("Add set")
    }

    // only the icon, the row is too narrow for the toggle and two labels
    private var removeButton: some View {
        Button(action: removeSet) {
            Image(systemName: "minus")
                .font(.subheadline.weight(.semibold))
                .foregroundStyle(canRemoveSet ? Color.primary : Color.secondary)
                .frame(width: 36, height: 36)
                .background(Color(.tertiarySystemFill), in: Circle())
        }
        .buttonStyle(.plain)
        .disabled(!canRemoveSet)
        .accessibilityLabel("Remove last set")
    }

    private var toggle: some View {
        Toggle(isOn: Binding(get: { workoutExercise.unilateral }, set: { workoutExercise.setUnilateral($0) })) {
            Text("Unilateral")
                .font(.subheadline)
                .foregroundStyle(.secondary)
        }
        .tint(userSettings.appColor)
    }

    private func addSet() {
        withAnimation(.snappy(duration: 0.2)) {
            if workoutExercise.unilateral {
                workoutExercise.appendEntry(bodyWeight: bodyWeight)
            }
            workoutExercise.appendEntry(bodyWeight: bodyWeight)
        }
        workoutExercise.workout?.noteChange()
        addedSets += 1
    }

    private func removeSet() {
        guard canRemoveSet else { return }
        withAnimation(.snappy(duration: 0.2)) {
            if workoutExercise.unilateral {
                workoutExercise.removeEntry(at: workoutExercise.entryCount - 1)
            }
            workoutExercise.removeEntry(at: workoutExercise.entryCount - 1)
        }
        removedSets += 1
    }
}
