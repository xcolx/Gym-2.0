//
//  LegalService.swift
//  Gym 2.0
//
//  Created by Colin Rüegg on 11.12.2026.
//

import Foundation
import Observation

/// The documents that were updated after the user accepted them, or that the user never accepted
struct OutdatedDocuments: Equatable {
    let tos: Bool
    let privacy: Bool

    /// Nil if the user accepted both since their last update. All times are from the server, so the clock of the
    /// device doesn't matter.
    init?(documents: LegalDocumentsDTO, user: UserDTO) {
        tos = Self.isOutdated(user.acceptedTos, updatedAt: documents.tosUpdatedAt)
        privacy = Self.isOutdated(user.acceptedPrivacy, updatedAt: documents.privacyUpdatedAt)
        if !tos && !privacy { return nil }
    }

    private static func isOutdated(_ acceptedAt: Date?, updatedAt: Date) -> Bool {
        guard let acceptedAt else { return true }
        return acceptedAt < updatedAt
    }
}

/// Knows whether the user has to accept a new version of the terms of use or the privacy policy. RootView then shows
/// only LegalUpdateView. Not stored, so the app works offline until the next check.
@MainActor
@Observable
final class LegalService {

    private var documents: LegalDocumentsDTO?
    /// The user whose documents were checked (or failed to be), `.some(nil)` if no profile was loaded then
    private var checkedUserId: Int??
    @ObservationIgnored private var isChecking = false

    @ObservationIgnored private let api: APIClient
    @ObservationIgnored private let authService: AuthService

    init(api: APIClient, authService: AuthService) {
        self.api = api
        self.authService = authService
    }

    /// What the user has to accept before using the app again, nil if there is nothing (or it isn't known yet)
    var outdatedDocuments: OutdatedDocuments? {
        guard authService.state != .signedOut, let documents, let user = authService.currentUser else { return nil }
        return OutdatedDocuments(documents: documents, user: user)
    }

    /// While the first check of the signed-in user hasn't finished (or failed). The welcome tutorial waits for it, so it
    /// doesn't show up and get replaced by LegalUpdateView a moment later.
    var isFirstCheckPending: Bool {
        authService.state == .signedIn && checkedUserId != .some(authService.currentUser?.id)
    }

    /// Called after the login and whenever the app comes to the foreground. Without a connection nothing is asked.
    func check() async {
        // At the launch the app comes to the foreground while the session is being restored, one check is enough
        guard authService.state != .signedOut, !isChecking else { return }
        isChecking = true
        defer {
            isChecking = false
            checkedUserId = .some(authService.currentUser?.id)
        }
        do {
            let newest: LegalDocumentsDTO = try await api.send(.legalDocuments)
            // Not loaded yet, or maybe accepted on another device since the profile was loaded
            if authService.currentUser.map({ OutdatedDocuments(documents: newest, user: $0) != nil }) ?? true {
                try await authService.refreshCurrentUser()
            }
            documents = newest
        } catch {
            // Offline or a server error: checked again the next time
        }
    }

    func accept(_ documents: OutdatedDocuments) async throws {
        try await authService.acceptLegalDocuments(LegalAcceptance(acceptedTos: documents.tos, acceptedPrivacy: documents.privacy))
    }
}

private extension Endpoint {
    static let legalDocuments = Endpoint(method: .get, path: "/legal")
}
