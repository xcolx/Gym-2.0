//
//  PlateCalculator.swift
//  Gym 2.0
//
//  Created by Colin Rüegg on 13.12.2026.
//

import Foundation

/// Which plates to load onto each side of a barbell for a weight. Each side gets at most half of every plate of the set
/// (`Plate.perSide`). If the weight can't be loaded exactly, it's the closest weight that can (the lower one of two
/// equally close), with the fewest plates, the heaviest ones preferred.
///
/// Calculated in the unit the user picked, in hundredths of it: a set entered in pounds is stored in kilograms, and
/// its 45 lbs plates should still add up to exactly 135 lbs. The web app has the same calculation
/// (web/src/lib/domain/plate-calculator.ts).
struct PlateLoading: Equatable {
    /// The plates for one side of the bar, heaviest first (innermost first)
    let platesPerSide: [Plate]
    /// The bar with the plates on both sides, in the unit of the calculation
    let total: Double
    /// Whether `total` is the requested weight
    let isExact: Bool
}

enum PlateCalculator {

    /// Until the plate sets were loaded: the public "Olympic Men's Barbell" (V10__add_plate_sets.sql), in kilograms
    static let defaultDeadweight = 20.0
    static let defaultPlates = [
        Plate(color: "#E31B23", weight: 25), Plate(color: "#0066CC", weight: 20), Plate(color: "#FFD700", weight: 15),
        Plate(color: "#009E49", weight: 10), Plate(color: "#FFFFFF", weight: 5), Plate(color: "#E31B23", weight: 2.5),
        Plate(color: "#0066CC", weight: 2), Plate(color: "#FFD700", weight: 1.5), Plate(color: "#009E49", weight: 1),
        Plate(color: "#FFFFFF", weight: 0.5),
    ]

    /// The weights are calculated in these steps of the unit
    private static let stepsPerUnit = 100.0
    /// Per side, so that a typo like 10000 doesn't calculate for long
    private static let maxUnitsPerSide = 100_000

    /// `target` and the result (also the weights of its plates) in `unit`, the deadweight and the plates of the set in
    /// kilograms
    static func load(_ target: Double, on plateSet: (deadweight: Double, plates: [Plate]), unit: UnitSystem) -> PlateLoading {
        let plates = plateSet.plates.map { Plate(color: $0.color, weight: unit.weight(fromKilograms: $0.weight), count: $0.count) }
        return load(target, bar: unit.weight(fromKilograms: plateSet.deadweight), plates: plates)
    }

    /// Everything in the same unit
    static func load(_ target: Double, bar: Double, plates: [Plate]) -> PlateLoading {
        let barSteps = steps(bar)
        // Each weight once, the first color wins
        var seen = Set<Int>()
        let usable = plates
            // The weights of the result in the steps of the calculation, e.g. 45 instead of 45.0008 lbs
            .map { (plate: Plate(color: $0.color, weight: Double(steps($0.weight)) / stepsPerUnit, count: $0.count), steps: steps($0.weight)) }
            .filter { $0.steps > 0 && seen.insert($0.steps).inserted && $0.plate.perSide > 0 }
            .sorted { $0.steps > $1.steps }

        // Twice the weight per side, so that an odd number of steps stays exact
        let wantedTwice = steps(target) - barSteps
        guard wantedTwice > 0, let heaviest = usable.first?.steps else {
            return PlateLoading(platesPerSide: [], total: bar, isExact: wantedTwice == 0)
        }

        // Every sum of plates is a multiple of the greatest common divisor of their weights
        let unitSteps = usable.map(\.steps).reduce(0, gcd)
        let plateUnits = usable.map { $0.steps / unitSteps }
        let available = zip(plateUnits, usable).reduce(0) { $0 + $1.0 * $1.1.plate.perSide }
        // Up to a plate more than half the weight, the closest sum can be above it, and at most all plates
        let limit = min((wantedTwice / 2 + heaviest) / unitSteps, available, maxUnitsPerSide)

        // The plates of a side in bundles of 1, 2, 4, ... of the same plate, which add up to any number of it up to
        // `perSide`. The lightest first, so that the heaviest are decided last and win a tie.
        var bundles: [(index: Int, copies: Int)] = []
        for index in usable.indices.reversed() {
            var left = usable[index].plate.perSide
            var copies = 1
            while left > 0 {
                let taken = min(copies, left)
                bundles.append((index, taken))
                left -= taken
                copies *= 2
            }
        }

        // fewest[n]: the fewest plates that add up to n units (Int.max if no plates do). takes[b][n]: whether the
        // fewest plates for n with the bundles up to b use bundle b.
        var fewest = [Int](repeating: .max, count: limit + 1)
        fewest[0] = 0
        var takes = [[Bool]](repeating: [], count: bundles.count)
        for (b, bundle) in bundles.enumerated() {
            var take = [Bool](repeating: false, count: limit + 1)
            let units = plateUnits[bundle.index] * bundle.copies
            if units <= limit {
                for sum in stride(from: limit, through: units, by: -1) where fewest[sum - units] != .max {
                    let count = fewest[sum - units] + bundle.copies
                    if count <= fewest[sum] {
                        fewest[sum] = count
                        take[sum] = true
                    }
                }
            }
            takes[b] = take
        }

        // The closest sum, the lower one of two equally close
        var best = 0
        for sum in 0...limit where fewest[sum] != .max {
            let distance = abs(2 * sum * unitSteps - wantedTwice)
            let bestDistance = abs(2 * best * unitSteps - wantedTwice)
            if distance < bestDistance {
                best = sum
            }
        }

        // The bundles of that sum, the last one first
        var counts = [Int](repeating: 0, count: usable.count)
        var remaining = best
        for b in bundles.indices.reversed() where remaining > 0 && takes[b][remaining] {
            counts[bundles[b].index] += bundles[b].copies
            remaining -= plateUnits[bundles[b].index] * bundles[b].copies
        }
        // Heaviest first (innermost first)
        let platesPerSide = usable.indices.flatMap { index in
            Array(repeating: usable[index].plate, count: counts[index])
        }

        let loadedSteps = barSteps + 2 * best * unitSteps
        return PlateLoading(
            platesPerSide: platesPerSide,
            total: Double(loadedSteps) / stepsPerUnit,
            isExact: loadedSteps == steps(target)
        )
    }

    private static func steps(_ weight: Double) -> Int {
        Int((weight * stepsPerUnit).rounded())
    }

    private static func gcd(_ a: Int, _ b: Int) -> Int {
        b == 0 ? a : gcd(b, a % b)
    }
}
