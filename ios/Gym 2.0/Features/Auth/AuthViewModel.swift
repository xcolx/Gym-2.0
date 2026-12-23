//
//  AuthViewModel.swift
//  Gym 2.0
//
//  Created by Colin Rüegg on 22.10.2026.
//

import Foundation
import Observation

/// The screen shown while signed out and the email, which the screens share
@MainActor
@Observable
final class AuthViewModel {

    enum Screen: Hashable {
        /// The start, from which the others are opened
        case welcome
        case login
        case signUp
        case forgotPassword
        /// After creating an account or logging in with an email that isn't verified yet. The password logs in once the
        /// email is verified.
        case checkEmail(email: String, message: String, password: String)
    }

    @ObservationIgnored let auth: any AuthServicing

    var screen: Screen = .welcome
    var email = ""

    init(auth: any AuthServicing) {
        self.auth = auth
    }

    var trimmedEmail: String {
        email.trimmingCharacters(in: .whitespaces)
    }

    func show(_ screen: Screen) {
        self.screen = screen
    }

    /// Shows the hint to verify the email of the new account
    func didSignUp(message: String, password: String) {
        screen = .checkEmail(email: email, message: message, password: password)
    }
}

// MARK: - Login

@MainActor
@Observable
final class LoginViewModel {

    let session: AuthViewModel

    var password = ""
    var isLoading = false
    var errorMessage: String?

    init(session: AuthViewModel) {
        self.session = session
    }

    var email: String {
        get { session.email }
        set { session.email = newValue }
    }

    var canSubmit: Bool {
        !session.trimmedEmail.isEmpty && !password.isEmpty && !isLoading
    }

    func login() async {
        guard canSubmit else { return }
        isLoading = true
        errorMessage = nil
        defer { isLoading = false }
        do {
            try await session.auth.login(email: session.trimmedEmail, password: password)
        } catch {
            // The verification hint offers to send the email again
            if case .server(_, "EmailVerificationError"?, _) = error as? APIError {
                session.show(.checkEmail(email: session.trimmedEmail, message: error.localizedDescription, password: password))
            } else {
                errorMessage = error.localizedDescription
            }
        }
    }
}

// MARK: - Sign up

@MainActor
@Observable
final class SignUpViewModel {

    let session: AuthViewModel

    var username = ""
    var password = ""
    var passwordConfirmation = ""
    var acceptsTermsOfUse = false
    var acceptsPrivacyPolicy = false
    var isLoading = false
    var errorMessage: String?

    init(session: AuthViewModel) {
        self.session = session
    }

    var email: String {
        get { session.email }
        set { session.email = newValue }
    }

    // Same rules as the backend (backend/app/schemas/fields.py and auth.py)
    var usernameProblem: String? {
        if username.isEmpty { return nil }
        if !(3...20).contains(username.count) { return String(localized: "Between 3 and 20 characters.") }
        if username.contains(where: { !($0.isASCII && ($0.isLetter || $0.isNumber || "_.-".contains($0))) }) {
            return String(localized: "Username may only contain letters, numbers, \"_\", \".\" and \"-\".")
        }
        return nil
    }

    var passwordHasValidLength: Bool {
        PasswordPolicy.hasValidLength(password)
    }

    var passwordHasEnoughKinds: Bool {
        PasswordPolicy.hasEnoughKinds(password)
    }

    var passwordsMatch: Bool {
        !password.isEmpty && password == passwordConfirmation
    }

    var passwordProblem: String? {
        if password.isEmpty { return nil }
        if let problem = PasswordPolicy.problem(with: password) { return problem }
        if !passwordConfirmation.isEmpty && passwordConfirmation != password { return String(localized: "The passwords don't match.") }
        return nil
    }

    var canSubmit: Bool {
        !session.trimmedEmail.isEmpty && !username.isEmpty && !password.isEmpty
            && password == passwordConfirmation && usernameProblem == nil && passwordProblem == nil && acceptsTermsOfUse && acceptsPrivacyPolicy && !isLoading
    }

    /// Creates the account, then shows the hint to verify the email
    func signUp() async {
        guard canSubmit else { return }
        isLoading = true
        errorMessage = nil
        defer { isLoading = false }
        do {
            session.email = session.trimmedEmail
            let acceptance = LegalAcceptance(acceptedTos: acceptsTermsOfUse, acceptedPrivacy: acceptsPrivacyPolicy)
            let message = try await session.auth.signUp(email: session.email, password: password, username: username, acceptance: acceptance)
            session.didSignUp(message: message, password: password)
        } catch {
            errorMessage = error.localizedDescription
        }
    }
}

// MARK: - Forgot password

