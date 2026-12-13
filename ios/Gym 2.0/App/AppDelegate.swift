//
//  AppDelegate.swift
//  Gym 2.0
//
//  Created by Colin Rüegg on 13.12.2026.
//

import OSLog
import UIKit

/// Only for the device token of the push notifications, which iOS hands to the app delegate. Passed on to PushService.
final class AppDelegate: NSObject, UIApplicationDelegate {

    /// Set by Gym_2_0App before anything registers
    weak var pushService: PushService?

    func application(_ application: UIApplication, didRegisterForRemoteNotificationsWithDeviceToken deviceToken: Data) {
        guard let pushService else { return }
        Task { await pushService.didRegister(deviceToken: deviceToken) }
    }

    func application(_ application: UIApplication, didFailToRegisterForRemoteNotificationsWithError error: Error) {
        Logger.push.error("No device token: \(error.localizedDescription, privacy: .public)")
    }
}
