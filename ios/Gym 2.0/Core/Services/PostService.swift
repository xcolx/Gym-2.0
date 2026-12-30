//
//  PostService.swift
//  Gym 2.0
//
//  Created by Colin Rüegg on 30.12.2026.
//

import Foundation
import SwiftUI

extension EnvironmentValues {
    @Entry var postService: PostService? = nil
}

/// Whose posts the feed shows
enum PostAuthor: String, CaseIterable {
    case friends
    case me
}

/// The posted workouts of the friends and the current user with their congrats and comments against /posts. They are only
/// loaded online and never stored. A workout is posted with `Workout.post`, which the sync pushes.
final class PostService {
    private let api: APIClient

    init(api: APIClient) {
        self.api = api
    }

    /// `cursor`: nextCursor of the previous page, nil for the newest posts. `limit` is at most 50.
    func posts(by author: PostAuthor, after cursor: String?, limit: Int) async throws -> PostListDTO {
        try await api.send(.posts(by: author, after: cursor, limit: limit))
    }

    func setCongratulated(_ congratulated: Bool, workoutId: Int) async throws {
        try await api.send(.congrats(congratulated, workoutId: workoutId))
    }

    /// Oldest first
    func comments(workoutId: Int) async throws -> [CommentDTO] {
        try await api.send(.comments(workoutId: workoutId))
    }

    func addComment(_ comment: NewComment, workoutId: Int) async throws -> CommentDTO {
        try await api.send(.addComment(comment, workoutId: workoutId))
    }

    /// Only an own comment, or any on an own post
    func deleteComment(id: Int, workoutId: Int) async throws {
        try await api.send(.deleteComment(id: id, workoutId: workoutId))
    }
}

private extension Endpoint {
    static func posts(by author: PostAuthor, after cursor: String?, limit: Int) -> Endpoint {
        var queryItems = [URLQueryItem(name: "by", value: author.rawValue), URLQueryItem(name: "limit", value: String(limit))]
        if let cursor {
            queryItems.append(URLQueryItem(name: "cursor", value: cursor))
        }
        return Endpoint(method: .get, path: "/posts", queryItems: queryItems)
    }

    static func congrats(_ congratulated: Bool, workoutId: Int) -> Endpoint {
        Endpoint(method: congratulated ? .put : .delete, path: "/posts/\(workoutId)/congrats")
    }

    static func comments(workoutId: Int) -> Endpoint {
        Endpoint(method: .get, path: "/posts/\(workoutId)/comments")
    }

    static func addComment(_ comment: NewComment, workoutId: Int) -> Endpoint {
        Endpoint(method: .post, path: "/posts/\(workoutId)/comments", body: .json(comment))
    }

    static func deleteComment(id: Int, workoutId: Int) -> Endpoint {
        Endpoint(method: .delete, path: "/posts/\(workoutId)/comments/\(id)")
    }
}
