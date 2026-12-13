//
//  AuthViewModelTests.swift
//  Gym 2.0Tests
//
//  Created by Colin Rüegg on 22.10.2026.
//
//  The login, sign up, password reset and verification hint while signed out
//

import Foundation
import Testing
@testable import Gym_2_0

@MainActor
@Suite struct AuthViewModelTests {

    let auth = FakeAuthService()
    let session: AuthViewModel

    init() {
        session = AuthViewModel(auth: auth)
    }

    // MARK: - Login

    @Test func logsInWithTheTrimmedEmail() async {
        let login = LoginViewModel(session: session)
        login.email = "  tester@example.com "
        login.password = "secret"
        #expect(login.canSubmit)

        await login.login()

        #expect(auth.logins.count == 1)
        #expect(auth.logins.first?.email == "tester@example.com")
        #expect(auth.logins.first?.password == "secret")
        #expect(!login.isLoading)
        #expect(login.errorMessage == nil)
    }

    @Test func needsAnEmailAndAPasswordToLogIn() async {
        let login = LoginViewModel(session: session)
        login.email = "   "
        login.password = "secret"
        #expect(!login.canSubmit)

        await login.login()

        #expect(auth.logins.isEmpty)
    }

    @Test func showsTheVerificationHintForAnUnverifiedEmail() async {
        auth.failure = serverError(403, code: "EmailVerificationError", "Verify your email first.")
        session.show(.login)
        let login = LoginViewModel(session: session)
        login.email = "tester@example.com "
        login.password = "secret"

        await login.login()

        #expect(session.screen == .checkEmail(email: "tester@example.com", message: "Verify your email first.", password: "secret"))
        #expect(login.errorMessage == nil)
        #expect(!login.isLoading)
    }

    @Test func showsOtherLoginErrorsOnTheLogin() async {
        auth.failure = serverError(401, "Wrong email or password.")
        let login = LoginViewModel(session: session)
        login.email = "tester@example.com"
        login.password = "wrong"

        await login.login()

        #expect(login.errorMessage == "Wrong email or password.")
        #expect(session.screen == .welcome)
        #expect(!login.isLoading)
    }

    @Test func theScreensShareTheEmail() {
        let login = LoginViewModel(session: session)
        login.email = "tester@example.com"
        session.show(.forgotPassword)

        #expect(ForgotPasswordViewModel(session: session).email == "tester@example.com")
    }

    // MARK: - Sign up

    func filledSignUp() -> SignUpViewModel {
        let signUp = SignUpViewModel(session: session)
        signUp.email = " new@example.com "
        signUp.username = "new_user"
        signUp.password = "Password1"
        signUp.passwordConfirmation = "Password1"
        signUp.acceptsTermsOfUse = true
        signUp.acceptsPrivacyPolicy = true
        return signUp
    }

    @Test func checksTheUsernameLikeTheServer() {
        let signUp = SignUpViewModel(session: session)
        #expect(signUp.usernameProblem == nil)
        signUp.username = "ab"
        #expect(signUp.usernameProblem == "Between 3 and 20 characters.")
        signUp.username = "with space"
        #expect(signUp.usernameProblem == "Username may only contain letters, numbers, \"_\", \".\" and \"-\".")
        signUp.username = "fine.name-1_"
        #expect(signUp.usernameProblem == nil)
    }

    @Test func checksThePasswordAndItsRepetition() {
        let signUp = SignUpViewModel(session: session)
        signUp.password = "short"
        #expect(signUp.passwordProblem == "At least 8 characters.")
        signUp.password = "Password1"
        signUp.passwordConfirmation = "Password2"
        #expect(signUp.passwordProblem == "The passwords don't match.")
        signUp.passwordConfirmation = "Password1"
        #expect(signUp.passwordProblem == nil)
    }

    @Test func ticksOffThePasswordRules() {
        let signUp = SignUpViewModel(session: session)
        #expect(!signUp.passwordHasValidLength && !signUp.passwordHasEnoughKinds && !signUp.passwordsMatch)
        signUp.password = "password"
        #expect(signUp.passwordHasValidLength && !signUp.passwordHasEnoughKinds)
        signUp.password = "Password"
        #expect(signUp.passwordHasEnoughKinds && !signUp.passwordsMatch)
        signUp.passwordConfirmation = "Password"
        #expect(signUp.passwordsMatch)
    }

