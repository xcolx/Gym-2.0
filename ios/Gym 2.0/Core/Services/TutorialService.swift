//
//  TutorialService.swift
//  Gym 2.0
//
//  Created by Colin Rüegg on 21.12.2026.
//

import Foundation
import Observation

/// Knows whether to show the welcome tutorial (OnboardingView) instead of the app: once per account, until the user
/// finished or skipped it on any device. The server remembers it (`tutorial_seen`), it's synced with the settings.
@MainActor
@Observable
final class TutorialService {

    /// The user who finished the tutorial since the launch. The first sync may not have stored the user yet then, see
    /// `storeIfFinished()`.
    private var finishedUserId: Int?

    @ObservationIgnored private let authService: AuthService
    @ObservationIgnored private let userSettings: UserSettings

    init(authService: AuthService, userSettings: UserSettings) {
        self.authService = authService
        self.userSettings = userSettings
    }

    /// Only if the server said that the user hasn't seen it: not while it isn't known yet, and not with an older server.
    /// Before the first sync only the profile of the session says it (nothing is stored, or still the data of the user who
    /// was logged in before), offline only the stored user. If one of them says that it was seen, it was: the other one is
    /// older, it never changes back.
    var isShown: Bool {
        guard authService.state != .signedOut, let userId, userId != finishedUserId else { return false }
        let stored = userSettings.userId == userId ? userSettings.tutorialSeen : nil
        let known = [authService.currentUser?.tutorialSeen, stored].compactMap(\.self)
        return !known.isEmpty && !known.contains(true)
    }

    /// Called when the user finished or skipped the tutorial
    func finish() {
        finishedUserId = userId
        storeIfFinished()
    }

    /// Stores that the user finished the tutorial, the sync pushes it. Called again whenever the stored value changes:
    /// the settings can't be changed before the first sync stored the user, and the server's replace them after it
    /// rejected a change.
    func storeIfFinished() {
        guard let finishedUserId, finishedUserId == userSettings.userId, userSettings.tutorialSeen == false else { return }
        userSettings.setTutorialSeen()
    }

    /// Offline the profile isn't loaded, the stored data belongs to the user of the session then
    private var userId: Int? {
        authService.currentUser?.id ?? userSettings.userId
    }
}
