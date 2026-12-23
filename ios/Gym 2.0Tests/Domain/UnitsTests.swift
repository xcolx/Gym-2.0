//
//  UnitsTests.swift
//  Gym 2.0Tests
//
//  Created by Colin Rüegg on 21.10.2026.
//
//  Mirrors web/src/lib/domain/units.test.ts
//

import Foundation
import Testing
@testable import Gym_2_0

struct UnitsTests {

    @Test func convertsWeightsAndDistancesBothWays() {
        #expect(UnitSystem.metric.weight(fromKilograms: 100) == 100)
        #expect(abs(UnitSystem.imperial.weight(fromKilograms: 0.45359237) - 1) < 1e-9)
        #expect(abs(UnitSystem.imperial.kilograms(fromWeight: UnitSystem.imperial.weight(fromKilograms: 80)) - 80) < 1e-9)
        #expect(abs(UnitSystem.imperial.distance(fromMeters: 0.3048) - 1) < 1e-9)
        #expect(abs(UnitSystem.imperial.meters(fromDistance: UnitSystem.imperial.distance(fromMeters: 500)) - 500) < 1e-9)
        #expect(UnitSystem.metric.meters(fromDistance: 42) == 42)
    }

    @Test func roundsEnteredWeightsToATenthOfTheUnit() {
        #expect(UnitSystem.metric.kilograms(fromEnteredWeight: 5.111) == 5.1)
        #expect(UnitSystem.metric.kilograms(fromEnteredWeight: 62.25) == 62.3)
        #expect(UnitSystem.storedKilograms(UnitSystem.imperial.kilograms(fromEnteredWeight: 100.04)) == 45.36)
    }

    /// Up to the highest weight that can be entered, 9999.9 kg
    @Test func showsEveryStoredTenthOfAPoundAsEntered() {
        let changed = (0...220_459).filter { tenths in
            let pounds = Double(tenths) / 10
            let stored = UnitSystem.storedKilograms(UnitSystem.imperial.kilograms(fromEnteredWeight: pounds))
            return UnitSystem.number(UnitSystem.imperial.weight(fromKilograms: stored), maxDecimals: 1) != UnitSystem.number(pounds, maxDecimals: 1)
        }
        #expect(changed.isEmpty)
    }

    @Test func hasTheSymbolsOfTheUnit() {
        #expect(UnitSystem.metric.weightSymbol == "kg")
        #expect(UnitSystem.imperial.weightSymbol == "lbs")
        #expect(UnitSystem.metric.distanceSymbol == "m")
        #expect(UnitSystem.imperial.distanceSymbol == "ft")
    }

    @Test func formatsWeightsWithOneDecimal() {
        #expect(UnitSystem.metric.formatWeight(kilograms: 50) == "50.0 kg")
        #expect(UnitSystem.imperial.formatWeight(kilograms: 100) == "220.5 lbs")
    }

    @Test func formatsDistancesFrom1KmOr1MileUpwardsInKmOrMi() {
        #expect(UnitSystem.metric.formatDistance(meters: 400) == "400 m")
        #expect(UnitSystem.metric.formatDistance(meters: 1500) == "1.5 km")
        #expect(UnitSystem.imperial.formatDistance(meters: 100) == "328.1 ft")
        #expect(UnitSystem.imperial.formatDistance(meters: 1609.344) == "1 mi")
    }

    @Test func shortensVolumesWithKAndM() {
        #expect(UnitSystem.metric.formatVolume(kilograms: 999) == "999 kg")
        #expect(UnitSystem.metric.formatVolume(kilograms: 12_500) == "12.5k kg")
        #expect(UnitSystem.metric.formatVolume(kilograms: 2_500_000) == "2.50M kg")
    }

    @Test func formatsNumbersWithoutTrailingZeros() {
        #expect(UnitSystem.number(80, maxDecimals: 1) == "80")
        #expect(UnitSystem.number(80.5, maxDecimals: 1) == "80.5")
        #expect(UnitSystem.number(1.5, maxDecimals: 2) == "1.5")
        #expect(UnitSystem.number(100, maxDecimals: 0) == "100")
    }

    @Test func usesTheDecimalSeparatorOfTheLocale() {
        let germany = Locale(identifier: "de_DE")
        #expect(UnitSystem.metric.formatWeight(kilograms: 82.5, locale: germany) == "82,5 kg")
        #expect(UnitSystem.metric.formatDistance(meters: 1500, locale: germany) == "1,5 km")
        #expect(UnitSystem.metric.formatDistance(meters: 400, locale: germany) == "400 m")
        #expect(UnitSystem.metric.formatVolume(kilograms: 3_750, locale: germany) == "3,8k kg")
        #expect(UnitSystem.number(80.5, maxDecimals: 2, locale: germany) == "80,5")
        #expect(UnitSystem.number(80, maxDecimals: 2, locale: germany) == "80")
        // not grouped, input fields read it again
        #expect(UnitSystem.number(12_345.5, maxDecimals: 1, locale: germany) == "12345,5")
        // Switzerland writes a point in German too
        #expect(UnitSystem.metric.formatWeight(kilograms: 82.5, locale: Locale(identifier: "de_CH")) == "82.5 kg")
        #expect(UnitSystem.number(80.5, maxDecimals: 2, locale: UnitSystem.fileLocale) == "80.5")
    }

    @Test func writesAndReadsNumbersInArabic() {
        // Egypt uses the digits ٠-٩ and their separator, these numbers keep 0-9
        #expect(UnitSystem.number(80.5, maxDecimals: 1, locale: Locale(identifier: "ar_EG")) == "80.5")
        #expect("٨٠٫٥".latinDigits == "80.5")
        #expect("۱۲۳".latinDigits == "123")
        #expect("-80,5 kg".latinDigits == "-80,5 kg")
        // the unit stays behind its number
        #expect("80.5 kg".leftToRight(in: "ar") == "\u{2066}80.5 kg\u{2069}")
        #expect("80.5 kg".leftToRight(in: "de") == "80.5 kg")
    }

    @Test func groupsThousandsWithEitherSeparator() {
        #expect(NumberInsertView.groupThousands("999,5") == "999,5")
        #expect(NumberInsertView.groupThousands("10000,5") == "10'000,5")
        #expect(NumberInsertView.groupThousands("10000.5") == "10'000.5")
        #expect(NumberInsertView.groupThousands("1000000") == "1'000'000")
    }

    /// The web shows "0" here (web/src/lib/domain/units.ts, formatNumber), the app "-0"
    @Test func formatsSmallNegativeNumbersAsZero() {
        withKnownIssue("UnitSystem.number shows \"-0\" for small negative values like -0.04, the web client \"0\"") {
            #expect(UnitSystem.number(-0.04, maxDecimals: 1) == "0")
        }
    }

    @Test func roundsExactTiesToTheEvenDigitLikePrintf() {
        #expect(UnitSystem.number(6.25, maxDecimals: 1) == "6.2")
        #expect(UnitSystem.number(6.75, maxDecimals: 1) == "6.8")
        #expect(UnitSystem.metric.formatWeight(kilograms: 22.25) == "22.2 kg")
        #expect(UnitSystem.metric.formatVolume(kilograms: 12_250) == "12.2k kg")
        #expect(UnitSystem.metric.formatVolume(kilograms: 2.5) == "2 kg")
    }
}
