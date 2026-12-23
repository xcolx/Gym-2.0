//
//  AddSchemeWorkoutView.swift
//  Gym 2.0
//
//  Created by Colin Rüegg on 19.08.2024.
//

import SwiftData
import SwiftUI

/// A new workout scheme, empty or prefilled with the name and exercises of a past workout
struct AddSchemeWorkoutView: View {
    
    @State var workoutScheme = WorkoutScheme()
    @State var localName: String = ""
    @State var localExercises: [Exercise] = []
    /// Shown as a sheet with its own navigation stack, which has no back button to leave it with
    var showsCancel = false
    /// Asks before the entered exercises are thrown away by leaving the screen
    @State private var confirmsDiscard = false
    
    @Environment(\.dismiss) private var dismiss
    @Environment(\.modelContext) var context
    
    var body: some View {
        
        EditWorkoutView(navStackTitle: String(localized: "New workout"), workoutTitle: $localName, exerciseList: $localExercises) {
            Button {
                WorkoutSchemeRepository(context: context).create(workoutScheme, name: localName, exercises: localExercises)
                dismiss()
            } label: {
                Label("Save workout", systemImage: "checkmark")
            }
            .buttonStyle(PrimaryButtonStyle())
            .disabled(localExercises.isEmpty || localName.trimmingCharacters(in: .whitespaces).isEmpty)
        }
        // The system back button and its swipe leave without asking, so they're replaced while there are exercises
        .navigationBarBackButtonHidden(!showsCancel && !localExercises.isEmpty)
        .toolbar {
            if showsCancel {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Cancel", action: close)
                }
            } else if !localExercises.isEmpty {
                ToolbarItem(placement: .topBarLeading) {
                    Button(action: close) {
                        Image(systemName: "chevron.backward")
                    }
                    .accessibilityLabel("Back")
                }
            }
        }
        .confirmationDialog("Discard this workout?", isPresented: $confirmsDiscard, titleVisibility: .visible) {
            Button("Discard workout", role: .destructive) { dismiss() }
        } message: {
            Text("The exercises you added are not saved.")
        }
    }

    /// Leaves the screen, after asking if exercises would be lost
    private func close() {
        if localExercises.isEmpty {
            dismiss()
        } else {
            confirmsDiscard = true
        }
    }
}
