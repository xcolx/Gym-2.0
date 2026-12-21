//
//  WorkoutRecapTests.swift
//  Gym 2.0Tests
//
//  Created by Colin Rüegg on 07.12.2026.
//
//  Core/Domain/WorkoutRecap.swift, like web/src/lib/domain/workout-recap.test.ts
//

import Foundation
import Testing
@testable import Gym_2_0

@MainActor
struct WorkoutRecapTests {

    @Test func sharedMusclesAreThePrimaryMusclesOfTheFocusedExerciseInTheExercisesBefore() {
        let shared = WorkoutRecapContent.sharedPrimaryMuscleIds(of: [[1, 2], [4], [2, 3, 1], [1, 3], [1]], focusedIndex: 3)
        #expect(shared == [[1], [], [1, 3]])
    }

    @Test func noExerciseIsBeforeTheFirstOne() {
        #expect(WorkoutRecapContent.sharedPrimaryMuscleIds(of: [[1], [1]], focusedIndex: 0) == [])
        #expect(WorkoutRecapContent.sharedPrimaryMuscleIds(of: [[1]], focusedIndex: 3) == [])
    }

    @Test func describesHowManyExercisesBeforeTrainedTheSameMuscles() {
        #expect(WorkoutRecapContent.earlierExercisesText(sameMuscles: 0, earlier: 0) == nil)
        #expect(WorkoutRecapContent.earlierExercisesText(sameMuscles: 0, earlier: 1) == "The exercise before trained other muscles")
        #expect(WorkoutRecapContent.earlierExercisesText(sameMuscles: 1, earlier: 1) == "The exercise before trained the same muscles")
        #expect(WorkoutRecapContent.earlierExercisesText(sameMuscles: 0, earlier: 4) == "None of the 4 exercises before trained the same muscles")
        #expect(WorkoutRecapContent.earlierExercisesText(sameMuscles: 4, earlier: 4) == "All 4 exercises before trained the same muscles")
        #expect(WorkoutRecapContent.earlierExercisesText(sameMuscles: 3, earlier: 5) == "3 of the 5 exercises before trained the same muscles")
    }

    @Test func recapsTheWorkoutFromTheFocusedExercise() throws {
        let store = try TestStore()
        store.insertReferenceData()
        let bench = store.exercise("Bench Press", primaryMuscleIds: [1], secondaryMuscleIds: [2])
        let squat = store.exercise("Squat", primaryMuscleIds: [4])
        let flys = store.exercise("Flys", primaryMuscleIds: [1, 3])
        let workout = store.workout("Push", duration: 75, exercises: [
            (bench, Sets(reps: [10, 8], weights: [60, 60])),
            (squat, Sets(reps: [5], weights: [100])),
            (flys, Sets(reps: [12], weights: [20]))
        ])
        workout.notes = "  Sick the week before \n"
        let focused = try #require(workout.workoutExercises.first { $0.exercise == flys })

        let content = WorkoutRecapContent(workout: workout, focused: focused, weightUnit: .metric, distanceUnit: .metric)
        #expect(content.name == "Push")
        #expect(content.duration == "1 h 15 min")
        #expect(content.notes == "Sick the week before")
        #expect(content.position == "Exercise 3 of 3")
        #expect(content.earlierExercises == "1 of the 2 exercises before trained the same muscles")
        #expect(content.exercises == [
            .init(number: 1, name: "Bench Press", verified: false, sets: ["10x, 60.0 kg", "8x, 60.0 kg"], isFocused: false, sharedMuscles: ["Chest"]),
            .init(number: 2, name: "Squat", verified: false, sets: ["5x, 100.0 kg"], isFocused: false, sharedMuscles: []),
            .init(number: 3, name: "Flys", verified: false, sets: ["12x, 20.0 kg"], isFocused: true, sharedMuscles: [])
        ])
    }

    @Test func hasNoNotesAndNoComparisonForAnExerciseWithoutMuscles() throws {
        let store = try TestStore()
        let first = store.exercise("First", primaryMuscleIds: [1])
        let custom = store.exercise("Custom")
        let workout = store.workout(exercises: [(first, Sets(reps: [10])), (custom, Sets(reps: [10]))])
        workout.notes = " "
        let focused = try #require(workout.workoutExercises.first { $0.exercise == custom })

        let content = WorkoutRecapContent(workout: workout, focused: focused, weightUnit: .metric, distanceUnit: .metric)
        #expect(content.notes == nil)
        #expect(content.position == "Exercise 2 of 2")
        #expect(content.earlierExercises == nil)
    }
}
