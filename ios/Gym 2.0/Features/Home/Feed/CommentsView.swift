//
//  CommentsView.swift
//  Gym 2.0
//
//  Created by Colin Rüegg on 30.12.2026.
//

import SwiftUI

/// The comments on a post with a field to write one, shown as a sheet
struct CommentsView: View {

    let post: PostDTO
    /// Told the number of comments whenever it changes
    let onCount: (Int) -> Void

    @Environment(\.postService) private var postService
    @Environment(UserSettings.self) private var userSettings

    var body: some View {
        CommentsContentView(model: CommentsViewModel(post: post, currentUserId: userSettings.userId, postService: postService, onCount: onCount))
    }
}

private struct CommentsContentView: View {

    @State private var model: CommentsViewModel
    @State private var reportTarget: ReportTarget?
    @State private var path = NavigationPath()
    @Environment(\.dismiss) private var dismiss

    // The view model is created once, later ones of the parent's body are discarded
    init(model: CommentsViewModel) {
        _model = State(initialValue: model)
    }

    var body: some View {
        NavigationStack(path: $path) {
            content
                .frame(maxWidth: .infinity, maxHeight: .infinity)
                .background(Color(.systemGroupedBackground))
                .safeAreaInset(edge: .bottom, spacing: 0) { composer }
                .navigationTitle("Comments")
                .navigationBarTitleDisplayMode(.inline)
                .toolbar {
                    ToolbarItem(placement: .confirmationAction) {
                        Button("Done") { dismiss() }
                    }
                }
                .chatNavigationDestinations(path: $path)
                // also on the way back from a profile, where the user may have been blocked
                .task { await model.load() }
                .alert("Something went wrong", isPresented: Binding(get: { model.errorMessage != nil }, set: { if !$0 { model.errorMessage = nil } })) {
                    Button("OK", role: .cancel) {}
                } message: {
                    Text(model.errorMessage ?? "")
                }
                .reportAlert(for: $reportTarget)
        }
        .presentationDetents([.medium, .large])
    }

    @ViewBuilder
    private var content: some View {
        if let comments = model.comments {
            if comments.isEmpty {
                ContentUnavailableView("No comments yet", systemImage: "bubble.right")
            } else {
                ScrollView {
                    LazyVStack(alignment: .leading, spacing: 16) {
                        ForEach(comments) { comment in
                            row(comment)
                        }
                    }
                    .padding()
                }
                .startsAtNewestComment()
                .refreshable { await model.load() }
            }
        } else if let error = model.loadError {
            ContentUnavailableView {
                Label("Something went wrong", systemImage: "wifi.exclamationmark")
            } description: {
                Text(error)
            } actions: {
                Button("Try again") { Task { await model.load() } }
            }
        } else {
            ProgressView()
        }
    }

    private func row(_ comment: CommentDTO) -> some View {
        let user = comment.user
        let openProfile: (() -> Void)? = model.isOwn(comment) ? nil : { path.append(ChatRoute.user(id: user.id)) }
        return HStack(alignment: .top, spacing: 10) {
            ProfileIconView(
                hash: user.profileIconUrl,
                size: 34,
                color: user.schemeColor,
                imageHash: user.profileImageUrl,
                profileLink: openProfile.map { .init(username: user.username, open: $0) }
            )
            VStack(alignment: .leading, spacing: 2) {
                HStack(spacing: 6) {
                    PostUsername(username: user.username, onOpen: openProfile)
                        .font(.subheadline.weight(.semibold))
                    Text(comment.createdAt.formatted(.relative(presentation: .named)))
                        .font(.caption)
                        .foregroundStyle(.secondary)
                }
                Text(comment.content)
                    .font(.subheadline)
                    .fixedSize(horizontal: false, vertical: true)
            }
            Spacer(minLength: 0)
        }
        .contentShape(Rectangle())
        .contextMenu {
            Button("Copy", systemImage: "doc.on.doc") {
                UIPasteboard.general.string = comment.content
            }
            if model.canDelete(comment) {
                Button("Delete", systemImage: "trash", role: .destructive) {
                    Task { await model.delete(comment) }
                }
            }
            if !model.isOwn(comment) {
                Button("Report…", systemImage: "exclamationmark.bubble", role: .destructive) {
                    reportTarget = .user(id: comment.user.id, username: comment.user.username)
                }
            }
        }
    }

    private var composer: some View {
        HStack(alignment: .bottom, spacing: 4) {
            TextField("Add a comment", text: $model.text, axis: .vertical)
                .lineLimit(1...5)
                .padding(.leading, 14)
                .padding(.vertical, 8)
            SendButton(isSending: model.isSending, canSend: model.canSend) {
                Task { await model.send() }
            }
            .padding(3)
        }
        .messageFieldBackground()
        .padding(.horizontal)
        .padding(.vertical, 8)
        .background(.bar)
    }
}

private extension View {

    /// Opens a long list at its end, where the newest comments are, but keeps a short one at the top
    @ViewBuilder
    func startsAtNewestComment() -> some View {
        if #available(iOS 18.0, *) {
            defaultScrollAnchor(.bottom)
                .defaultScrollAnchor(.top, for: .alignment)
        } else {
            defaultScrollAnchor(.bottom)
        }
    }
}
