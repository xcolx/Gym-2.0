//
//  MutedChats.swift
//  Gym 2.0
//
//  Created by Colin Rüegg on 13.12.2026.
//

import Foundation

/// The chats the user muted: the backend sends no push notifications of their new messages. Every pull of the chats
/// replaces them (`muted_chat_ids` of GET /chats and /chats/delta), a change by the user right away. Kept in the
/// UserDefaults instead of SwiftData, views read them with `@AppStorage(MutedChats.key)`.
struct MutedChats: RawRepresentable, Equatable {
    static let key = "mutedChats"

    var ids: Set<Int>

    init(ids: Set<Int> = []) {
        self.ids = ids
    }

    init?(rawValue: String) {
        ids = Set(rawValue.split(separator: ",").compactMap { Int($0) })
    }

    var rawValue: String {
        ids.sorted().map(String.init).joined(separator: ",")
    }

    func contains(_ chatId: Int) -> Bool {
        ids.contains(chatId)
    }

    static var stored: MutedChats {
        get { MutedChats(rawValue: UserDefaults.standard.string(forKey: key) ?? "") ?? MutedChats() }
        // Only when it changed, every poll of the chats sets it
        set { if newValue != stored { UserDefaults.standard.set(newValue.rawValue, forKey: key) } }
    }

    static func replace(with ids: [Int]) {
        stored = MutedChats(ids: Set(ids))
    }

    static func set(_ chatId: Int, muted: Bool) {
        var chats = stored
        if muted {
            chats.ids.insert(chatId)
        } else {
            chats.ids.remove(chatId)
        }
        stored = chats
    }

    /// Mutes or unmutes a chat for the user. Shown right away, undone if the server refuses it.
    @MainActor
    static func change(_ chatId: Int, muted: Bool, chatService: any ChatServicing) async throws {
        set(chatId, muted: muted)
        do {
            try await chatService.setMuted(muted, chatId: chatId)
        } catch {
            set(chatId, muted: !muted)
            throw error
        }
    }

    static func removeAll() {
        UserDefaults.standard.removeObject(forKey: key)
    }
}