/// Sends the link to the password reset page. The message is the same whether or not an account exists.
@MainActor
@Observable
final class ForgotPasswordViewModel {

    let session: AuthViewModel

    var isLoading = false
    var errorMessage: String?
    var message: String?

    init(session: AuthViewModel) {
        self.session = session
    }

    var email: String {
        get { session.email }
        set { session.email = newValue }
    }

    var canSubmit: Bool {
        !session.trimmedEmail.isEmpty && !isLoading
    }

    func sendResetLink() async {
        guard canSubmit else { return }
        isLoading = true
        errorMessage = nil
        message = nil
        defer { isLoading = false }
        do {
            message = try await session.auth.forgotPassword(email: session.trimmedEmail)
        } catch {
            errorMessage = error.localizedDescription
        }
    }
}

// MARK: - Check email

/// The account can only be used once the email is verified with the link the server sent, or with the 6-digit code of
/// the same email, which CheckEmailView takes. Logs in by itself once it is, with the password of the sign up or login.
@MainActor
@Observable
final class CheckEmailViewModel {

    /// How often CheckEmailView tries to log in while it is shown
    static let loginInterval: Duration = .seconds(30)
    /// The least time between two tries, also when the app is opened again (the login allows 5 a minute)
    static let minimumLoginGap: TimeInterval = 5
    /// The digits of the code of the verification email (EMAIL_VERIFY_CODE_LENGTH in backend/app/core/security.py)
    static let codeLength = 6

    enum CodeResult: Equatable {
        case error(String)
        case success(String)
    }

    @ObservationIgnored private let auth: any AuthServicing
    let email: String
    let message: String
    @ObservationIgnored private let password: String

    var isLoading = false
    var resendMessage: String?

    /// The digits typed or pasted so far, see `setCode(_:)`
    private(set) var code = ""
    private(set) var isVerifyingCode = false
    private(set) var codeResult: CodeResult?

    @ObservationIgnored private var isLoggingIn = false
    @ObservationIgnored private var stopsLoggingIn = false
    @ObservationIgnored private var lastLoginAttempt: Date

    init(auth: any AuthServicing, email: String, message: String, password: String, now: Date = .now) {
        self.auth = auth
        self.email = email
        self.message = message
        self.password = password
        lastLoginAttempt = now
    }

    /// Logs in once the email is verified, e.g. with the link on another device: called when the app is opened again
    /// and every `loginInterval` (useLoginWhenVerified in the web app). The login switches to the app. Stops for good
    /// after a wrong password, e.g. when the email already had an account, so its failed logins don't add up.
    func loginIfVerified(now: Date = .now) async {
        guard !stopsLoggingIn, !isLoggingIn, now.timeIntervalSince(lastLoginAttempt) >= Self.minimumLoginGap else { return }
        isLoggingIn = true
        lastLoginAttempt = now
        defer { isLoggingIn = false }
        do {
            try await auth.login(email: email, password: password)
            stopsLoggingIn = true
        } catch APIError.server(_, "EmailVerificationError"?, _) {
            // Not verified yet
        } catch APIError.unauthorized {
            stopsLoggingIn = true
        } catch APIError.server(let status, _, _) where status < 500 {
            stopsLoggingIn = true
        } catch {
            // Offline, rate limited or a server error: tried again later
        }
    }

    var isCodeVerified: Bool {
        if case .success = codeResult { true } else { false }
    }

    var canVerifyCode: Bool {
        code.count == Self.codeLength && !isVerifyingCode && !isCodeVerified
    }

    /// Keeps the digits of a typed or pasted code, e.g. "123 456" or "123-456". Returns whether all of them are there
    /// now, so the view sends it right away (useVerifyEmailCode in the web app).
    @discardableResult
    func setCode(_ text: String) -> Bool {
        let digits = String(text.latinDigits.filter(\.isASCII).filter(\.isNumber).prefix(Self.codeLength))
        let wasComplete = code.count == Self.codeLength
        if digits != code, case .error = codeResult {
            codeResult = nil
        }
        code = digits
        return !wasComplete && canVerifyCode
    }

    /// Verifies the email with the code. A new account is logged in by the server, which switches to the app,
    /// otherwise the message is shown.
    func verifyCode() async {
        guard canVerifyCode else { return }
        isVerifyingCode = true
        codeResult = nil
        defer { isVerifyingCode = false }
        do {
            let message = try await auth.verifyEmailCode(email: email, code: code)
            codeResult = .success(message)
        } catch {
            codeResult = .error(error.localizedDescription)
        }
    }

    func resend() async {
        isLoading = true
        defer { isLoading = false }
        do {
            resendMessage = try await auth.resendVerificationEmail(to: email)
        } catch {
            resendMessage = error.localizedDescription
        }
    }
}
