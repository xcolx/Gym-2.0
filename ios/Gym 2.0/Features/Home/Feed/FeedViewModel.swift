//
//  FeedViewModel.swift
//  Gym 2.0
//
//  Created by Colin Rüegg on 30.12.2026.
//

import Foundation
import Observation

/// The posts below Home, of the friends or of the current user. Only loaded online and never stored.
@MainActor
@Observable
final class FeedViewModel {

    struct Feed {
        /// Nil until they were loaded
        var posts: [PostDTO]?
        var nextCursor: String?
        /// Why the last load failed
        var error: String?
    }

    private static let pageSize = 20
    /// The most the server returns at once
    private static let maxPageSize = 50

    @ObservationIgnored private let postService: (any PostServicing)?
    @ObservationIgnored private let workouts: WorkoutRepository

    var author = PostAuthor.friends
    private(set) var feeds: [PostAuthor: Feed] = [:]
    private(set) var isLoadingMore = false
    var errorMessage: String?

    /// The congrats being sent
    @ObservationIgnored private var busyIds: Set<Int> = []

    init(postService: (any PostServicing)?, workouts: WorkoutRepository) {
        self.postService = postService
        self.workouts = workouts
    }

    var feed: Feed {
        feeds[author] ?? Feed()
    }

    // MARK: - Loading

    /// Loads the newest posts again, about as many as are shown so the scroll position stays
    func refresh() async {
        guard let postService else { return }
        let author = author
        let limit = min(max(feeds[author]?.posts?.count ?? 0, Self.pageSize), Self.maxPageSize)
        do {
            let page = try await postService.posts(by: author, after: nil, limit: limit)
            feeds[author] = Feed(posts: visible(page.posts, of: author), nextCursor: page.nextCursor)
        } catch {
            // e.g. another tab was opened or the other posts picked
            guard !Task.isCancelled else { return }
            feeds[author, default: Feed()].error = error.localizedDescription
        }
    }

    /// Called when the end of the posts is shown
    func loadMore() async {
        let author = author
        guard let postService, !isLoadingMore, let cursor = feeds[author]?.nextCursor else { return }
        isLoadingMore = true
        defer { isLoadingMore = false }
        do {
            let page = try await postService.posts(by: author, after: cursor, limit: Self.pageSize)
            // Loaded again in the meantime
            guard var feed = feeds[author], feed.nextCursor == cursor else { return }
            let known = Set(feed.posts?.map(\.id) ?? [])
            feed.posts = (feed.posts ?? []) + visible(page.posts, of: author).filter { !known.contains($0.id) }
            feed.nextCursor = page.nextCursor
            feed.error = nil
            feeds[author] = feed
        } catch {
            guard !Task.isCancelled else { return }
            feeds[author]?.error = error.localizedDescription
        }
    }

    /// After an error: the next posts if there are more, otherwise all again
    func retry() async {
        if feed.posts != nil && feed.nextCursor != nil {
            await loadMore()
        } else {
            await refresh()
        }
    }

    /// Without the own posts that were taken back but aren't pushed yet
    private func visible(_ posts: [PostDTO], of author: PostAuthor) -> [PostDTO] {
        guard author == .me else { return posts }
        let unposted = workouts.unpushedRemovedPostIds()
        return posts.filter { !unposted.contains($0.workoutId) }
    }

    // MARK: - Actions

    /// Lights up the biceps right away, undone if the server refuses it
    func toggleCongrats(_ post: PostDTO) async {
        guard let postService, busyIds.insert(post.id).inserted else { return }
        defer { busyIds.remove(post.id) }
        let congratulated = !post.congratulated
        setCongratulated(congratulated, id: post.id)
        do {
            try await postService.setCongratulated(congratulated, workoutId: post.workoutId)
        } catch {
            setCongratulated(!congratulated, id: post.id)
            errorMessage = error.localizedDescription
        }
    }

    private func setCongratulated(_ congratulated: Bool, id: Int) {
        update(id) { post in
            guard post.congratulated != congratulated else { return }
            post.congratulated = congratulated
            post.congrats += congratulated ? 1 : -1
        }
    }

    func setCommentCount(_ count: Int, id: Int) {
        update(id) { $0.comments = count }
    }

    /// Takes an own post back. The workout stays, the sync pushes that it isn't posted anymore.
    func remove(_ post: PostDTO) {
        guard let workout = workouts.workout(serverId: post.workoutId) else {
            errorMessage = String(localized: "This workout doesn't exist anymore.")
            return
        }
        workouts.setPost(false, for: workout)
        feeds[.me]?.posts?.removeAll { $0.id == post.id }
    }

    private func update(_ id: Int, _ change: (inout PostDTO) -> Void) {
        for author in feeds.keys {
            if let index = feeds[author]?.posts?.firstIndex(where: { $0.id == id }) {
                change(&feeds[author]!.posts![index])
            }
        }
    }
}
