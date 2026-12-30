//
//  UserSettings.swift
//  Gym 2.0
//
//  Created by Colin Rüegg on 04.05.2025.
//

import Foundation
import Observation
import SwiftData
import SwiftUI
import UIKit

/// The settings of the current user: bodyweight, units, training cycle, plate set, app color, notification preferences
/// and the language of the exercise catalog. Also whether the user has seen the welcome tutorial.
///
/// They are stored on the current `User` in SwiftData, so they can be changed offline and are pushed by `UserSync`.
/// This class only mirrors them, so that views can observe them, and is reloaded after every save of the context.
///
/// Like the backend, SwiftData always stores kilograms and meters. Views convert with `UnitSystem` before they show
/// or store a value.
@MainActor
@Observable
final class UserSettings {

    static let defaultColorHex = "#FF0000"

    /// The days in which the user trains every muscle once. Home shows the muscles trained in these days, today included.
    /// The server takes 1 to 14 days.
    nonisolated static let defaultTrainingCycleDays = 3
    nonisolated static let trainingCycleRange = 1...14

    /// In kilograms. Nil until the user set it.
    private(set) var bodyweight: Double?
    private(set) var weightUnit: UnitSystem = .metric
    private(set) var distanceUnit: UnitSystem = .metric
    private(set) var trainingCycleDays = defaultTrainingCycleDays
    private(set) var schemeColor: String = defaultColorHex
    /// The plate set the user selected for the plate calculator, nil for the default (the first public set). Resolve
    /// it with `PlateSet.current(in:selected:)`.
    private(set) var plateSetSelection: PersistentIdentifier?
    /// Which push notifications the user gets: friend requests and their acceptance, chat messages and being added to a
    /// group, friends who are working out and the reminder to end a workout. On until the user turns them off.
    private(set) var notifyFriendRequests = true
    private(set) var notifyMessages = true
    private(set) var notifyFriendWorkouts = true
    private(set) var notifyWorkoutReminders = true
    /// Whether the friends are told when the user works out (a privacy setting). On until the user turns it off.
    private(set) var shareWorkouts = true
    /// Who can see the totals of the user's workouts (a privacy setting). The friends until the user changes it.
    private(set) var shareStats = ShareStats.friends
    /// Whether every workout the user ends is posted for the friends without asking. Off until the user turns it on.
    private(set) var autoPost = false
    /// The language of the exercises, muscles and equipment the server delivers (ISO 639-1), independent of the language
    /// of the app. English until the user chooses another one.
    private(set) var dataLanguage = AppLanguage.english
    /// Whether the user finished or skipped the welcome tutorial. Nil until the server sent it, see TutorialService.
    private(set) var tutorialSeen: Bool?
    /// The server id of the user the settings belong to, nil until the first sync loaded the current user
    private(set) var userId: Int?
    /// False until the first sync loaded the current user. The settings can't be changed before.
    private(set) var isAvailable = false

    var appColor: Color {
        Color(hex: schemeColor) ?? Color(hex: Self.defaultColorHex)!
    }

    /// Black or white, whichever is better readable on the app color
    var appColorForeground: Color {
        var red: CGFloat = 0, green: CGFloat = 0, blue: CGFloat = 0, alpha: CGFloat = 0
        UIColor(appColor).getRed(&red, green: &green, blue: &blue, alpha: &alpha)
        let luminance = 0.299 * red + 0.587 * green + 0.114 * blue
        return luminance > 0.6 ? .black : .white
    }

    @ObservationIgnored private let context: ModelContext
    @ObservationIgnored private var saveObserver: NSObjectProtocol?

    init(context: ModelContext) {
        self.context = context
        reload()

        // Also the saves of the sync, e.g. after the settings were pulled from the server
        saveObserver = NotificationCenter.default.addObserver(forName: ModelContext.didSave, object: context, queue: nil) { [weak self] _ in
            Task { @MainActor in
                self?.reload()
            }
        }
    }

    // MARK: - Changing the settings

    /// In kilograms. Stored with two decimals, like on the server.
    func setBodyweight(_ kilograms: Double) {
        update { $0.bodyweight = UnitSystem.storedKilograms(kilograms) }
    }

    func setWeightUnit(_ unit: UnitSystem) {
        update { $0.weightUnit = unit.rawValue }
    }

    func setDistanceUnit(_ unit: UnitSystem) {
        update { $0.distanceUnit = unit.rawValue }
    }

    /// Clamped to trainingCycleRange
    func setTrainingCycleDays(_ days: Int) {
        let days = min(max(days, Self.trainingCycleRange.lowerBound), Self.trainingCycleRange.upperBound)
        update { $0.trainingCycleDays = days }
    }

    /// Selects the set of the plate calculator, also one that isn't on the server yet. Always pushed: two sets that
    /// aren't on the server look the same in the profile update.
    func setPlateSet(_ plateSet: PlateSet) {
        guard let user = currentUser(), user.plateSet != plateSet else { return }
        user.plateSet = plateSet
        user.syncState = .updated
        try? context.save()
        reload()
    }

