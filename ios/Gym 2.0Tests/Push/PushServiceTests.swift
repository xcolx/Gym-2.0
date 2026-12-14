//
//  PushServiceTests.swift
//  Gym 2.0Tests
//
//  Created by Colin Rüegg on 13.12.2026.
//
//  The push notifications: where a tapped one leads, which are shown in the foreground and the registration of the
//  device token with the backend
//

import Foundation
import Testing
@testable import Gym_2_0

@MainActor
@Suite struct PushServiceTests {

    let backend = FakeBackend()
    let token = Data([0x0a, 0xff, 0x00, 0x42])

    init() {
        backend.on("PUT", "/users/me/push-subscription") { _ in StubURLProtocol.Response(status: 204) }
    }

    func signedIn() async throws -> (PushService, AuthService) {
        let api = StubURLProtocol.client(handler: backend.handle)
        let auth = AuthService(api: api, userService: UserService(api: api))
        try await auth.login(email: "tester@example.com", password: "test-password-1")
        try #require(auth.state == .signedIn)
        return (PushService(api: api, authService: auth), auth)
    }

    func signedOut() -> PushService {
        let api = StubURLProtocol.client(handler: backend.handle)
        return PushService(api: api, authService: AuthService(api: api, userService: UserService(api: api)))
    }

    // MARK: - Routes

    @Test func aMessageOrAGroupOpensItsChat() {
        #expect(PushService.Route(userInfo: ["kind": "message", "chat_id": 4, "message_id": 90]) == .chat(id: 4))
        #expect(PushService.Route(userInfo: ["kind": "group_added", "chat_id": 5]) == .chat(id: 5))
    }

    @Test func friendRequestsOpenTheFriends() {
        #expect(PushService.Route(userInfo: ["kind": "friend_request", "user_id": 2]) == .friends)
        #expect(PushService.Route(userInfo: ["kind": "friend_accepted", "user_id": 2]) == .friends)
    }

    @Test func aFriendWorkingOutOpensHome() {
        #expect(PushService.Route(userInfo: ["kind": "friend_workout", "user_id": 2]) == .home)
    }

    @Test func theReminderToEndAWorkoutOpensIt() {
        #expect(PushService.Route(userInfo: ["kind": "workout_reminder", "workout_id": 7]) == .workout(id: 7))
        #expect(PushService.Route(userInfo: ["kind": "workout_reminder"]) == nil)
    }

    @Test func unknownNotificationsOpenNothing() {
        #expect(PushService.Route(userInfo: ["kind": "something new", "chat_id": 4]) == nil)
        #expect(PushService.Route(userInfo: ["kind": "message"]) == nil)
        #expect(PushService.Route(userInfo: [:]) == nil)
    }

    // MARK: - Foreground

    @Test func theNotificationsOfTheOpenChatArentShown() {
        let push = signedOut()
        push.chatDidOpen(4)

        #expect(push.presentation(of: .chat(id: 4)) == [])
        #expect(push.presentation(of: .chat(id: 5)) == [.banner, .list, .sound, .badge])
        #expect(push.presentation(of: .friends) == [.banner, .list, .sound, .badge])

        push.chatDidClose(4)
        #expect(push.presentation(of: .chat(id: 4)) == [.banner, .list, .sound, .badge])
    }

    @Test func closingAnotherChatKeepsTheOpenOne() {
        let push = signedOut()
        push.chatDidOpen(4)
        push.chatDidClose(5)

        #expect(push.openChatId == 4)
    }

    @Test func everyNotificationSyncsTheChats() async {
        let push = signedOut()
        let synced = AsyncStream<Void>.makeStream()
        push.onNotification = { synced.continuation.yield() }

        _ = push.presentation(of: .chat(id: 4))

        var iterator = synced.stream.makeAsyncIterator()
        #expect(await iterator.next() != nil)
    }

    // MARK: - Registration

    @Test func registersTheTokenOnce() async throws {
        let (push, _) = try await signedIn()

        await push.didRegister(deviceToken: token)
        // iOS hands it over again after every foreground
        await push.didRegister(deviceToken: token)

        let requests = backend.requests("PUT", "/users/me/push-subscription")
        #expect(requests.count == 1)
        let json = try #require(requests.first?.json)
        #expect(json["platform"] as? String == "apns")
        #expect(json["token"] as? String == "0aff0042")
        // The simulator gets its tokens from the sandbox
        #expect(json["sandbox"] as? Bool == true)
        #expect(json["timezone"] as? String == TimeZone.current.identifier)
    }

    // MARK: - APNs environment

