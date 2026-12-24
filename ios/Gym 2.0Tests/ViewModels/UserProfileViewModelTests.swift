//
//  UserProfileViewModelTests.swift
//  Gym 2.0Tests
//
//  Created by Colin Rüegg on 24.12.2026.
//
//  The profile of another user: their stats, the friend actions and the private chat
//

import Foundation
import SwiftData
import Testing
@testable import Gym_2_0

@MainActor
@Suite struct UserProfileViewModelTests {

    let store: TestStore
    let userService = FakeUserService()
    let friendService = FakeFriendService()
    let chatService = FakeChatService()

    init() throws {
        store = try TestStore()
    }

    final class Navigation {
        var closeCount = 0
    }

    func model(profile: UserDTO? = nil, navigation: Navigation = Navigation()) -> UserProfileViewModel {
        let chats = ChatRepository(context: store.context)
        let actions = FriendActions(friendService: friendService, chatService: chatService, syncService: FakeSyncService(), users: UserRepository(context: store.context), chats: chats)
        return UserProfileViewModel(userId: 2, profile: profile, userService: userService, friendService: friendService, chatService: chatService, actions: actions, chats: chats, didCloseChat: { navigation.closeCount += 1 })
    }

    func directChat() throws -> Chat {
        let chat = Chat(serverId: 4, groupChat: false, createdAt: isoDate("2026-10-01T08:00:00Z"))
        store.context.insert(chat)
        try store.context.save()
        return chat
    }

    // MARK: - Stats

    @Test func loadsTheProfileAndItsStats() async {
        let model = model()
        #expect(model.stats == .loading)

        await model.loadStats()

        #expect(model.profile?.username == "bea")
        #expect(model.stats == .visible(userService.stats))
        #expect(userService.requestedStats == [2])
    }

    @Test(arguments: [false, nil]) func doesntRequestStatsThatArentShared(visibility: Bool?) async {
        userService.profile = userDTO(id: 2, username: "bea", statsVisibility: visibility)
        let model = model()

        await model.loadStats()

        #expect(model.stats == .hidden)
        #expect(userService.requestedStats.isEmpty)
    }

    @Test func canTryAgainAfterAConnectionError() async {
        userService.statsFailure = APIError.transport(URLError(.notConnectedToInternet))
        let model = model()
        await model.loadStats()
        #expect(model.stats == .failed(message: "Could not reach the server. Please check your internet connection.", canRetry: true))

        userService.statsFailure = nil
        await model.retry()
        #expect(model.stats == .visible(userService.stats))
    }

    @Test func cantTryAgainIfTheServerRefusesTheProfile() async {
        userService.failure = serverError(403, "Blocked")
        let model = model()
        await model.loadStats()
        #expect(model.stats == .failed(message: "Blocked", canRetry: false))
    }

    // MARK: - Friend actions

    @Test func sendsAndCancelsAFriendRequest() async {
        let model = model()
        friendService.sentRequests = [SentFriendRequestDTO(receiver: userService.profile, timestamp: .now)]

        await model.sendRequest()
        #expect(friendService.requestsSentTo == [2])
        #expect(model.message == "Friend request sent to the user.")
        #expect(model.isRequested)

        await model.cancelRequest()
        #expect(friendService.cancelledRequestsTo == [2])
        #expect(!model.isRequested)
        #expect(!model.isBusy)
    }

    @Test func blocksAUserWhoIsntStored() async throws {
        let navigation = Navigation()
        await model(profile: userService.profile, navigation: navigation).block()

        #expect(friendService.blocked == [2])
        let stored = try #require(try store.context.fetchAll(User.self).first)
        #expect(stored.serverId == 2 && stored.isBlocked)
        #expect(navigation.closeCount == 1)
    }

    @Test func showsWhyAnActionFailed() async {
        friendService.failure = serverError(403, "Not allowed")
        let navigation = Navigation()
        let model = model(navigation: navigation)
        await model.block()
        #expect(model.errorMessage == "Not allowed")
        #expect(navigation.closeCount == 0)
        #expect(!model.isBusy)
    }

    // MARK: - Private chat

    @Test func deletesTheChatAlsoIfTheOtherMemberAlreadyDid() async throws {
        let chat = try directChat()
        chatService.failure = serverError(404, "Chat not found.")
        let navigation = Navigation()
        let model = model(navigation: navigation)

        await model.delete(chat)

        #expect(chatService.deletedChats == [4])
        #expect(navigation.closeCount == 1)
        #expect(try store.context.fetchAll(Chat.self).isEmpty)
        #expect(model.errorMessage == nil)
    }

    @Test func keepsTheChatWhenTheServerCantBeReached() async throws {
        let chat = try directChat()
        chatService.failure = APIError.transport(URLError(.notConnectedToInternet))
        let navigation = Navigation()
        let model = model(navigation: navigation)

        await model.delete(chat)

        #expect(navigation.closeCount == 0)
        #expect(try store.context.fetchAll(Chat.self).count == 1)
        #expect(!model.isDeleting)
    }

    @Test func theConfirmationTitleNamesTheAction() throws {
        let model = model()
        #expect(model.confirmationTitle == "")
        model.confirmation = .block(username: "bea")
        #expect(model.confirmationTitle == "Block bea?")
        model.confirmation = .deleteChat(try directChat())
        #expect(model.confirmationTitle == "Delete the chat?")
    }
}
