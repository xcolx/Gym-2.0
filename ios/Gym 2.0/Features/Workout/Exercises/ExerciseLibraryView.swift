//
//  ExerciseLibraryView.swift
//  Gym 2.0
//

import SwiftUI

/// All exercises to look at and create without a workout, from the workout start screen. The list of the exercise
/// picker, but a tap on an exercise opens its details.
struct ExerciseLibraryView: View {

    /// Creating an exercise, presented by WorkoutView outside its stack
    @Binding var showCreateExercise: Bool

    var body: some View {
        ExerciseBrowser(onCreate: { showCreateExercise = true }) { exercise, label in
            NavigationLink(value: NavigationDestination.exercise(exercise)) {
                label
            }
        }
    }
}