    /// A provisioning profile: the property list inside the bytes of its signature
    private func profile(apsEnvironment: String?) -> Data {
        let entitlements = apsEnvironment.map { "<key>aps-environment</key><string>\($0)</string>" } ?? ""
        let plist = """
            <?xml version="1.0" encoding="UTF-8"?>
            <!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
            <plist version="1.0"><dict>
            <key>Name</key><string>Gym 2.0 Development</string>
            <key>Entitlements</key><dict>\(entitlements)<key>get-task-allow</key><true/></dict>
            </dict></plist>
            """
        return Data([0x30, 0x82, 0x3a, 0x00, 0x06, 0x09]) + Data(plist.utf8) + Data([0xa0, 0x82, 0x0d, 0xff])
    }

    @Test func readsTheApnsEnvironmentOfTheProfile() {
        #expect(PushService.apsEnvironment(ofProfile: profile(apsEnvironment: "development")) == "development")
        #expect(PushService.apsEnvironment(ofProfile: profile(apsEnvironment: "production")) == "production")
    }

    @Test func noProfileOrEntitlementHasNoApnsEnvironment() {
        // The App Store and TestFlight remove the profile
        #expect(PushService.apsEnvironment(ofProfile: nil) == nil)
        #expect(PushService.apsEnvironment(ofProfile: profile(apsEnvironment: nil)) == nil)
        #expect(PushService.apsEnvironment(ofProfile: Data([0x30, 0x82, 0x00])) == nil)
    }

    @Test func registersAgainAfterTheNextLogin() async throws {
        let (push, _) = try await signedIn()
        await push.didRegister(deviceToken: token)

        push.didSignOut()
        await push.didRegister(deviceToken: token)

        #expect(backend.requests("PUT", "/users/me/push-subscription").count == 2)
    }

    @Test func aNewTokenIsRegistered() async throws {
        let (push, _) = try await signedIn()
        await push.didRegister(deviceToken: token)

        await push.didRegister(deviceToken: Data([0x01]))

        let tokens = backend.requests("PUT", "/users/me/push-subscription").compactMap { $0.json?["token"] as? String }
        #expect(tokens == ["0aff0042", "01"])
    }

    @Test func triesAgainAfterAFailure() async throws {
        let (push, _) = try await signedIn()
        backend.offline = true
        await push.didRegister(deviceToken: token)

        backend.offline = false
        await push.didRegister(deviceToken: token)

        #expect(backend.requests("PUT", "/users/me/push-subscription").count == 2)
    }

    @Test func registersNothingWhileSignedOut() async throws {
        let (push, auth) = try await signedIn()
        await auth.logout()

        await push.didRegister(deviceToken: token)

        #expect(backend.requests("PUT", "/users/me/push-subscription").isEmpty)
    }
}

extension GlobalStateTests {

    /// The muted chats are kept in the UserDefaults
    @MainActor
    @Suite struct MutedChatsTests {

        let globalState = GlobalStateSnapshot()
        let store: TestStore
        let chatService = FakeChatService()

        init() throws {
            store = try TestStore()
        }

        func model() throws -> ChatInfoViewModel {
            let chat = Chat(serverId: 4, groupChat: false, createdAt: isoDate("2026-10-01T08:00:00Z"))
            store.context.insert(chat)
            try store.context.save()
            let chats = ChatRepository(context: store.context)
            return ChatInfoViewModel(chat: chat, chatService: chatService, syncService: FakeSyncService(), actions: nil, chats: chats, close: {}, open: { _ in })
        }

        @Test func areStoredAsTheirIds() {
            #expect(MutedChats.stored.ids.isEmpty)

            MutedChats.replace(with: [12, 3])
            MutedChats.set(5, muted: true)
            MutedChats.set(12, muted: false)

            #expect(UserDefaults.standard.string(forKey: MutedChats.key) == "3,5")
            #expect(MutedChats.stored.contains(5))
            #expect(!MutedChats.stored.contains(12))
            #expect(MutedChats(rawValue: "1,x,2")?.ids == [1, 2])
        }

        @Test func mutingAChatShowsItRightAway() async throws {
            let model = try model()

            await model.setMuted(true)

            #expect(chatService.muteChanges.map(\.muted) == [true])
            #expect(chatService.muteChanges.map(\.chatId) == [4])
            #expect(MutedChats.stored.contains(4))

            await model.setMuted(false)
            #expect(!MutedChats.stored.contains(4))
        }

        @Test func aRefusedChangeIsUndone() async throws {
            let model = try model()
            chatService.failure = APIError.server(status: 500, code: nil, message: "Server error")

            await model.setMuted(true)

            #expect(!MutedChats.stored.contains(4))
            #expect(model.errorMessage != nil)
        }
    }
}
