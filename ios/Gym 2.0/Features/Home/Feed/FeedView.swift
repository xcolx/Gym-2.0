//
//  FeedView.swift
//  Gym 2.0
//
//  Created by Colin Rüegg on 30.12.2026.
//

import SwiftData
import SwiftUI

/// The posted workouts below Home: a picker between the ones of the friends and the own ones, then the posts, the newest
/// first. More are loaded at the end.
struct FeedView: View {

    let model: FeedViewModel

    @Query private var muscles: [Muscle]

    @State private var commentedPost: PostDTO?
    @State private var shownUser: PostUserDTO?
    @State private var postToRemove: PostDTO?

    var body: some View {
        @Bindable var model = model
        let feed = model.feed
        let musclesById = Dictionary(muscles.map { ($0.serverId, $0) }, uniquingKeysWith: { first, _ in first })

        LazyVStack(spacing: 16) {
            AppColorSegmentedPicker(options: PostAuthor.allCases, selection: $model.author) { $0.title }

            if let posts = feed.posts {
                if posts.isEmpty && feed.nextCursor == nil {
                    FeedMessage(systemImage: "figure.strengthtraining.traditional", text: model.author.emptyText)
                }
                ForEach(posts) { post in
                    PostView(
                        post: post,
                        primaryMuscles: post.primaryMuscleIds.compactMap { musclesById[$0] },
                        secondaryMuscles: post.secondaryMuscleIds.compactMap { musclesById[$0] },
                        onCongratulate: { Task { await model.toggleCongrats(post) } },
                        onComment: { commentedPost = post },
                        onOpenUser: model.author == .me ? nil : { shownUser = post.user },
                        onRemove: model.author == .me ? { postToRemove = post } : nil
                    )
                }
            }
            if let error = feed.error {
                FeedMessage(systemImage: "wifi.exclamationmark", text: error) {
                    Task { await model.retry() }
                }
            } else if feed.posts == nil {
                ProgressView()
                    .frame(maxWidth: .infinity)
                    .padding(.vertical, 32)
            } else if let cursor = feed.nextCursor {
                ProgressView()
                    .frame(maxWidth: .infinity)
                    .padding()
                    // a new page has a new cursor, also if it's still on the screen
                    .task(id: cursor) { await model.loadMore() }
            }
        }
        // on the stack instead of its rows, which are removed when they are scrolled away
        .sheet(item: $commentedPost) { post in
            CommentsView(post: post) { model.setCommentCount($0, id: post.id) }
        }
        .sheet(item: $shownUser) { UserProfileSheet(user: $0) }
        .alert("Something went wrong", isPresented: Binding(get: { model.errorMessage != nil }, set: { if !$0 { model.errorMessage = nil } })) {
            Button("OK", role: .cancel) {}
        } message: {
            Text(model.errorMessage ?? "")
        }
        .confirmationDialog("Remove the post?", isPresented: Binding(get: { postToRemove != nil }, set: { if !$0 { postToRemove = nil } }), titleVisibility: .visible, presenting: postToRemove) { post in
            Button("Remove post", role: .destructive) {
                withAnimation { model.remove(post) }
            }
        } message: { _ in
            Text("Your friends don't see it anymore. The workout stays in your stats.")
        }
    }
}

extension PostUserDTO: Identifiable {}

private extension PostAuthor {
    var title: String {
        switch self {
        case .friends: String(localized: "Friends")
        case .me: String(localized: "My posts")
        }
    }

    var emptyText: String {
        switch self {
        case .friends: String(localized: "Workouts your friends post appear here.")
        case .me: String(localized: "You haven't posted a workout yet. You can post one when you finish it.")
        }
    }
}

/// Why there are no posts, with a button to load them again after an error
private struct FeedMessage: View {

    let systemImage: String
    let text: String
    var retry: (() -> Void)? = nil

    var body: some View {
        VStack(spacing: 10) {
            Image(systemName: systemImage)
                .font(.title2)
                .foregroundStyle(.secondary)
            Text(text)
                .font(.subheadline)
                .foregroundStyle(.secondary)
                .multilineTextAlignment(.center)
            if let retry {
                Button("Try again", action: retry)
                    .font(.subheadline.weight(.medium))
            }
        }
        .padding(24)
        .frame(maxWidth: .infinity)
        .cardBackground()
    }
}

/// The profile of the user of a post, with the comparison of the stats
private struct UserProfileSheet: View {

    let user: PostUserDTO

    @Environment(\.dismiss) private var dismiss
    @State private var path = NavigationPath()

    var body: some View {
        NavigationStack(path: $path) {
            UserProfileView(userId: user.id, path: $path)
                .chatNavigationDestinations(path: $path)
                .toolbar {
                    ToolbarItem(placement: .confirmationAction) {
                        Button("Done") { dismiss() }
                    }
                }
        }
    }
}
