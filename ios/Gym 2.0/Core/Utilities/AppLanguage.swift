//
//  AppLanguage.swift
//  Gym 2.0
//
//  Created by Colin Rüegg on 17.12.2026.
//

import Foundation

/// The language the app is shown in, as an ISO 639-1 code ("en", "de"): the first of the user's languages (chosen for
/// the app in the Settings app, otherwise the device's) that the app has. The server sends the push notifications and
/// emails in it (`user.language`), so they match the app: the signup sends it, and the sync updates it when the user
/// changes the language.
enum AppLanguage {

    static var code: String {
        let localization = Bundle.main.preferredLocalizations.first ?? "en"
        let code = Locale(identifier: localization).language.languageCode?.identifier.lowercased() ?? "en"
        // The server only takes two letters
        return code.wholeMatch(of: /[a-z]{2}/) != nil ? code : "en"
    }
}
