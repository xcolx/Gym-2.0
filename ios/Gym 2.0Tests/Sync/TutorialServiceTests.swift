//
//  TutorialServiceTests.swift
//  Gym 2.0Tests
//
//  Created by Colin Rüegg on 21.12.2026.
//
//  Showing the welcome tutorial once per account: TutorialService with the sync against a fake backend.
//  Mirrors web/src/components/onboarding/use-tutorial.test.tsx
//

import Foundation
import SwiftData
import Testing
@testable import Gym_2_0

extension GlobalStateTests {

    @MainActor
    @Suite struct TutorialServiceTests {

        let globalState = GlobalStateSnapshot()
        let store: TestStore
        let backend = FakeBackend()
        let authService: AuthService
        let settings: UserSettings
        let sync: SyncService
        let tutorial: TutorialService

        init() throws {
            store = try TestStore()
            let api = StubURLProtocol.client(handler: backend.handle)
            let environment = AppEnvironment(context: store.context, api: api)
            authService = environment.authService
            sync = environment.syncService
            settings = UserSettings(context: store.context)
            tutorial = TutorialService(authService: authService, userSettings: settings)
            // Like the server: it stores that the user has seen it
            backend.on("PATCH", "/users/me") { [backend] request in
                if let seen = request.json?["tutorial_seen"] as? Bool { Self.serve(backend, tutorialSeen: seen) }
                return .json(#"{"success": true, "message": "Profile updated successfully."}"#)
            }
        }

        nonisolated static func serve(_ backend: FakeBackend, id: Int = 1, tutorialSeen: Bool) {
            let user = FakeBackend.userJSON
                .replacingOccurrences(of: #""id": 1"#, with: #""id": \#(id)"#)
                .replacingOccurrences(of: #""language": "en""#, with: #""language": "en", "tutorial_seen": \#(tutorialSeen)"#)
            backend.on("GET", "/users/me") { _ in .json(user) }
        }

        func login() async throws {
            try await authService.login(email: "tester@example.com", password: "test-password-1")
        }

        /// UserSettings reloads in a task after the saves of the sync, RootView then calls storeIfFinished()
        func settingsReload(until isReloaded: () -> Bool) async throws {
            for _ in 0..<200 where !isReloaded() {
                try await Task.sleep(for: .milliseconds(10))
            }
            try #require(isReloaded())
            tutorial.storeIfFinished()
        }

        var sent: [Bool] {
            backend.requests("PATCH", "/users/me").compactMap { $0.json?["tutorial_seen"] as? Bool }
        }

        @Test func isShownRightAfterTheLoginOfANewUserUntilItIsFinished() async throws {
            Self.serve(backend, tutorialSeen: false)
            #expect(!tutorial.isShown)
            try await login()
            #expect(tutorial.isShown)
            await sync.sync()
            try await settingsReload { settings.tutorialSeen == false }
            #expect(tutorial.isShown)

            tutorial.finish()

            #expect(!tutorial.isShown)
            #expect(settings.tutorialSeen == true)
            await sync.sync()
            #expect(sent == [true])
            #expect(!sync.hasUnpushedChanges)
            // The next launch
            #expect(!TutorialService(authService: authService, userSettings: settings).isShown)
        }

        @Test func isStoredAfterTheFirstSyncIfItWasFinishedBefore() async throws {
            Self.serve(backend, tutorialSeen: false)
            try await login()
            tutorial.finish()
            #expect(!tutorial.isShown)
            #expect(settings.tutorialSeen == nil)

            await sync.sync()
            try await settingsReload { settings.tutorialSeen != nil }

            #expect(settings.tutorialSeen == true)
            await sync.sync()
            #expect(sent == [true])
        }

        @Test func isNotShownToAUserWhoHasSeenItOrWithAnOlderServer() async throws {
            // The profile of an older server doesn't have the field
            try await login()
            #expect(!tutorial.isShown)

            Self.serve(backend, tutorialSeen: true)
            try await authService.refreshCurrentUser()
            #expect(!tutorial.isShown)
        }

        @Test func isNotShownIfItWasFinishedOnAnotherDeviceSinceTheLastSync() async throws {
            Self.serve(backend, tutorialSeen: false)
            try await login()
            await sync.sync()
            try await settingsReload { settings.tutorialSeen == false }

            Self.serve(backend, tutorialSeen: true)
            try await authService.refreshCurrentUser()

            #expect(settings.tutorialSeen == false)
            #expect(!tutorial.isShown)
            // Another setting doesn't take it back on the server
            settings.setBodyweight(81)
            await sync.sync()
            #expect(sent.isEmpty)
            #expect(backend.requests("PATCH", "/users/me").count == 1)
        }

        @Test func isShownToTheNextUserWhileTheDataOfTheLastOneIsStillStored() async throws {
            Self.serve(backend, tutorialSeen: true)
            try await login()
            await sync.sync()
            try await settingsReload { settings.tutorialSeen == true }
            await authService.logout()
            #expect(!tutorial.isShown)

            Self.serve(backend, id: 2, tutorialSeen: false)
            try await login()

            #expect(settings.userId == 1)
            #expect(tutorial.isShown)
        }
    }
}
