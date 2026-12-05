//
//  EmailLinkView.swift
//  Gym 2.0
//
//  Created by Colin Rüegg on 05.12.2026.
//

import SwiftUI

/// The sheet of a link of an email that opened the app (EmailLink), signed in or not: verifies the email or sets a new
/// password, like the pages /verify-email and /reset-password of the web app.
struct EmailLinkView: View {

    @State private var model: EmailLinkViewModel
    @Environment(\.dismiss) private var dismiss
    @Environment(UserSettings.self) private var userSettings

    init(model: EmailLinkViewModel) {
        _model = State(initialValue: model)
    }

    var body: some View {
        NavigationStack {
            Group {
                switch model.link {
                case .verifyEmail, .incomplete:
                    VerifyEmailContent(model: model, done: { dismiss() })
                case .resetPassword:
                    ResetPasswordContent(model: model, done: { dismiss() })
                }
            }
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Close") { dismiss() }
                }
            }
        }
        .tint(userSettings.appColor)
        .interactiveDismissDisabled(model.isLoading)
    }
}

private struct VerifyEmailContent: View {

    let model: EmailLinkViewModel
    let done: () -> Void

    var body: some View {
        AuthPage(systemImage: "envelope.badge", title: "Verify your email", subtitle: "Confirming that this email address is yours.") {
            if model.isLoading {
                ProgressView()
                    .frame(maxWidth: .infinity)
            }
            if let errorMessage = model.errorMessage {
                AuthMessage(text: errorMessage, style: .error)
            } else if let message = model.message {
                AuthMessage(text: message, style: .success)
            }
        } bottom: {
            Button(action: done) {
                AuthButtonLabel(title: "Done", isLoading: false)
            }
            .buttonStyle(PrimaryButtonStyle())
            .disabled(model.isLoading)
        }
        .task { await model.verifyEmail() }
    }
}

private struct ResetPasswordContent: View {

    private enum Field { case password, passwordConfirmation }

    @Bindable var model: EmailLinkViewModel
    @FocusState private var focusedField: Field?
    let done: () -> Void

    var body: some View {
        AuthPage(systemImage: "key", title: "Set a new password", subtitle: "You'll be logged out on all devices and log in with the new password.") {
            if let message = model.message {
                AuthMessage(text: message, style: .success)
            } else {
                AuthTextField(systemImage: "lock", placeholder: "New password", text: $model.password, kind: .newPassword)
                    .focused($focusedField, equals: .password)
                    .submitLabel(.next)
                    .onSubmit { focusedField = .passwordConfirmation }
                AuthTextField(systemImage: "lock.rotation", placeholder: "Repeat new password", text: $model.passwordConfirmation, kind: .newPassword)
                    .focused($focusedField, equals: .passwordConfirmation)
                    .submitLabel(.done)
                    .onSubmit(resetPassword)

                VStack(alignment: .leading, spacing: 6) {
                    PasswordRule(title: "8 to 50 characters", isMet: model.passwordHasValidLength)
                    PasswordRule(title: "Two of: lowercase, uppercase, digits, symbols", isMet: model.passwordHasEnoughKinds)
                    PasswordRule(title: "Passwords match", isMet: model.passwordsMatch)
                }
                .padding(.horizontal, 4)
                .padding(.bottom, 8)

                if let errorMessage = model.errorMessage {
                    AuthMessage(text: errorMessage, style: .error)
                }
            }
        } bottom: {
            if model.message != nil {
                Button(action: done) {
                    AuthButtonLabel(title: "Done", isLoading: false)
                }
                .buttonStyle(PrimaryButtonStyle())
            } else {
                Button(action: resetPassword) {
                    AuthButtonLabel(title: "Set new password", isLoading: model.isLoading)
                }
                .buttonStyle(PrimaryButtonStyle())
                .disabled(!model.canResetPassword)
            }
        }
    }

    private func resetPassword() {
        Task { await model.resetPassword() }
    }
}
