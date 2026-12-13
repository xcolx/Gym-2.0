//
//  PlateSet+Helpers.swift
//  Gym 2.0
//
//  Created by Colin Rüegg on 13.12.2026.
//

import Foundation
import SwiftData

/// One plate of a plate set: its color as a hex code like "#E31B23", its weight in kilograms and how many there are
/// for both sides of the bar together
struct Plate: Hashable, Identifiable {
    var color: String
    var weight: Double
    var count: Int = Plate.defaultCount

    var id: Double { weight }

    /// One for each side, also the count of the public sets and of a new plate
    static let defaultCount = 2
    /// The server takes 2 to 100 of every plate
    static let countRange = 2...100

    /// How many of it can go on each side of the bar
    var perSide: Int {
        count / 2
    }
}

extension PlateSet {

    /// The server takes at most this many different plates per set, each weight once
    static let maxPlates = 20
    /// The server takes up to 200 kg for the bar and up to 100 kg per plate
    static let deadweightRange = 0.0...200.0
    static let plateWeightRange = 0.001...100.0
    /// The server takes names of up to 25 characters
    static let maxNameLength = 25
    /// The server takes at most 20 own sets per user
    static let maxOwnSets = 20

    /// Heaviest first
    var plates: [Plate] {
        get {
            zip(plateColors, plateWeights).enumerated().map { index, plate in
                let count = index < plateCounts.count ? plateCounts[index] : Plate.defaultCount
                return Plate(color: plate.0, weight: plate.1, count: count)
            }
        }
        set {
            let sorted = newValue.sorted { $0.weight > $1.weight }
            plateColors = sorted.map(\.color)
            plateWeights = sorted.map(\.weight)
            plateCounts = sorted.map(\.count)
        }
    }

    /// The name of a duplicate, like a duplicated workout scheme: "Olympic Men's Barbell 2", shortened to the length
    /// the server takes
    static func duplicateName(of name: String) -> String {
        let suffix = " 2"
        let base = name.trimmingCharacters(in: .whitespacesAndNewlines)
        return String(base.prefix(PlateSet.maxNameLength - suffix.count)).trimmingCharacters(in: .whitespaces) + suffix
    }

    /// Rounded to grams like on the server, so that a weight entered in pounds converts back to the same value
    static func serverWeight(_ kilograms: Double) -> Double {
        (kilograms * 1000).rounded() / 1000
    }

    /// Changed by the user: an own set that is on the server is updated with the next sync
    func noteChange() {
        if syncState == .synced {
            syncState = .updated
        }
    }

    /// The order of the lists: the public sets first, then the own ones in the order they were created
    static func sorted(_ sets: [PlateSet]) -> [PlateSet] {
        sets.filter { !$0.isDeleted && $0.modelContext != nil }.sorted { first, second in
            if first.isPublic != second.isPublic { return first.isPublic }
            switch (first.serverId, second.serverId) {
            case let (a?, b?): return a < b
            case (.some, nil): return true
            case (nil, .some): return false
            case (nil, nil): return first.createdAt < second.createdAt
            }
        }
    }

    /// The selected set, or the default if none is selected (or it was deleted): the first public set
    static func current(in sets: [PlateSet], selected: PersistentIdentifier?) -> PlateSet? {
        let sorted = sorted(sets)
        return sorted.first { $0.persistentModelID == selected } ?? sorted.first
    }
}
