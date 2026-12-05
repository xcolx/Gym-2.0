//
//  EmailLink.swift
//  Gym 2.0
//
//  Created by Colin Rüegg on 05.12.2026.
//

import Foundation

/// A link of an email that opens the app instead of the web app (Universal Link, see applinks in
/// web/src/app/.well-known/apple-app-site-association): https://gym2.app/verify-email?user_id=...&token=... and
/// https://gym2.app/reset-password?token=...
enum EmailLink: Identifiable, Hashable {
    case verifyEmail(userId: Int, token: String)
    case resetPassword(token: String)
    /// One of the pages with missing or broken parameters, e.g. cut off by the email app
    case incomplete

    var id: Self { self }

    /// Nil for every other URL
    init?(url: URL) {
        guard url.scheme == "https", let components = URLComponents(url: url, resolvingAgainstBaseURL: false) else {
            return nil
        }
        func value(_ name: String) -> String? {
            guard let value = components.queryItems?.first(where: { $0.name == name })?.value, !value.isEmpty else { return nil }
            return value
        }

        switch components.path {
        case "/verify-email":
            if let userId = value("user_id").flatMap(Int.init), let token = value("token") {
                self = .verifyEmail(userId: userId, token: token)
            } else {
                self = .incomplete
            }
        case "/reset-password":
            if let token = value("token") {
                self = .resetPassword(token: token)
            } else {
                self = .incomplete
            }
        default:
            return nil
        }
    }
}
