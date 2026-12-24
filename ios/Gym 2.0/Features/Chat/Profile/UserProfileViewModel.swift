//
//  UserProfileViewModel.swift
//  Gym 2.0
//
//  Created by Colin Rüegg on 24.12.2026.
//

import SwiftUI

/// The profile of another user with their stats, which are only loaded online and never stored, and the actions of
/// UserProfileView. All need a connection.
@MainActor
@Observable
final class UserProfileViewModel {

    enum Stats: Equatable {
        case loading
        case visible(UserStatsDTO)
        /// The user doesn't share them with the current user
        case hidden
        /// `canRetry`: not if the server refused the profile, e.g. since the user blocked the current user
        case failed(message: String, canRetry: Bool)
    }

    enum Confirmation {
        case remove(username: String)
        case block(username: String)
        case deleteChat(Chat)
    }

    let userId: Int
    @ObservationIgnored private let userService: (any UserServicing)?
    @ObservationIgnored private let friendService: (any FriendServicing)?
    @ObservationIgnored private let chatService: (any ChatServicing)?
    @ObservationIgnored private let actions: FriendActions?
    @ObservationIgnored private let chats: ChatRepository
    /// Called when the private chat is gone or hidden, goes back to the chats if the profile was opened from it
    @ObservationIgnored private let didCloseChat: () -> Void

    /// For a user who isn't stored, e.g. one that was looked up
    private(set) var profile: UserDTO?
    private(set) var stats = Stats.loading
    /// Whether the current user's friend request waits for an answer. Unknown offline, "Add friend" is shown then.
    private(set) var isRequested = false
    private(set) var isBusy = false
    private(set) var isChangingMuted = false
    private(set) var isDeleting = false
    /// The answer to the friend request
    private(set) var message: String?
    var errorMessage: String?
    var confirmation: Confirmation?
    var reportTarget: ReportTarget?

    init(userId: Int, profile: UserDTO?, userService: (any UserServicing)?, friendService: (any FriendServicing)?, chatService: (any ChatServicing)?, actions: FriendActions?, chats: ChatRepository, didCloseChat: @escaping () -> Void) {
        self.userId = userId
        self.profile = profile
        self.userService = userService
        self.friendService = friendService
        self.chatService = chatService
        self.actions = actions
        self.chats = chats
        self.didCloseChat = didCloseChat
    }

    var confirmationTitle: String {
        switch confirmation {
        case .remove(let username): String(localized: "Remove \(username) as a friend?")
        case .block(let username): String(localized: "Block \(username)?")
        case .deleteChat: String(localized: "Delete the chat?")
        case nil: ""
        }
    }

    // MARK: - Loading

    /// The profile with the stats. Loaded again when the friendship changes, since they may only be visible to friends.
    func loadStats() async {
        guard let userService else { return }
        do {
            let loaded = try await userService.user(id: userId)
            guard !Task.isCancelled else { return }
            profile = loaded
            guard loaded.statsVisibility == true else {
                stats = .hidden
                return
            }
            let loadedStats = try await userService.stats(userId: userId)
            guard !Task.isCancelled else { return }
            stats = .visible(loadedStats)
        } catch {
            // e.g. the comparison was opened, which starts it again on the way back
            guard !Task.isCancelled else { return }
            let status = (error as? APIError)?.status
            stats = .failed(message: error.localizedDescription, canRetry: status != 403 && status != 404)
        }
    }

    func retry() async {
        stats = .loading
        await loadStats()
    }

    func loadRequest() async {
        guard let requests = try? await friendService?.sentFriendRequests(), !Task.isCancelled else { return }
        isRequested = requests.contains { $0.receiver.id == userId }
    }

    // MARK: - Friend actions

    func sendRequest() async {
        await run { actions in
            self.message = try await actions.sendRequest(to: self.userId)
            await self.loadRequest()
        }
    }

    func cancelRequest() async {
        await run { actions in
            try await actions.cancelRequest(to: self.userId)
            self.isRequested = false
        }
    }

    func removeFriend() async {
        await run { try await $0.removeFriend(id: self.userId) }
    }

    func block() async {
        await run { _ in try await self.blockAfterReport() }
    }

    /// Also blocks after the report of "Block and Report…". The profile stores a user that isn't stored yet, so they are
    /// listed in the blocked users right away.
    func blockAfterReport() async throws {
        guard let actions else { return }
        try await actions.block(id: userId, profile: profile)
        didCloseChat()
    }

    private func run(_ action: (FriendActions) async throws -> Void) async {
        guard let actions, !isBusy else { return }
        isBusy = true
        message = nil
        defer { isBusy = false }
        do {
            try await action(actions)
        } catch {
            errorMessage = error.localizedDescription
        }
    }

    // MARK: - Private chat

    /// Shown right away (MutedChats), undone if the server refuses it
    func setMuted(_ muted: Bool, chat: Chat) async {
        guard let chatService, !isChangingMuted else { return }
        let chatId = chat.serverId
        MutedChats.set(chatId, muted: muted)
        isChangingMuted = true
        defer { isChangingMuted = false }
        do {
            try await chatService.setMuted(muted, chatId: chatId)
        } catch {
            MutedChats.set(chatId, muted: !muted)
            errorMessage = error.localizedDescription
        }
    }

    func delete(_ chat: Chat) async {
        guard let chatService, !isDeleting else { return }
        isDeleting = true
        defer { isDeleting = false }
        do {
            try await chatService.deleteChat(id: chat.serverId)
        } catch let error as APIError where error.status == 404 {
            // Already deleted, e.g. by the other member
        } catch {
            errorMessage = error.localizedDescription
            return
        }
        didCloseChat()
        chats.delete(chat)
    }
}
