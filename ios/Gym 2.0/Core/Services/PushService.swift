//
//  PushService.swift
//  Gym 2.0
//
//  Created by Colin Rüegg on 13.12.2026.
//

import Foundation
import Observation
import OSLog
import UIKit
import UserNotifications

extension Logger {
    static let push = Logger(subsystem: Bundle.main.bundleIdentifier ?? "Gym 2.0", category: "Push")
}

/// The push notifications of new messages, friend requests, groups and friends who are working out, which the backend
/// sends through APNs.
///
/// - Asks for the permission once the app is shown after the login (MainView), the settings show it as well.
/// - Registers the device token with the backend (PUT /users/me/push-subscription) after every launch and login and
///   when the app comes to the foreground, since the backend removes the devices that didn't register for 60 days.
///   The registration belongs to the session, a logout removes it on the server. Turned off in the Settings app, the
///   registration is removed. It carries the time zone of the device, the user's "today" for the notifications of
///   friends who are working out, so the device registers again when the time zone changed.
/// - In the foreground, the notifications of the open chat aren't shown, the others are. Every notification syncs the
///   chats, so the list shows the new message right away.
/// - A tapped notification opens its chat or the friends (`openedRoute`, opened by MainView and ChatsView), that a
///   friend is working out opens Home and the reminder to end a workout opens the workout in progress (MainView).
/// - The badge of the app icon is the number of unread messages. The backend sends it with every notification, the
///   app sets it whenever it changes locally (AppBadge).
@MainActor
@Observable
final class PushService: NSObject {

    /// Where a tapped notification leads
    enum Route: Equatable {
        case chat(id: Int)
        case friends
        case home
        /// The workout in progress the server reminded the user to end, by its server id
        case workout(id: Int)

        /// Opened by the chat tab (ChatsView), the others by MainView
        var isChatRoute: Bool {
            switch self {
            case .chat, .friends: true
            case .home, .workout: false
            }
        }

        /// From the `kind`, `chat_id`, `user_id` and `workout_id` the backend adds to the notifications
        init?(userInfo: [AnyHashable: Any]) {
            switch userInfo["kind"] as? String {
            case "message", "group_added":
                guard let id = userInfo["chat_id"] as? Int else { return nil }
                self = .chat(id: id)
            case "friend_request", "friend_accepted":
                self = .friends
            case "friend_workout":
                self = .home
            case "workout_reminder":
                guard let id = userInfo["workout_id"] as? Int else { return nil }
                self = .workout(id: id)
            default:
                return nil
            }
        }
    }

    /// The notification the user tapped, until the chat tab opened it. Kept while signed out, so it opens after the login.
    var openedRoute: Route?
    /// Whether the user allows notifications, nil until it's known
    private(set) var authorization: UNAuthorizationStatus?

    /// The chat that is shown (ChatView), its notifications aren't shown while the app is in the foreground
    @ObservationIgnored private(set) var openChatId: Int?
    /// Called for every notification that arrives while the app is in the foreground, AppEnvironment syncs the chats
    @ObservationIgnored var onNotification: (@MainActor () async -> Void)?

    @ObservationIgnored private let api: APIClient
    @ObservationIgnored private let authService: AuthService
    /// The token and time zone the backend has, since the launch or the last login
    @ObservationIgnored private var registeredToken: String?
    @ObservationIgnored private var registeredTimeZone: String?
    /// Whether the registration was removed since the launch or the last login, after notifications were turned off
    @ObservationIgnored private var isUnregistered = false

    init(api: APIClient, authService: AuthService) {
        self.api = api
        self.authService = authService
    }

    /// Whether the device token is from the APNs sandbox, which the backend then sends through. It goes by the
    /// aps-environment of the app's provisioning profile, not the build configuration: builds from Xcode carry a
    /// development profile (also a Release build), ad hoc builds a production one, and the App Store and TestFlight
    /// remove the profile and give production tokens. The simulator gets sandbox tokens.
    static let usesSandbox: Bool = {
        #if targetEnvironment(simulator)
        return true
        #else
        let profile = Bundle.main.url(forResource: "embedded", withExtension: "mobileprovision")
        return apsEnvironment(ofProfile: profile.flatMap { try? Data(contentsOf: $0) }) == "development"
        #endif
    }()

    /// The aps-environment entitlement of a provisioning profile, nil without a profile or the entitlement. A profile
    /// is a signed message (CMS) around a property list, read here without checking the signature (iOS did that when
    /// it installed the app).
    nonisolated static func apsEnvironment(ofProfile data: Data?) -> String? {
        guard let data,
              let start = data.range(of: Data("<?xml".utf8)),
              let end = data.range(of: Data("</plist>".utf8), in: start.lowerBound..<data.endIndex),
              let plist = try? PropertyListSerialization.propertyList(
                  from: Data(data[start.lowerBound..<end.upperBound]), format: nil
              ) as? [String: Any]
        else { return nil }
        return (plist["Entitlements"] as? [String: Any])?["aps-environment"] as? String
    }

    // MARK: - Registration

