//
//  Units.swift
//  Gym 2.0
//
//  Created by Colin Rüegg on 13.10.2026.
//

import Foundation

// The backend and SwiftData always store kilograms and meters. These convert to and from the unit the user picked,
// right before a value is shown or after it was entered.
extension UnitSystem {

    static let kilogramsPerPound = 0.45359237
    static let metersPerFoot = 0.3048
    static let feetPerMile = 5280.0

    var weightSymbol: String {
        self == .metric ? "kg" : "lbs"
    }

    var distanceSymbol: String {
        self == .metric ? "m" : "ft"
    }

    func weight(fromKilograms kilograms: Double) -> Double {
        self == .metric ? kilograms : kilograms / Self.kilogramsPerPound
    }

    func kilograms(fromWeight weight: Double) -> Double {
        self == .metric ? weight : weight * Self.kilogramsPerPound
    }

    /// For a weight the user typed: rounded to a tenth of the unit, which is what the fields show afterwards
    func kilograms(fromEnteredWeight weight: Double) -> Double {
        kilograms(fromWeight: (weight * 10).rounded() / 10)
    }

    /// Rounded to two decimals, as the server stores weights, which keeps every tenth of a pound. Stored like this from
    /// the start, so that the same weight in pounds is equal before and after a sync, e.g. for the personal records.
    static func storedKilograms(_ kilograms: Double) -> Double {
        (kilograms * 100).rounded() / 100
    }

    func distance(fromMeters meters: Double) -> Double {
        self == .metric ? meters : meters / Self.metersPerFoot
    }

    func meters(fromDistance distance: Double) -> Double {
        self == .metric ? distance : distance * Self.metersPerFoot
    }

    // MARK: - Formatting

    // With the decimal separator of the locale: "50.0 kg" is "50,0 kg" in German (Germany)

    /// e.g. "50.0 kg"
    func formatWeight(kilograms: Double, locale: Locale = .current) -> String {
        (Self.fixed(weight(fromKilograms: kilograms), decimals: 1, locale: locale) + " " + weightSymbol).leftToRight
    }

    /// e.g. "400 m" or "1312.3 ft", from 1 km or 1 mile upwards "42.2 km" or "26.2 mi"
    func formatDistance(meters: Double, locale: Locale = .current) -> String {
        let value = distance(fromMeters: meters)
        switch self {
        case .metric where value >= 1000:
            return (Self.number(value / 1000, maxDecimals: 2, locale: locale) + " km").leftToRight
        case .imperial where value >= Self.feetPerMile:
            return (Self.number(value / Self.feetPerMile, maxDecimals: 2, locale: locale) + " mi").leftToRight
        default:
            return (Self.number(value, maxDecimals: 1, locale: locale) + " " + distanceSymbol).leftToRight
        }
    }

    /// A sum of reps x weight, shortened with k and M, e.g. "12.5k kg"
    func formatVolume(kilograms: Double, locale: Locale = .current) -> String {
        let volume = weight(fromKilograms: kilograms)
        let text: String
        if volume < 1000 {
            text = Self.fixed(volume, decimals: 0, locale: locale)
        } else if volume < 1000000 {
            text = Self.fixed(volume / 1000, decimals: 1, locale: locale) + "k"
        } else {
            text = Self.fixed(volume / 1000000, decimals: 2, locale: locale) + "M"
        }
        return (text + " " + weightSymbol).leftToRight
    }

    /// The locale of numbers in files, always with a point
    static let fileLocale = Locale(identifier: "en_US_POSIX")

    /// Also for input fields: at most `maxDecimals` decimals without trailing zeros, e.g. "80" or "80.5"
    static func number(_ value: Double, maxDecimals: Int, locale: Locale = .current) -> String {
        var text = String(format: "%.\(maxDecimals)f", value)
        if text.contains(".") {
            while text.hasSuffix("0") { text.removeLast() }
            if text.hasSuffix(".") { text.removeLast() }
        }
        return withSeparator(of: locale, text)
    }

    /// Always `decimals` decimals, e.g. "50.0"
    static func fixed(_ value: Double, decimals: Int, locale: Locale = .current) -> String {
        withSeparator(of: locale, String(format: "%.\(decimals)f", value))
    }

    /// Only the separator: String(format:locale:) would group the thousands too
    private static func withSeparator(of locale: Locale, _ text: String) -> String {
        // These numbers always have the digits 0-9, the Arabic separator only fits the Arabic ones
        let separator = locale.decimalSeparator ?? "."
        return text.replacingOccurrences(of: ".", with: separator == "٫" ? "." : separator)
    }
}

extension String {
    /// Keeps a value with a Latin unit together in Arabic: "2 h 5 min" would be shown as "h 5 min 2" in an Arabic
    /// sentence. Isolated with invisible characters, nothing is added in the other languages.
    var leftToRight: String { leftToRight(in: AppLanguage.code) }

    func leftToRight(in language: String) -> String {
        Locale.Language(identifier: language).characterDirection == .rightToLeft ? "\u{2066}\(self)\u{2069}" : self
    }

    /// Typed numbers with the digits 0-9 and a point: an Arabic keyboard enters "٨٠٫٥" for "80.5" in some regions
    var latinDigits: String {
        String(map { character in
            if character == "٫" { return "." }
            guard !character.isASCII, character.unicodeScalars.first?.properties.numericType == .decimal,
                  let digit = character.wholeNumberValue else { return character }
            return Character(String(digit))
        })
    }
}
