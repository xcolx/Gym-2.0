//
//  WorkoutNotesField.swift
//  Gym 2.0
//
//  Created by Colin Rüegg on 06.12.2026.
//

import SwiftUI

/// The notes of a workout: a title and a text field of several lines, without a card around it. The finish page of a
/// workout and the edit view of a past workout show it. Empty notes are stored as nil, longer notes than the server
/// takes are cut off.
struct WorkoutNotesField: View {

    @Bindable var workout: Workout
    /// After the notes changed, e.g. to mark the workout for the sync
    var onChange: () -> Void = {}

    @Environment(UserSettings.self) private var userSettings

    private var length: Int {
        (workout.notes ?? "").trimmingCharacters(in: .whitespacesAndNewlines).unicodeScalars.count
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack {
                Label {
                    Text("Notes")
                } icon: {
                    Image(systemName: "note.text")
                        .foregroundStyle(userSettings.appColor)
                }
                Spacer()
                // only close to the limit
                if length > Workout.maxNotesLength - 100 {
                    Text(verbatim: "\(length)/\(Workout.maxNotesLength)")
                        .font(.caption)
                        .monospacedDigit()
                        .foregroundStyle(.secondary)
                }
            }
            TextField("How did it go? Anything to remember?", text: text, axis: .vertical)
                .lineLimit(3...12)
        }
    }

    private var text: Binding<String> {
        Binding {
            workout.notes ?? ""
        } set: { newValue in
            let limited = newValue.prefix(unicodeScalars: Workout.maxNotesLength)
            let notes = limited.isEmpty ? nil : limited
            guard notes != workout.notes else { return }
            workout.notes = notes
            onChange()
        }
    }
}

/// The notes of a past workout as a card, nothing if it has none
struct WorkoutNotesCard: View {

    let notes: String?

    @Environment(UserSettings.self) private var userSettings

    var body: some View {
        if let notes = notes?.trimmingCharacters(in: .whitespacesAndNewlines), !notes.isEmpty {
            VStack(alignment: .leading, spacing: 8) {
                Label {
                    Text("Notes")
                } icon: {
                    Image(systemName: "note.text")
                        .foregroundStyle(userSettings.appColor)
                }
                .font(.headline)
                Text(notes)
                    .textSelection(.enabled)
            }
            .padding()
            .frame(maxWidth: .infinity, alignment: .leading)
            .cardBackground()
        }
    }
}
