//
//  UserDTOs.swift
//  Gym 2.0
//
//  Created by Colin Rüegg on 04.10.2026.
//

import Foundation

// Mirrors backend/app/schemas/users.py

// MARK: - Responses

/// A user profile. The optional fields are only included for the current user (the language also for friends,
/// the scheme color for everyone).
struct UserDTO: Decodable, Identifiable, Hashable {
    let id: Int
    let username: String
    let email: String?
    /// Image hash, served by GET /images/{hash}. Empty if the user has none.
    let profileImageUrl: String
    let profileIconUrl: String
    /// In kilograms.
    let bodyweight: Double?
    /// The app color as a hex code, e.g. "#FF0000". Nil if the user never chose one.
    let schemeColor: String?
    let weightUnit: UnitSystem?
    let distanceUnit: UnitSystem?
    /// The days in which the user trains every muscle once, shown on Home.
    let trainingCycleDays: Int?
    /// The plate set of the plate calculator, nil for the default (the first public set).
    let plateSetId: Int?
    /// Which push notifications the user gets and whether the friends are told when the user works out. Nil from older
    /// servers, on then.
    let notifyFriendRequests: Bool?
    let notifyMessages: Bool?
    let notifyFriendWorkouts: Bool?
    var notifyWorkoutReminders: Bool? = nil
    let shareWorkouts: Bool?
    /// Who can see the totals of the user's workouts, only for the current user. Nil from older servers.
    var shareStats: ShareStats? = nil
    /// Whether every workout the user ends is posted without asking, only for the current user. Nil from older servers.
    var autoPost: Bool? = nil
    /// Whether the current user can request the stats of this user. Nil from older servers, which have none.
    var statsVisibility: Bool? = nil
    /// ISO 639-1 code, e.g. "en".
    let language: String?
    /// The language of the exercise catalog the server delivers, only for the current user. Nil from older servers.
    var dataLanguage: String? = nil
    /// Whether the user finished or skipped the welcome tutorial, only for the current user. Nil from older servers.
    var tutorialSeen: Bool? = nil
    let createdAt: Date?
    /// When the user last accepted the terms of use and the privacy policy. Nil if it isn't recorded.
    let acceptedTos: Date?
    let acceptedPrivacy: Date?
}

enum UnitSystem: Int, Codable {
    case metric = 0
    case imperial = 1
}

/// Who can see the totals of a user's workouts and how they grew
enum ShareStats: String, Codable, CaseIterable {
    case noOne = "no_one"
    case friends
    case everyone
}

/// How the totals of a user grew: a point per day that added to one, oldest first, with the total until then. In
/// minutes, kilograms and meters.
struct UserStatsDTO: Decodable, Hashable {
    let workouts: [StatsPointDTO]
    let trained: [StatsPointDTO]
    let sets: [StatsPointDTO]
    let reps: [StatsPointDTO]
    let volume: [StatsPointDTO]
    let distance: [StatsPointDTO]
}

struct StatsPointDTO: Decodable, Hashable {
    /// A day in the time zone of the user, e.g. "2026-12-24"
    let date: String
    let value: Double
}

/// The result of an update. `success` is false if nothing had to be changed (e.g. the same username again).
struct UpdateResultDTO: Decodable, Equatable {
    let success: Bool
    let message: String?
}

struct ProfileImageDTO: Decodable, Equatable {
    let success: Bool
    /// Image hashes, served by GET /images/{hash}.
    let imageUrl: String?
    let iconUrl: String?
    let message: String?
}

struct FriendRequestDTO: Decodable, Equatable {
    let sender: UserDTO
    let timestamp: Date
}

struct SentFriendRequestDTO: Decodable, Equatable {
    let receiver: UserDTO
    let timestamp: Date
}

struct FriendRequestAnswerDTO: Decodable, Equatable {
    let success: Bool
    let message: String?
    /// The new friend, if the request was accepted.
    let newFriend: UserDTO?
}

// MARK: - Requests

/// Only the fields that are set are changed.
struct ProfileUpdate: Encodable, Equatable {
    /// In kilograms, above 0 and below 1000.
    var bodyweight: Double?
    /// Hex code, e.g. "#FF0000".
    var schemeColor: String?
    var weightUnit: UnitSystem?
    var distanceUnit: UnitSystem?
    /// Within UserSettings.trainingCycleRange.
    var trainingCycleDays: Int?
    /// A public set or one of the user's. Never sent as null: the default is selected with the first public set.
    var plateSetId: Int?
    /// Friend requests and their acceptance
    var notifyFriendRequests: Bool?
    /// Chat messages and being added to a group
    var notifyMessages: Bool?
    /// A friend is working out
    var notifyFriendWorkouts: Bool?
    /// The reminder to end a workout without a change for 20 minutes
    var notifyWorkoutReminders: Bool?
    /// The friends are told when the user works out
    var shareWorkouts: Bool?
    /// Who can see the totals of the user's workouts
    var shareStats: ShareStats?
    /// Every workout the user ends is posted without asking
    var autoPost: Bool?
    /// The language of the push notifications and emails (ISO 639-1), sent by itself when it differs from the app's
    var language: String?
    /// The language of the exercise catalog the server delivers (ISO 639-1), chosen in the settings
    var dataLanguage: String?
    /// The user finished or skipped the welcome tutorial. Never sent as false, see User.profileUpdate.
    var tutorialSeen: Bool?
}

struct UsernameUpdate: Encodable {
    let username: String
}

struct PasswordUpdate: Encodable {
    let currentPassword: String
    let newPassword: String
}

struct EmailUpdate: Encodable {
    let email: String
    let password: String
}

struct AccountDeletion: Encodable {
    /// The current password, which confirms the deletion.
    let password: String
}

struct FriendRequestAnswer: Encodable {
    /// True to accept, false to decline.
    let status: Bool
}
