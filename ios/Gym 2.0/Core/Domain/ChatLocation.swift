//
//  ChatLocation.swift
//  Gym 2.0
//
//  Created by Colin Rüegg on 06.12.2026.
//
//  Mirrors web/src/lib/domain/location.ts
//

import Foundation

/// The position of a location message ("Current Position" in the + menu of a chat)
struct ChatLocation: Equatable, Hashable {
    let latitude: Double
    let longitude: Double

    /// The server's preview of a location message
    static let preview = "📍 Location"

    /// "47.376900, 8.541700", like the server's fallback text: six decimals are about 10 cm
    var formatted: String {
        String(format: "%.6f, %.6f", locale: Locale(identifier: "en_US_POSIX"), latitude, longitude)
    }

    /// Opens the position in the Maps app, with a pin named "Location" (like the web's link on Apple devices)
    var mapsURL: URL {
        var components = URLComponents(string: "https://maps.apple.com/")!
        components.queryItems = [
            URLQueryItem(name: "ll", value: "\(latitude),\(longitude)"),
            URLQueryItem(name: "q", value: String(localized: "Location")),
        ]
        return components.url!
    }
}

extension Message {
    /// The position of a location message, nil for the other messages. Its content is then the server's fallback text
    /// for the app versions before locations, which isn't shown.
    var location: ChatLocation? {
        guard let latitude, let longitude else { return nil }
        return ChatLocation(latitude: latitude, longitude: longitude)
    }
}

extension Chat {
    /// The position that was sent but not accepted by the server yet
    var pendingLocation: ChatLocation? {
        guard pendingLocationUUID != nil, let pendingLatitude, let pendingLongitude else { return nil }
        return ChatLocation(latitude: pendingLatitude, longitude: pendingLongitude)
    }
}
