//
//  LegalUpdateView.swift
//  Gym 2.0
//
//  Created by Colin Rüegg on 11.12.2026.
//

import SwiftUI

/// Shown instead of the app until the user accepts the documents that changed since they were last accepted. The only
/// other way out is logging out, which warns about changes that aren't uploaded yet like the one of the settings.
struct LegalUpdateView: View {

    let outdated: OutdatedDocuments

    @Environment(LegalService.self) private var legalService

    var body: some View {
        AccountServicesReader { services in
            LegalUpdateContentView(
                outdated: outdated,
                model: LegalUpdateViewModel(legal: legalService),
                account: AccountSectionViewModel(services: services)
            )
        }
    }
}

private struct LegalUpdateContentView: View {

    let outdated: OutdatedDocuments
    @State private var model: LegalUpdateViewModel
    @State private var account: AccountSectionViewModel
    @Environment(UserSettings.self) private var userSettings

    // The view models are created once, later ones of the parent's body are discarded
    init(outdated: OutdatedDocuments, model: LegalUpdateViewModel, account: AccountSectionViewModel) {
        self.outdated = outdated
        _model = State(initialValue: model)
        _account = State(initialValue: account)
    }

    var body: some View {
        @Bindable var model = model
        @Bindable var account = account
        AuthPage(systemImage: "checkmark.shield", title: "Updated terms", subtitle: "Please read and accept the current version to keep using Gym 2.0.") {
            if outdated.tos {
                AuthCheckbox(isOn: $model.acceptsTermsOfUse) {
                    // Literals, since Markdown links are only parsed in string literals
                    Text("I accept the [Terms of Use](https://gym2.app/tos)")
                }
            }
            if outdated.privacy {
                AuthCheckbox(isOn: $model.acceptsPrivacyPolicy) {
                    Text("I accept the [Privacy Policy](https://gym2.app/privacy)")
                }
            }

            if let errorMessage = model.errorMessage {
                AuthMessage(text: errorMessage, style: .error)
            }
        } bottom: {
            Button {
                Task { await model.accept(outdated) }
            } label: {
                AuthButtonLabel(title: "Accept and continue", isLoading: model.isSaving)
            }
            .buttonStyle(PrimaryButtonStyle())
            .disabled(!model.canSubmit(outdated) || account.isLoggingOut)

            Button("Log out") { logout(force: false) }
                .font(.subheadline.weight(.semibold))
                .disabled(model.isSaving || account.isLoggingOut)
        }
        .tint(userSettings.appColor)
        .alert("Not everything is uploaded", isPresented: $account.showsUnpushedChanges) {
            Button("Try again") { logout(force: false) }
            Button("Log out anyway", role: .destructive) { logout(force: true) }
            Button("Cancel", role: .cancel) {}
        } message: {
            Text(UnpushedChanges.message)
        }
    }

    private func logout(force: Bool) {
        Task { await account.logout(force: force) }
    }
}
