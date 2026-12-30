//
//  CommentsViewModel.swift
//  Gym 2.0
//
//  Created by Colin Rüegg on 30.12.2026.
//

import Foundation
import Observation

/// The comments on a post. Writing and deleting them needs a connection.
@MainActor
@Observable
final class CommentsViewModel {

    let post: PostDTO
    let currentUserId: Int?
    @ObservationIgnored private let postService: (any PostServicing)?
    /// Told the number of comments whenever it changes, for the feed
    @ObservationIgnored private let onCount: (Int) -> Void

    /// Oldest first, nil until they were loaded
    private(set) var comments: [CommentDTO]? {
        didSet { if let comments { onCount(comments.count) } }
    }
    private(set) var loadError: String?
    private(set) var isSending = false
    var errorMessage: String?

    var text = "" {
        didSet {
            // Another comment than the one that may have been sent without a response
            if text != oldValue { clientUUID = UUID() }
        }
    }
    @ObservationIgnored private var clientUUID = UUID()

    init(post: PostDTO, currentUserId: Int?, postService: (any PostServicing)?, onCount: @escaping (Int) -> Void) {
        self.post = post
        self.currentUserId = currentUserId
        self.postService = postService
        self.onCount = onCount
    }

    private var trimmedText: String {
        text.trimmingCharacters(in: .whitespacesAndNewlines)
    }

    var canSend: Bool {
        !isSending && !trimmedText.isEmpty && trimmedText.unicodeScalars.count <= NewComment.maxLength
    }

    func isOwn(_ comment: CommentDTO) -> Bool {
        comment.user.id == currentUserId
    }

    /// The own comments and all on an own post
    func canDelete(_ comment: CommentDTO) -> Bool {
        isOwn(comment) || post.user.id == currentUserId
    }

    func load() async {
        guard let postService else { return }
        loadError = nil
        do {
            comments = try await postService.comments(workoutId: post.workoutId)
        } catch {
            guard !Task.isCancelled else { return }
            loadError = error.localizedDescription
        }
    }

    /// The text stays in the field if it couldn't be sent
    func send() async {
        guard let postService, canSend else { return }
        let sent = text
        isSending = true
        defer { isSending = false }
        do {
            let comment = try await postService.addComment(NewComment(clientUuid: clientUUID, content: trimmedText), workoutId: post.workoutId)
            if text == sent { text = "" }
            if comments?.contains(where: { $0.id == comment.id }) != true {
                comments = (comments ?? []) + [comment]
            }
        } catch {
            errorMessage = error.localizedDescription
        }
    }

    func delete(_ comment: CommentDTO) async {
        guard let postService else { return }
        do {
            try await postService.deleteComment(id: comment.id, workoutId: post.workoutId)
        } catch let error as APIError where error.status == 404 {
            // Already deleted, e.g. by the user of the post
        } catch {
            errorMessage = error.localizedDescription
            return
        }
        comments?.removeAll { $0.id == comment.id }
    }
}
