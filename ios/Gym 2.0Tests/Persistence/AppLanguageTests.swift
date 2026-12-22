//
//  AppLanguageTests.swift
//  Gym 2.0Tests
//
//  Created by Colin Rüegg on 21.12.2026.
//

import Foundation
import Testing
@testable import Gym_2_0

/// Who used the app before it was translated keeps it in English after the update
final class AppLanguageTests {

    private let suite = "AppLanguageTests.\(UUID().uuidString)"
    private let defaults: UserDefaults
    private let storeURL = URL.temporaryDirectory.appending(path: "\(UUID().uuidString).store")

    init() throws {
        defaults = try #require(UserDefaults(suiteName: suite))
    }

    deinit {
        defaults.removePersistentDomain(forName: suite)
        try? FileManager.default.removeItem(at: storeURL)
    }

    /// The language stored for the app, without the ones of the device
    private var chosen: [String]? {
        defaults.persistentDomain(forName: suite)?["AppleLanguages"] as? [String]
    }

    private func launch() {
        AppLanguage.keepEnglishAfterUpdate(defaults: defaults, domain: suite, storeURL: storeURL)
        defaults.set(true, forKey: APIClient.hasLaunchedBeforeKey)
    }

    @Test func keepsEnglishAfterAnUpdate() {
        defaults.set(true, forKey: APIClient.hasLaunchedBeforeKey)
        launch()
        #expect(chosen == ["en"])
    }

    @Test func keepsEnglishAfterAnUpdateFromV2WhichOnlyHasAStore() throws {
        try Data().write(to: storeURL)
        launch()
        #expect(chosen == ["en"])
    }

    @Test func followsTheDeviceAfterANewInstall() {
        launch()
        launch()
        #expect(chosen == nil)
    }

    @Test func keepsAChosenLanguage() {
        defaults.set(true, forKey: APIClient.hasLaunchedBeforeKey)
        defaults.set(["de"], forKey: "AppleLanguages")
        launch()
        #expect(chosen == ["de"])
    }

    @Test func doesNotTakeBackTheChoiceToFollowTheDevice() {
        defaults.set(true, forKey: APIClient.hasLaunchedBeforeKey)
        launch()
        defaults.removeObject(forKey: "AppleLanguages")
        launch()
        #expect(chosen == nil)
    }
}

/// The legal pages of the web app are linked in the language of the app
struct LegalPageLinkTests {

    @Test func englishHasNoPrefix() {
        #expect(AppLanguage.webPage("tos", language: "en")?.absoluteString == "https://gym2.app/tos")
        #expect(AppLanguage.webPage("privacy", language: "de")?.absoluteString == "https://gym2.app/de/privacy")
    }

    /// The URLs in the translations are written by hand, so a new language could keep the English ones
    @Test(arguments: AppLanguage.available, [
        ("I accept the [Terms of Use](https://gym2.app/tos)", "tos"),
        ("I'm at least 16 years old and accept the [Terms of Use](https://gym2.app/tos)", "tos"),
        ("I accept the [Privacy Policy](https://gym2.app/privacy)", "privacy"),
    ])
    func translationsLinkTheirLanguage(language: String, link: (key: String, page: String)) throws {
        let path = try #require(Bundle.main.path(forResource: language, ofType: "lproj"))
        let text = try #require(Bundle(path: path)).localizedString(forKey: link.key, value: nil, table: nil)
        let url = try #require(AppLanguage.webPage(link.page, language: language))
        #expect(text.contains("](\(url.absoluteString))"))
    }
}
