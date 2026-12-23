//
//  AppLanguage.swift
//  Gym 2.0
//
//  Created by Colin Rüegg on 17.12.2026.
//

import Foundation
import SwiftData

/// The language the app is shown in, as an ISO 639-1 code ("en", "de"): the first of the user's languages (chosen for
/// the app in its settings or the Settings app, otherwise the device's) that the app has. The server sends the push notifications and
/// emails in it (`user.language`), so they match the app: the signup sends it, and the sync updates it when the user
/// changes the language.
enum AppLanguage {

    static let english = "en"

    /// The languages the app is translated into, e.g. ["ar", "de", "en", "es", "fr"]. The server translates the exercise catalog
    /// into the same ones, so they are also the data languages.
    static var available: [String] {
        Bundle.main.localizations.filter { $0 != "Base" }.sorted { name(of: $0) < name(of: $1) }
    }

    /// The name of a language in that language, e.g. "Deutsch"
    static func name(of code: String) -> String {
        let locale = Locale(identifier: code)
        return locale.localizedString(forLanguageCode: code)?.capitalized(with: locale) ?? code
    }

    /// The language chosen for the app, in the app or in the Settings app (both store it in the app's AppleLanguages),
    /// nil if it follows the device
    static var chosen: String? {
        let domain = Bundle.main.bundleIdentifier.flatMap { UserDefaults.standard.persistentDomain(forName: $0) }
        guard let languages = domain?["AppleLanguages"] as? [String], let first = languages.first else { return nil }
        return Locale(identifier: first).language.languageCode?.identifier
    }

    /// iOS reads the language when the app starts, so the app is shown in it after the next start
    static func choose(_ code: String?) {
        if let code {
            UserDefaults.standard.set([code], forKey: "AppleLanguages")
        } else {
            UserDefaults.standard.removeObject(forKey: "AppleLanguages")
        }
    }

    /// Set once the first launch of a version with translations decided about the language
    static let decidedKey = "appLanguageDecided"

    /// The app was only in English up to 4.4.0. Who already used it keeps it in English after the update, instead of
    /// suddenly getting the language of the device: English is stored like a language chosen in the settings, where it
    /// can be changed. A new install follows the device. Only decides once per install, and never against a language
    /// that is already chosen. Has to run before anything else in the launch (Main): iOS only reads the language once,
    /// and the launch leaves the traces of a used app itself.
    static func keepEnglishAfterUpdate(
        defaults: UserDefaults = .standard,
        domain: String? = Bundle.main.bundleIdentifier,
        storeURL: URL = ModelConfiguration().url
    ) {
        guard !defaults.bool(forKey: decidedKey) else { return }
        defaults.set(true, forKey: decidedKey)
        // The store is also there for the users of V2, which didn't have the flag yet
        let wasUsedBefore = defaults.bool(forKey: APIClient.hasLaunchedBeforeKey)
            || FileManager.default.fileExists(atPath: storeURL.path(percentEncoded: false))
        // Not read with object(forKey:), which also finds the languages of the device
        let hasChosen = domain.flatMap { defaults.persistentDomain(forName: $0) }?["AppleLanguages"] != nil
        if wasUsedBefore && !hasChosen {
            defaults.set([english], forKey: "AppleLanguages")
        }
    }

    static var code: String {
        let localization = Bundle.main.preferredLocalizations.first ?? "en"
        let code = Locale(identifier: localization).language.languageCode?.identifier.lowercased() ?? "en"
        // The server only takes two letters
        return code.wholeMatch(of: /[a-z]{2}/) != nil ? code : "en"
    }

    /// The address of a public page of the web app ("privacy", "tos") in a language: English has no prefix, the others
    /// are below theirs (https://gym2.app/de/privacy)
    static func webPage(_ page: String, language: String = code) -> URL? {
        URL(string: language == english ? "https://gym2.app/\(page)" : "https://gym2.app/\(language)/\(page)")
    }
}
