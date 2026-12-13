//
//  PlateCalculatorTests.swift
//  Gym 2.0Tests
//
//  Created by Colin Rüegg on 13.12.2026.
//
//  Mirrors web/src/lib/domain/plate-calculator.test.ts
//

import Testing
@testable import Gym_2_0

struct PlateCalculatorTests {

    /// The plates of the public Olympic sets (V10__add_plate_sets.sql)
    static let olympic = [
        Plate(color: "#E31B23", weight: 25), Plate(color: "#0066CC", weight: 20), Plate(color: "#FFD700", weight: 15),
        Plate(color: "#009E49", weight: 10), Plate(color: "#FFFFFF", weight: 5), Plate(color: "#E31B23", weight: 2.5),
        Plate(color: "#0066CC", weight: 2), Plate(color: "#FFD700", weight: 1.5), Plate(color: "#009E49", weight: 1),
        Plate(color: "#FFFFFF", weight: 0.5),
    ]

    /// The Olympic plates with `count` of each
    static func olympic(count: Int) -> [Plate] {
        olympic.map { Plate(color: $0.color, weight: $0.weight, count: count) }
    }

    private func weights(_ loading: PlateLoading) -> [Double] {
        loading.platesPerSide.map(\.weight)
    }

    private func plates(_ weights: [Double], count: Int) -> [Plate] {
        weights.map { Plate(color: "#000000", weight: $0, count: count) }
    }

    @Test func loadsTheHeaviestPlatesFirst() {
        let loading = PlateCalculator.load(100, bar: 20, plates: Self.olympic)

        #expect(weights(loading) == [25, 15])
        #expect(loading.total == 100 && loading.isExact)
        #expect(loading.platesPerSide.first?.color == "#E31B23")
    }

    @Test func usesTheFewestPlates() {
        // 2 × 20 instead of 25 + 10 + 5
        #expect(weights(PlateCalculator.load(100, bar: 20, plates: Self.olympic(count: 4).filter { $0.weight != 15 })) == [20, 20])
        // Not the heaviest plate first (4 + 1 + 1): 3 + 3 are fewer plates
        #expect(weights(PlateCalculator.load(12, bar: 0, plates: plates([4, 3, 1], count: 4))) == [3, 3])
    }

    @Test func ofEquallyFewPlatesTheHeaviestAreInside() {
        // 5 + 1 and 3 + 3 are both two plates
        #expect(weights(PlateCalculator.load(12, bar: 0, plates: plates([5, 3, 1], count: 4))) == [5, 1])
    }

    @Test func eachSideGetsHalfOfEveryPlate() {
        // One of each per side: 25 + 10 + 5 instead of 2 × 20
        #expect(weights(PlateCalculator.load(100, bar: 20, plates: Self.olympic.filter { $0.weight != 15 })) == [25, 10, 5])
        // Two 20s per side, then the 10 and the 5: 130 at most
        let limited = [Plate(color: "#000000", weight: 20, count: 4), Plate(color: "#111111", weight: 10), Plate(color: "#222222", weight: 5)]
        let loading = PlateCalculator.load(140, bar: 20, plates: limited)
        #expect(weights(loading) == [20, 20, 10, 5])
        #expect(loading.total == 130 && !loading.isExact)
        // Of three plates one is left over
        let odd = [Plate(color: "#000000", weight: 10, count: 3)]
        #expect(PlateCalculator.load(60, bar: 20, plates: odd).total == 40)
    }

    @Test func theOlympicSetLoadsUpTo185() {
        let loading = PlateCalculator.load(200, bar: 20, plates: Self.olympic)

        #expect(weights(loading) == [25, 20, 15, 10, 5, 2.5, 2, 1.5, 1, 0.5])
        #expect(loading.total == 185 && !loading.isExact)
    }

    @Test func anEmptyBarIsExact() {
        let loading = PlateCalculator.load(20, bar: 20, plates: Self.olympic)

        #expect(loading.platesPerSide.isEmpty && loading.total == 20 && loading.isExact)
    }

    @Test func aWeightBelowTheBarIsTheBar() {
        let loading = PlateCalculator.load(10, bar: 20, plates: Self.olympic)

        #expect(loading.platesPerSide.isEmpty && loading.total == 20 && !loading.isExact)
    }

    @Test func anImpossibleWeightIsTheClosest() {
        // 100.4: 100 is closer than 101
        let below = PlateCalculator.load(100.4, bar: 20, plates: Self.olympic)
        #expect(below.total == 100 && !below.isExact)
        // 100.8: 101 is closer
        let above = PlateCalculator.load(100.8, bar: 20, plates: Self.olympic)
        #expect(above.total == 101 && weights(above) == [25, 15, 0.5])
        // 100.5 is between both: the lower one
        #expect(PlateCalculator.load(100.5, bar: 20, plates: Self.olympic).total == 100)
    }

    @Test func aBarWithoutPlatesIsOnlyTheBar() {
        let loading = PlateCalculator.load(60, bar: 20, plates: [])

        #expect(loading.platesPerSide.isEmpty && loading.total == 20 && !loading.isExact)
    }

    @Test func eachWeightIsUsedOnceWithTheFirstColor() {
        let plates = [Plate(color: "#AAAAAA", weight: 10), Plate(color: "#BBBBBB", weight: 10), Plate(color: "#CCCCCC", weight: 0)]

        let loading = PlateCalculator.load(40, bar: 20, plates: plates)

        #expect(loading.platesPerSide == [Plate(color: "#AAAAAA", weight: 10)])
    }

    @Test func calculatesInPoundsWithASetStoredInKilograms() {
        // A set entered in pounds, stored in kilograms rounded to grams like on the server
        let pounds = [45.0, 25, 10, 5, 2.5].map { Plate(color: "#000000", weight: PlateSet.serverWeight(UnitSystem.imperial.kilograms(fromWeight: $0)), count: 4) }
        let bar = PlateSet.serverWeight(UnitSystem.imperial.kilograms(fromWeight: 45))

        let loading = PlateCalculator.load(225, on: (deadweight: bar, plates: pounds), unit: .imperial)

        #expect(loading.total == 225 && loading.isExact)
        #expect(weights(loading) == [45, 45])
        #expect(PlateCalculator.load(140, on: (deadweight: bar, plates: pounds), unit: .imperial).platesPerSide.map(\.weight) == [45, 2.5])
    }

    @Test func calculatesTheOlympicSetInPounds() {
        // 100 kg are 220.46 lbs, each plate is rounded to hundredths of a pound
        let loading = PlateCalculator.load(220.5, on: (deadweight: 20, plates: Self.olympic), unit: .imperial)

        #expect(!loading.isExact)
        #expect(abs(loading.total - 220.5) < 0.05)
    }

    @Test func aHugeWeightStaysFast() {
        // 20 plates of 100 each, which are 0.01 apart: the most the server takes
        let many = (0..<20).map { Plate(color: "#000000", weight: 100 - Double($0) / 100, count: 100) }
        let loading = PlateCalculator.load(99_999, bar: 20, plates: many)

        #expect(loading.total < 99_999)
        #expect(!loading.isExact)
    }

    @Test func aDuplicateIsNamedLikeADuplicatedScheme() {
        #expect(PlateSet.duplicateName(of: "Olympic Men's Barbell") == "Olympic Men's Barbell 2")
        // At most 25 characters like on the server
        #expect(PlateSet.duplicateName(of: "Olympic Women's Barbell") == "Olympic Women's Barbell 2")
        #expect(PlateSet.duplicateName(of: "A very long plate set nam") == "A very long plate set n 2")
    }
}