    func setNotifyFriendRequests(_ isOn: Bool) {
        update { $0.notifyFriendRequests = isOn }
    }

    func setNotifyMessages(_ isOn: Bool) {
        update { $0.notifyMessages = isOn }
    }

    func setNotifyFriendWorkouts(_ isOn: Bool) {
        update { $0.notifyFriendWorkouts = isOn }
    }

    func setNotifyWorkoutReminders(_ isOn: Bool) {
        update { $0.notifyWorkoutReminders = isOn }
    }

    func setShareWorkouts(_ isOn: Bool) {
        update { $0.shareWorkouts = isOn }
    }

    func setShareStats(_ shareStats: ShareStats) {
        update { $0.shareStats = shareStats.rawValue }
    }

    func setAutoPost(_ isOn: Bool) {
        update { $0.autoPost = isOn }
    }

    /// The sync pushes it before it pulls, and loads every exercise again in it (`ExerciseSync`)
    func setDataLanguage(_ language: String) {
        update { $0.dataLanguage = language }
    }

    /// Can't be undone, see User.profileUpdate
    func setTutorialSeen() {
        update { $0.tutorialSeen = true }
    }

    func setColor(_ color: Color) {
        update { $0.schemeColor = color.hexString }
    }

    /// Saves the change on the current user. The save starts a sync, which pushes it.
    private func update(_ change: (User) -> Void) {
        guard let user = currentUser() else { return }
        let before = user.profileUpdate
        change(user)
        guard user.profileUpdate != before else { return }
        user.syncState = .updated
        try? context.save()
        reload()
    }

    // MARK: - Loading

    private func reload() {
        let user = currentUser()
        assign(\.isAvailable, user != nil)
        assign(\.bodyweight, user?.bodyweight)
        assign(\.weightUnit, user?.weightUnit.flatMap(UnitSystem.init(rawValue:)) ?? .metric)
        assign(\.distanceUnit, user?.distanceUnit.flatMap(UnitSystem.init(rawValue:)) ?? .metric)
        assign(\.trainingCycleDays, user?.trainingCycleDays ?? Self.defaultTrainingCycleDays)
        assign(\.plateSetSelection, user?.plateSet.flatMap { $0.isDeleted ? nil : $0.persistentModelID })
        assign(\.notifyFriendRequests, user?.notifyFriendRequests ?? true)
        assign(\.notifyMessages, user?.notifyMessages ?? true)
        assign(\.notifyFriendWorkouts, user?.notifyFriendWorkouts ?? true)
        assign(\.notifyWorkoutReminders, user?.notifyWorkoutReminders ?? true)
        assign(\.shareWorkouts, user?.shareWorkouts ?? true)
        assign(\.shareStats, user?.shareStats.flatMap(ShareStats.init(rawValue:)) ?? .friends)
        assign(\.autoPost, user?.autoPost ?? false)
        assign(\.dataLanguage, user?.dataLanguage ?? AppLanguage.english)
        assign(\.userId, user?.serverId)
        assign(\.tutorialSeen, user?.tutorialSeen)
        assign(\.schemeColor, user?.schemeColor.flatMap { Color(hex: $0) == nil ? nil : $0 } ?? Self.defaultColorHex)
    }

    /// Only changed values are set, so that views don't update after every save
    private func assign<Value: Equatable>(_ keyPath: ReferenceWritableKeyPath<UserSettings, Value>, _ value: Value) {
        if self[keyPath: keyPath] != value {
            self[keyPath: keyPath] = value
        }
    }

    private func currentUser() -> User? {
        let descriptor = FetchDescriptor<User>(predicate: #Predicate { $0.isCurrentUser })
        return try? context.fetch(descriptor).first
    }
}

// MARK: - Hex colors

extension Color {
    /// From a hex code like "#FF0000"
    init?(hex: String) {
        let digits = hex.hasPrefix("#") ? String(hex.dropFirst()) : hex
        guard digits.count == 6, let value = Int(digits, radix: 16) else { return nil }
        self.init(
            red: Double((value >> 16) & 0xFF) / 255,
            green: Double((value >> 8) & 0xFF) / 255,
            blue: Double(value & 0xFF) / 255
        )
    }

    /// A hex code like "#FF0000", as the server stores it
    var hexString: String {
        var red: CGFloat = 0, green: CGFloat = 0, blue: CGFloat = 0, alpha: CGFloat = 0
        UIColor(self).getRed(&red, green: &green, blue: &blue, alpha: &alpha)
        // Extended sRGB colors can be outside of 0...1
        func byte(_ component: CGFloat) -> Int {
            Int((min(max(component, 0), 1) * 255).rounded())
        }
        return String(format: "#%02X%02X%02X", byte(red), byte(green), byte(blue))
    }
}
