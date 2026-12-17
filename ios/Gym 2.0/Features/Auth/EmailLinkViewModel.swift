//
//  EmailLinkViewModel.swift
//  Gym 2.0
//
//  Created by Colin Rüegg on 05.12.2026.
//

import Foundation
import Observation

/// Verifies the email or sets the new password of a link of an email (EmailLinkView)
@MainActor
@Observable
final class EmailLinkViewModel {

    let link: EmailLink
    @ObservationIgnored private let auth: any AuthServicing

    /// The new password of a password reset link
    var password = ""
    var passwordConfirmation = ""
    var isLoading = false
    var errorMessage: String?
    /// The result once the link was used
    var message: String?

    init(auth: any AuthServicing, link: EmailLink) {
        self.auth = auth
        self.link = link
        if link == .incomplete {
            errorMessage = String(localized: "This link is incomplete. Please open the link of the email again.")
        }
    }

    var isDone: Bool {
        message != nil || link == .incomplete
    }

    /// Verifies the email of a verification link right away: unlike the web page, nothing but the user opens links
    /// in the app, so no button is needed. A new account is logged in, the app opens behind the sheet.
    func verifyEmail() async {
        guard case .verifyEmail(let userId, let token) = link, message == nil, !isLoading else { return }
        isLoading = true
        errorMessage = nil
        defer { isLoading = false }
        do {
            message = try await auth.verifyEmail(userId: userId, token: token)
        } catch {
            errorMessage = error.localizedDescription
        }
    }

    // MARK: - Password reset

    var passwordHasValidLength: Bool {
        PasswordPolicy.hasValidLength(password)
    }

    var passwordHasEnoughKinds: Bool {
        PasswordPolicy.hasEnoughKinds(password)
    }

    var passwordsMatch: Bool {
        !password.isEmpty && password == passwordConfirmation
    }

    var canResetPassword: Bool {
        passwordsMatch && PasswordPolicy.problem(with: password) == nil && message == nil && !isLoading
    }

    /// Sets the new password. The server logs the account out on every device, the user logs in with it afterwards.
    func resetPassword() async {
        guard case .resetPassword(let token) = link, canResetPassword else { return }
        isLoading = true
        errorMessage = nil
        defer { isLoading = false }
        do {
            message = try await auth.resetPassword(token: token, password: password)
        } catch {
            errorMessage = error.localizedDescription
        }
    }
}
