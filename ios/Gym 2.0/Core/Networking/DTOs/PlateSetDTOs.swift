//
//  PlateSetDTOs.swift
//  Gym 2.0
//
//  Created by Colin Rüegg on 13.12.2026.
//

import Foundation

// Mirrors backend/app/schemas/plate_sets.py

// MARK: - Responses

/// A barbell of the plate calculator with the plates that can be loaded onto it
struct PlateSetDTO: Decodable, Identifiable, Equatable {
    let id: Int
    /// The UUID sent when creating it, nil for the public sets. Used to match a create whose response was lost.
    let clientUuid: UUID?
    let name: String
    /// The weight of the empty bar, in kilograms.
    let deadweight: Double
    /// Heaviest first.
    let plates: [PlateDTO]
    /// Shown to every user and can't be changed.
    let `public`: Bool
}

struct PlateDTO: Codable, Equatable {
    /// Hex code, e.g. "#E31B23".
    let color: String
    /// In kilograms.
    let weight: Double
    /// How many there are, for both sides together, 2 to 100. Nil (2) from a server that doesn't send it.
    let count: Int?
}

/// The public sets first, then the user's own. Always the complete list, there is no delta.
struct PlateSetListDTO: Decodable {
    let plateSets: [PlateSetDTO]
}

// MARK: - Requests

/// The complete set: created with POST, replaced with PUT. Weights in kilograms.
struct PlateSetRequest: Encodable, Equatable {
    /// Only sent when creating it, so that a create sent again returns the existing set.
    var clientUuid: UUID?
    let name: String
    let deadweight: Double
    let plates: [PlateDTO]
}
