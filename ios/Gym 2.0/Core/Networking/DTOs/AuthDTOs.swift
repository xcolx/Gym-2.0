//
//  AuthDTOs.swift
//  Gym 2.0
//
//  Created by Colin Rüegg on 04.10.2026.
//

import Foundation

// Mirrors backend/app/schemas/auth.py

/// Tells the backend which session lifetime to use. The app is always "mobile".
enum AuthClient: String, Encodable {
    case mobile
}

struct EmailLoginRequest: Encodable {
    var client: AuthClient = .mobile
    let email: String
    let password: String
}

struct EmailSignUpRequest: Encodable {
    var client: AuthClient = .mobile
    let email: String
    let password: String
    let username: String
    let acceptedTos: Bool
    let acceptedPrivacy: Bool
    /// The language of the verification email and of the account's push notifications and emails
    var language: String = AppLanguage.code
}

struct ResendVerificationRequest: Encodable {
    let email: String
}

struct ForgotPasswordRequest: Encodable {
    let email: String
}

struct AuthResponse: Decodable {
    let success: Bool
    let message: String
}

struct VerifyEmailRequest: Encodable {
    var client: AuthClient = .mobile
    let userId: Int
    let token: String
}

/// The 6-digit code of the verification email of a signup, which CheckEmailView takes instead of the link
struct VerifyEmailCodeRequest: Encodable {
    var client: AuthClient = .mobile
    let email: String
    let code: String
}

struct VerifyEmailResponse: Decodable {
    let success: Bool
    let message: String
    /// Whether the server set a session cookie: the email of a new account was verified and the request had no valid
    /// session. Not for a confirmed email change or an email that was already verified.
    let loggedIn: Bool
}

struct ResetPasswordRequest: Encodable {
    let token: String
    let password: String
}
