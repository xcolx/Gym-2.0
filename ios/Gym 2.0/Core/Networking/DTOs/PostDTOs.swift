//
//  PostDTOs.swift
//  Gym 2.0
//
//  Created by Colin Rüegg on 30.12.2026.
//

import Foundation

// Mirrors backend/app/schemas/posts.py

// MARK: - Responses

/// What a post or comment shows of its user
struct PostUserDTO: Decodable, Hashable {
    let id: Int
    let username: String
    /// Image hashes, empty if the user has none.
    let profileImageUrl: String
    let profileIconUrl: String
    let schemeColor: String?
}

struct PostExerciseDTO: Decodable, Hashable {
    /// Can be a custom exercise of the user, which isn't stored here
    let exerciseId: Int
    /// In the exercise language of the current user
    let name: String
    let sets: Int
}

/// A posted workout of a friend or of the current user
struct PostDTO: Decodable, Identifiable, Hashable {
    let workoutId: Int
    let user: PostUserDTO
    let name: String
    let date: Date
    /// In minutes.
    let duration: Int
    let notes: String?
    let exercises: [PostExerciseDTO]
    let primaryMuscleIds: [Int]
    /// Without the primary ones
    let secondaryMuscleIds: [Int]
    /// How many users congratulated, the current user included
    var congrats: Int
    var congratulated: Bool
    /// The number of comments
    var comments: Int

    var id: Int { workoutId }
}

struct PostListDTO: Decodable {
    /// The newest workout first
    let posts: [PostDTO]
    /// For the next posts, nil if there are no more
    let nextCursor: String?
}

struct CommentDTO: Decodable, Identifiable, Hashable {
    let id: Int
    let user: PostUserDTO
    let content: String
    let createdAt: Date
}

// MARK: - Requests

struct NewComment: Encodable, Equatable {
    /// The server takes at most 1000 characters, counted in Unicode scalars
    static let maxLength = 1000

    /// If a comment with this UUID already exists, it is returned instead of creating it again.
    let clientUuid: UUID
    let content: String
}
