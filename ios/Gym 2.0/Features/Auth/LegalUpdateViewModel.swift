//
//  LegalUpdateViewModel.swift
//  Gym 2.0
//
//  Created by Colin Rüegg on 11.12.2026.
//

import Foundation
import Observation

/// Accepting the documents that changed since the user last accepted them
@MainActor
@Observable
final class LegalUpdateViewModel {

    @ObservationIgnored private let legal: any LegalServicing

    var acceptsTermsOfUse = false
    var acceptsPrivacyPolicy = false
    var isSaving = false
    var errorMessage: String?

    init(legal: any LegalServicing) {
        self.legal = legal
    }

    func canSubmit(_ outdated: OutdatedDocuments) -> Bool {
        (!outdated.tos || acceptsTermsOfUse) && (!outdated.privacy || acceptsPrivacyPolicy) && !isSaving
    }

    /// RootView shows the app again once the server stored it
    func accept(_ outdated: OutdatedDocuments) async {
        guard canSubmit(outdated) else { return }
        isSaving = true
        errorMessage = nil
        defer { isSaving = false }
        do {
            try await legal.accept(outdated)
        } catch {
            errorMessage = error.localizedDescription
        }
    }
}
