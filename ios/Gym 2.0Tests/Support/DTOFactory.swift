//
//  DTOFactory.swift
//  Gym 2.0Tests
//
//  Created by Colin Rüegg on 21.10.2026.
//
//  DTOs with defaults, so that a test only names what it is about
//

import Foundation
@testable import Gym_2_0

func exerciseDTO(
    id: Int,
    clientUuid: UUID? = nil,
    name: String,
    otherLanguageNames: [String]? = nil,
    aliases: [String] = [],
    description: String? = nil,
    imageUrls: [String] = [],
    muscleGroupId: Int = 1,
    equipmentId: Int = 1,
    verified: Bool = true,
    reps: Bool = true,
    weights: Bool = true,
    time: Bool = false,
    intensity: Bool = false,
    distance: Bool = false,
    primaryMuscleIds: [Int] = [],
    secondaryMuscleIds: [Int] = []
) -> ExerciseDTO {
    ExerciseDTO(
        id: id,
        clientUuid: clientUuid,
        name: name,
        otherLanguageNames: otherLanguageNames,
        aliases: aliases,
        description: description,
        imageUrls: imageUrls,
        muscleGroupId: muscleGroupId,
        equipmentId: equipmentId,
        verified: verified,
        reps: reps,
        weights: weights,
        time: time,
        intensity: intensity,
        distance: distance,
        primaryMuscleIds: primaryMuscleIds,
        secondaryMuscleIds: secondaryMuscleIds
    )
}

func workoutExerciseDTO(
    id: Int,
    clientUuid: UUID? = nil,
    exerciseId: Int,
    unilateral: Bool = false,
    index: Int,
    reps: [Int?]? = nil,
    weights: [Double?]? = nil,
    time: [Int?]? = nil,
    intensity: [Double?]? = nil,
    distance: [Double?]? = nil
) -> WorkoutExerciseDTO {
    WorkoutExerciseDTO(id: id, clientUuid: clientUuid, exerciseId: exerciseId, unilateral: unilateral, index: index, reps: reps, weights: weights, time: time, intensity: intensity, distance: distance)
}

func userDTO(
    id: Int = 1,
    username: String = "colin",
    email: String? = "c@example.com",
    bodyweight: Double? = 80,
    schemeColor: String? = "#00FF00",
    weightUnit: UnitSystem? = .imperial,
    distanceUnit: UnitSystem? = .metric,
    trainingCycleDays: Int? = 5,
    plateSetId: Int? = nil,
    notifyFriendRequests: Bool? = true,
    notifyMessages: Bool? = true,
    notifyFriendWorkouts: Bool? = true,
    notifyWorkoutReminders: Bool? = true,
    shareWorkouts: Bool? = true,
    shareStats: ShareStats? = .friends,
    autoPost: Bool? = false,
    statsVisibility: Bool? = nil,
    language: String? = "en",
    createdAt: Date? = isoDate("2024-07-28T10:00:00Z"),
    acceptedTos: Date? = nil,
    acceptedPrivacy: Date? = nil
) -> UserDTO {
    UserDTO(id: id, username: username, email: email, profileImageUrl: "", profileIconUrl: "", bodyweight: bodyweight, schemeColor: schemeColor, weightUnit: weightUnit, distanceUnit: distanceUnit, trainingCycleDays: trainingCycleDays, plateSetId: plateSetId, notifyFriendRequests: notifyFriendRequests, notifyMessages: notifyMessages, notifyFriendWorkouts: notifyFriendWorkouts, notifyWorkoutReminders: notifyWorkoutReminders, shareWorkouts: shareWorkouts, shareStats: shareStats, autoPost: autoPost, statsVisibility: statsVisibility, language: language, createdAt: createdAt, acceptedTos: acceptedTos, acceptedPrivacy: acceptedPrivacy)
}

func postUserDTO(id: Int = 2, username: String = "anna") -> PostUserDTO {
    PostUserDTO(id: id, username: username, profileImageUrl: "", profileIconUrl: "", schemeColor: "#00FF00")
}

func postDTO(workoutId: Int, userId: Int = 2, congrats: Int = 0, congratulated: Bool = false, comments: Int = 0) -> PostDTO {
    PostDTO(
        workoutId: workoutId,
        user: postUserDTO(id: userId),
        name: "Push",
        date: isoDate("2026-12-30T10:00:00Z"),
        duration: 60,
        notes: nil,
        exercises: [PostExerciseDTO(exerciseId: 1, name: "Bench Press", sets: 3)],
        primaryMuscleIds: [1],
        secondaryMuscleIds: [2],
        congrats: congrats,
        congratulated: congratulated,
        comments: comments
    )
}

func commentDTO(id: Int, userId: Int = 2, content: String = "Nice") -> CommentDTO {
    CommentDTO(id: id, user: postUserDTO(id: userId), content: content, createdAt: isoDate("2026-12-30T11:00:00Z"))
}
