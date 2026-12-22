//
//  LegalUpdateTests.swift
//  Gym 2.0Tests
//
//  Created by Colin Rüegg on 11.12.2026.
//
//  Asking the user to accept a new version of the terms of use or the privacy policy.
//  Mirrors web/src/lib/domain/legal.test.ts and web/src/components/legal/legal-update.test.tsx
//

import Foundation
import Testing
@testable import Gym_2_0

private let newestDocuments = LegalDocumentsDTO(tosUpdatedAt: isoDate("2026-11-17T00:00:00Z"), privacyUpdatedAt: isoDate("2026-12-11T00:00:00Z"))

private func outdated(tos: String?, privacy: String?) -> OutdatedDocuments? {
    OutdatedDocuments(documents: newestDocuments, user: userDTO(acceptedTos: tos.map(isoDate), acceptedPrivacy: privacy.map(isoDate)))
}

@Suite struct OutdatedDocumentsTests {

    @Test func thereAreNoneOnceBothWereAcceptedAfterTheirUpdate() {
        #expect(outdated(tos: "2026-11-17T00:00:00Z", privacy: "2026-12-11T08:30:00Z") == nil)
    }

    @Test func namesOnlyTheDocumentThatWasUpdatedSince() {
        let documents = outdated(tos: "2026-12-01T10:00:00Z", privacy: "2026-12-01T10:00:00Z")
        #expect(documents?.tos == false)
        #expect(documents?.privacy == true)
    }

    @Test func needsBothIfNoAcceptanceIsRecorded() {
        let documents = outdated(tos: nil, privacy: nil)
        #expect(documents?.tos == true)
        #expect(documents?.privacy == true)
    }
}

/// LegalService and AuthService against a stubbed backend
@MainActor
@Suite struct LegalServiceTests {

    let backend = FakeBackend()
    let authService: AuthService
    let legalService: LegalService

    init() {
        let api = StubURLProtocol.client(handler: backend.handle)
        authService = AuthService(api: api, userService: UserService(api: api))
        legalService = LegalService(api: api, authService: authService)
        backend.on("GET", "/legal") { _ in
            .json(#"{"tos_updated_at": "2026-11-17T00:00:00+00:00", "privacy_updated_at": "2026-12-11T00:00:00+00:00"}"#)
        }
    }

    static func userJSON(acceptedTos: String, acceptedPrivacy: String) -> String {
        """
        {"id": 1, "username": "tester", "email": "tester@example.com", "profile_image_url": "", "profile_icon_url": "",
         "bodyweight": 80, "scheme_color": null, "weight_unit": 0, "distance_unit": 0, "language": "en",
         "created_at": "2026-01-01T00:00:00+00:00", "accepted_tos": "\(acceptedTos)", "accepted_privacy": "\(acceptedPrivacy)"}
        """
    }

    @Test func asksUntilTheServerStoredTheAcceptance() async throws {
        try await authService.login(email: "tester@example.com", password: "secret")
        await legalService.check()
        let outdated = try #require(legalService.outdatedDocuments)
        #expect(outdated.tos && outdated.privacy)

        backend.on("PUT", "/users/me/legal-acceptance") { _ in
            .json(Self.userJSON(acceptedTos: "2026-12-11T10:00:00.123456+00:00", acceptedPrivacy: "2026-12-11T10:00:00.123456+00:00"))
        }
        try await legalService.accept(outdated)

        let sent = try #require(backend.requests("PUT", "/users/me/legal-acceptance").first?.json)
        #expect(sent["accepted_tos"] as? Bool == true)
        #expect(sent["accepted_privacy"] as? Bool == true)
        #expect(legalService.outdatedDocuments == nil)
    }

    @Test func doesNotAskForWhatWasAcceptedOnAnotherDevice() async throws {
        try await authService.login(email: "tester@example.com", password: "secret")
        backend.on("GET", "/users/me") { _ in
            .json(Self.userJSON(acceptedTos: "2026-12-11T10:00:00+00:00", acceptedPrivacy: "2026-12-11T10:00:00+00:00"))
        }

        await legalService.check()

        #expect(legalService.outdatedDocuments == nil)
    }

    @Test func doesNotAskOffline() async throws {
        try await authService.login(email: "tester@example.com", password: "secret")
        backend.offline = true

        await legalService.check()

        #expect(legalService.outdatedDocuments == nil)
    }

    @Test func keepsTheTutorialWaitingUntilTheFirstCheck() async throws {
        #expect(!legalService.isFirstCheckPending)
        try await authService.login(email: "tester@example.com", password: "secret")
        #expect(legalService.isFirstCheckPending)

        await legalService.check()

        #expect(!legalService.isFirstCheckPending)
        #expect(legalService.outdatedDocuments != nil)
    }

    @Test func letsTheTutorialShowWhenTheCheckFailed() async throws {
        try await authService.login(email: "tester@example.com", password: "secret")
        backend.offline = true

        await legalService.check()

        #expect(!legalService.isFirstCheckPending)
    }

    @Test func doesNotCheckWhileSignedOut() async {
        await legalService.check()
        #expect(backend.paths.isEmpty)
    }

    @Test func signsUpWithTheAcceptance() async throws {
        backend.on("POST", "/auth/signup/email") { _ in .json(#"{"success": true, "message": "Check your inbox."}"#) }

        _ = try await authService.signUp(email: "a@example.com", password: "Password1", username: "anna", acceptance: LegalAcceptance(acceptedTos: true, acceptedPrivacy: true))

        let sent = try #require(backend.requests("POST", "/auth/signup/email").first?.json)
        #expect(sent["username"] as? String == "anna")
        #expect(sent["accepted_tos"] as? Bool == true)
        #expect(sent["accepted_privacy"] as? Bool == true)
    }
}

@MainActor
@Suite struct LegalUpdateViewModelTests {

    let legal = FakeLegalService()

    @Test func needsEveryOutdatedDocumentToBeAccepted() async throws {
        let model = LegalUpdateViewModel(legal: legal)
        let both = try #require(outdated(tos: nil, privacy: nil))
        #expect(!model.canSubmit(both))
        model.acceptsTermsOfUse = true
        #expect(!model.canSubmit(both))
        await model.accept(both)
        #expect(legal.accepted.isEmpty)

        model.acceptsPrivacyPolicy = true
        await model.accept(both)

        #expect(legal.accepted == [both])
        #expect(!model.isSaving)
    }

    @Test func onlyNeedsTheDocumentThatChanged() throws {
        let model = LegalUpdateViewModel(legal: legal)
        let onlyPrivacy = try #require(outdated(tos: "2026-12-01T10:00:00Z", privacy: nil))
        #expect(!model.canSubmit(onlyPrivacy))
        model.acceptsPrivacyPolicy = true
        #expect(model.canSubmit(onlyPrivacy))
    }

    @Test func showsWhyTheAcceptanceWasNotStored() async throws {
        legal.failure = serverError(500, "Try later.")
        let model = LegalUpdateViewModel(legal: legal)
        model.acceptsTermsOfUse = true
        model.acceptsPrivacyPolicy = true

        await model.accept(try #require(outdated(tos: nil, privacy: nil)))

        #expect(model.errorMessage == "Try later.")
        #expect(!model.isSaving)
    }
}