    @Test func needsBothConsentsToSignUp() {
        let signUp = filledSignUp()
        #expect(signUp.canSubmit)
        signUp.acceptsPrivacyPolicy = false
        #expect(!signUp.canSubmit)
        signUp.acceptsPrivacyPolicy = true
        signUp.acceptsTermsOfUse = false
        #expect(!signUp.canSubmit)
    }

    @Test func showsTheVerificationHintAfterSigningUp() async {
        let signUp = filledSignUp()

        await signUp.signUp()

        #expect(auth.signUps.first?.email == "new@example.com")
        #expect(auth.signUps.first?.username == "new_user")
        #expect(auth.signUps.first?.acceptance == LegalAcceptance(acceptedTos: true, acceptedPrivacy: true))
        #expect(session.email == "new@example.com")
        #expect(session.screen == .checkEmail(email: "new@example.com", message: "Account created.", password: signUp.password))
    }

    @Test func staysOnTheSignUpWhenItFails() async {
        auth.failure = serverError(409, "The username is taken.")
        session.show(.signUp)
        let signUp = filledSignUp()

        await signUp.signUp()

        #expect(signUp.errorMessage == "The username is taken.")
        #expect(session.screen == .signUp)
        #expect(!signUp.isLoading)
    }

    // MARK: - Password reset and verification

    @Test func sendsTheResetLink() async {
        let forgot = ForgotPasswordViewModel(session: session)
        forgot.email = " tester@example.com"

        await forgot.sendResetLink()

        #expect(auth.resetEmails == ["tester@example.com"])
        #expect(forgot.message == "Check your emails.")
        #expect(forgot.errorMessage == nil)
    }

    @Test func showsWhyTheResetLinkWasNotSent() async {
        auth.failure = APIError.transport(URLError(.notConnectedToInternet))
        let forgot = ForgotPasswordViewModel(session: session)
        forgot.email = "tester@example.com"

        await forgot.sendResetLink()

        #expect(forgot.message == nil)
        #expect(forgot.errorMessage == "Could not reach the server. Please check your internet connection.")
    }

    @Test func resendsTheVerificationEmailToTheNewAccount() async {
        let check = CheckEmailViewModel(auth: auth, email: "new@example.com", message: "Account created.", password: "secret")

        await check.resend()

        #expect(auth.resentTo == ["new@example.com"])
        #expect(check.resendMessage == "Email sent.")
        #expect(!check.isLoading)
    }

    // MARK: - Code of the verification email

    @Test func keepsOnlyTheDigitsOfTheCodeAndSendsItOnceComplete() async {
        let check = CheckEmailViewModel(auth: auth, email: "new@example.com", message: "", password: "secret")

        #expect(!check.setCode("12 3"))
        #expect(check.setCode("12 3-45a67"))
        #expect(check.code == "123456")
        // Already complete: not sent again by an edit that keeps all digits
        #expect(!check.setCode("123456"))

        await check.verifyCode()

        #expect(auth.codeVerifications.map(\.email) == ["new@example.com"])
        #expect(auth.codeVerifications.map(\.code) == ["123456"])
        #expect(check.codeResult == .success("Email verified."))
        #expect(!check.canVerifyCode)
    }

    @Test func showsAWrongCodeUntilItIsChanged() async {
        let check = CheckEmailViewModel(auth: auth, email: "new@example.com", message: "", password: "secret")
        auth.failure = APIError.unauthorized(message: "This code is invalid.")

        check.setCode("111111")
        await check.verifyCode()
        #expect(check.codeResult == .error(APIError.unauthorized(message: "This code is invalid.").localizedDescription))

        #expect(!check.setCode("11111"))
        #expect(check.codeResult == nil)
        auth.failure = nil
        #expect(check.setCode("111112"))
        await check.verifyCode()

        #expect(auth.codeVerifications.map(\.code) == ["111111", "111112"])
        #expect(check.codeResult == .success("Email verified."))
    }

    @Test func doesNotSendAnIncompleteCode() async {
        let check = CheckEmailViewModel(auth: auth, email: "new@example.com", message: "", password: "secret")

        check.setCode("12345")
        await check.verifyCode()

        #expect(auth.codeVerifications.isEmpty)
    }

    // MARK: - Logging in once verified

