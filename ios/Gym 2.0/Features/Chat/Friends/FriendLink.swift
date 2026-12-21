//
//  FriendLink.swift
//  Gym 2.0
//
//  Created by Colin Rüegg on 06.12.2026.
//

import Foundation
import Observation

/// The link of a user's QR code: the friends with the search for the username, so whoever opens or scans it finds the
/// user ready to add (https://gym2.app/chat/friends?search=<username>). It opens the app instead of the web app if it
/// is installed (Universal Link, see applinks in web/src/app/.well-known/apple-app-site-association), the web app
/// handles it the same way (web/src/lib/domain/friend-link.ts). Links already shared must keep working: don't change
/// the path or the parameter.
enum FriendLink {

    private static let host = "gym2.app"
    private static let path = "/chat/friends"
    private static let searchParameter = "search"

    static func url(username: String) -> URL {
        var components = URLComponents()
        components.scheme = "https"
        components.host = host
        components.path = path
        components.queryItems = [URLQueryItem(name: searchParameter, value: username)]
        return components.url!
    }

    /// The username of a friend link, nil for every other URL
    static func username(of url: URL) -> String? {
        guard url.scheme == "https", url.host() == host,
              let components = URLComponents(url: url, resolvingAgainstBaseURL: false),
              components.path == path || components.path == path + "/"
        else { return nil }
        let username = components.queryItems?.first(where: { $0.name == searchParameter })?.value?
            .trimmingCharacters(in: .whitespaces)
        guard let username, !username.isEmpty else { return nil }
        return username
    }

    /// The username of a scanned QR code, nil if it isn't a friend link
    static func username(ofScanned text: String) -> String? {
        URL(string: text.trimmingCharacters(in: .whitespacesAndNewlines)).flatMap(username(of:))
    }

    /// The text of "Share" and "Copy link" on the screen with the own QR code
    static func inviteText(username: String) -> String {
        String(localized: "\(username) wants to add you as a friend on Gym 2.0. Open this link to find them and send a friend request: \(url(username: username).absoluteString)")
    }
}

/// The username of the friend link the app was opened with (RootView), until the chat tab opened the friends with it.
/// Kept while signed out, so the friends open after the login.
@MainActor
@Observable
final class OpenedFriendLink {
    var username: String?
}