    /// Asks for the permission once. Allowed, the device is registered.
    func requestAuthorizationIfNeeded() async {
        let center = UNUserNotificationCenter.current()
        if await center.notificationSettings().authorizationStatus == .notDetermined {
            do {
                _ = try await center.requestAuthorization(options: [.alert, .badge, .sound])
            } catch {
                Logger.push.error("Asking for the permission failed: \(error.localizedDescription, privacy: .public)")
            }
        }
        await refresh()
    }

    /// After the launch and the login and whenever the app comes to the foreground: registers the device if the user
    /// allows notifications (also after allowing them in the Settings app) and removes the registration otherwise.
    /// iOS hands the device token to `didRegister(deviceToken:)` (AppDelegate).
    func refresh() async {
        let status = await UNUserNotificationCenter.current().notificationSettings().authorizationStatus
        authorization = status
        switch status {
        case .authorized, .provisional, .ephemeral:
            UIApplication.shared.registerForRemoteNotifications()
        case .denied:
            await unregister()
        default:
            break
        }
    }

    func didRegister(deviceToken: Data) async {
        let token = deviceToken.map { String(format: "%02x", $0) }.joined()
        let timeZone = TimeZone.current.identifier
        // Not again after every foreground, unless the time zone changed, and not while signed out (the backend needs
        // the session)
        guard token != registeredToken || timeZone != registeredTimeZone, authService.state != .signedOut else { return }
        registeredToken = token
        registeredTimeZone = timeZone
        isUnregistered = false
        do {
            try await api.send(.registerPushSubscription(
                ApnsSubscriptionRequest(token: token, sandbox: Self.usesSandbox, timezone: timeZone)
            ))
        } catch {
            // Again the next time the app comes to the foreground
            if registeredToken == token {
                registeredToken = nil
                registeredTimeZone = nil
            }
            Logger.push.error("Registering for push notifications failed: \(error.localizedDescription, privacy: .public)")
        }
    }

    private func unregister() async {
        guard !isUnregistered, authService.state != .signedOut else { return }
        isUnregistered = true
        registeredToken = nil
        registeredTimeZone = nil
        do {
            try await api.send(.removePushSubscription)
        } catch {
            isUnregistered = false
            Logger.push.error("Removing the push registration failed: \(error.localizedDescription, privacy: .public)")
        }
    }

    /// The logout removed the registration on the server. The notifications of the user are removed from the device.
    func didSignOut() {
        registeredToken = nil
        registeredTimeZone = nil
        isUnregistered = false
        openChatId = nil
        let center = UNUserNotificationCenter.current()
        center.removeAllDeliveredNotifications()
        center.setBadgeCount(0)
    }

    // MARK: - Showing and opening

    /// What to show of a notification that arrives in the foreground
    func presentation(of route: Route?) -> UNNotificationPresentationOptions {
        if let onNotification {
            Task { await onNotification() }
        }
        if let openChatId, route == .chat(id: openChatId) {
            return []
        }
        return [.banner, .list, .sound, .badge]
    }

    /// The chat is shown: its notifications are removed from the notification center and new ones aren't shown
    func chatDidOpen(_ chatId: Int) {
        openChatId = chatId
        let center = UNUserNotificationCenter.current()
        let thread = Self.thread(ofChat: chatId)
        center.getDeliveredNotifications { notifications in
            let ids = notifications.filter { $0.request.content.threadIdentifier == thread }.map(\.request.identifier)
            if !ids.isEmpty {
                center.removeDeliveredNotifications(withIdentifiers: ids)
            }
        }
    }

    func chatDidClose(_ chatId: Int) {
        if openChatId == chatId {
            openChatId = nil
        }
    }

    /// The thread the backend gives the notifications of a chat
    nonisolated static func thread(ofChat chatId: Int) -> String {
        "chat-\(chatId)"
    }

    func setBadge(_ count: Int) {
        UNUserNotificationCenter.current().setBadgeCount(count)
    }
}

extension PushService: UNUserNotificationCenterDelegate {

    nonisolated func userNotificationCenter(_ center: UNUserNotificationCenter, willPresent notification: UNNotification) async -> UNNotificationPresentationOptions {
        let route = Route(userInfo: notification.request.content.userInfo)
        return await presentation(of: route)
    }

    nonisolated func userNotificationCenter(_ center: UNUserNotificationCenter, didReceive response: UNNotificationResponse) async {
        guard response.actionIdentifier == UNNotificationDefaultActionIdentifier,
              let route = Route(userInfo: response.notification.request.content.userInfo)
        else { return }
        await MainActor.run { openedRoute = route }
    }
}

struct ApnsSubscriptionRequest: Encodable {
    var platform = "apns"
    let token: String
    let sandbox: Bool
    /// The IANA identifier of the device's time zone, e.g. "Europe/Zurich"
    let timezone: String
}

private extension Endpoint {
    static func registerPushSubscription(_ request: ApnsSubscriptionRequest) -> Endpoint {
        Endpoint(method: .put, path: "/users/me/push-subscription", body: .json(request))
    }

    static let removePushSubscription = Endpoint(method: .delete, path: "/users/me/push-subscription")
}