    @Test func logsInByItselfOnceTheEmailIsVerified() async {
        let start = Date.now
        let check = CheckEmailViewModel(auth: auth, email: "new@example.com", message: "", password: "secret", now: start)
        auth.failure = serverError(403, code: "EmailVerificationError", "Verify your email first.")

        // Not right after the hint was shown
        await check.loginIfVerified(now: start.addingTimeInterval(1))
        #expect(auth.logins.isEmpty)

        await check.loginIfVerified(now: start.addingTimeInterval(30))
        auth.failure = nil
        // Too soon after the last try, e.g. the app opened again right away
        await check.loginIfVerified(now: start.addingTimeInterval(32))
        await check.loginIfVerified(now: start.addingTimeInterval(60))
        // Logged in, nothing more to try
        await check.loginIfVerified(now: start.addingTimeInterval(90))

        #expect(auth.logins.map(\.email) == ["new@example.com", "new@example.com"])
        #expect(auth.logins.last?.password == "secret")
    }

    @Test func keepsTryingWhileOffline() async {
        let start = Date.now
        let check = CheckEmailViewModel(auth: auth, email: "new@example.com", message: "", password: "secret", now: start)
        auth.failure = APIError.transport(URLError(.notConnectedToInternet))

        await check.loginIfVerified(now: start.addingTimeInterval(30))
        await check.loginIfVerified(now: start.addingTimeInterval(60))

        #expect(auth.logins.count == 2)
    }

    @Test func stopsLoggingInAfterAWrongPassword() async {
        let start = Date.now
        let check = CheckEmailViewModel(auth: auth, email: "taken@example.com", message: "", password: "secret", now: start)
        auth.failure = APIError.unauthorized(message: "Invalid email or password.")

        await check.loginIfVerified(now: start.addingTimeInterval(30))
        await check.loginIfVerified(now: start.addingTimeInterval(60))

        #expect(auth.logins.count == 1)
    }

    // MARK: - Links of the emails

    @Test func readsTheLinksOfTheEmails() {
        #expect(EmailLink(url: URL(string: "https://gym2.app/verify-email?user_id=42&token=a%2Bb")!) == .verifyEmail(userId: 42, token: "a+b"))
        #expect(EmailLink(url: URL(string: "https://gym2.app/reset-password?token=abc")!) == .resetPassword(token: "abc"))
        #expect(EmailLink(url: URL(string: "https://gym2.app/verify-email?token=abc")!) == .incomplete)
        #expect(EmailLink(url: URL(string: "https://gym2.app/reset-password?token=")!) == .incomplete)
        #expect(EmailLink(url: URL(string: "https://gym2.app/tos")!) == nil)
        #expect(EmailLink(url: URL(string: "http://gym2.app/verify-email?user_id=42&token=abc")!) == nil)
    }

    @Test func verifiesTheEmailOfTheLink() async {
        let link = EmailLinkViewModel(auth: auth, link: .verifyEmail(userId: 42, token: "abc"))

        await link.verifyEmail()
        await link.verifyEmail()

        #expect(auth.verifications.map(\.userId) == [42])
        #expect(auth.verifications.first?.token == "abc")
        #expect(link.message == "Email verified.")
        #expect(link.isDone)
    }

    @Test func showsWhyTheEmailWasNotVerified() async {
        auth.failure = serverError(403, code: "EmailVerificationError", "This verification link has expired.")
        let link = EmailLinkViewModel(auth: auth, link: .verifyEmail(userId: 42, token: "abc"))

        await link.verifyEmail()

        #expect(link.errorMessage == "This verification link has expired.")
        #expect(!link.isDone)
    }

    @Test func explainsAnIncompleteLink() {
        let link = EmailLinkViewModel(auth: auth, link: .incomplete)

        #expect(link.errorMessage == "This link is incomplete. Please open the link of the email again.")
        #expect(link.isDone)
    }

    @Test func setsTheNewPasswordOfTheLink() async {
        let link = EmailLinkViewModel(auth: auth, link: .resetPassword(token: "abc"))
        link.password = "New-Passw0rd"
        #expect(!link.canResetPassword)
        link.passwordConfirmation = "New-Passw0rd"
        #expect(link.canResetPassword)

        await link.resetPassword()

        #expect(auth.passwordResets.first?.token == "abc")
        #expect(auth.passwordResets.first?.password == "New-Passw0rd")
        #expect(link.message == "Your password has been changed.")
        #expect(!link.canResetPassword)
    }

    @Test func needsAValidNewPassword() async {
        let link = EmailLinkViewModel(auth: auth, link: .resetPassword(token: "abc"))
        link.password = "short"
        link.passwordConfirmation = "short"

        await link.resetPassword()

        #expect(!link.canResetPassword)
        #expect(auth.passwordResets.isEmpty)
    }
}
