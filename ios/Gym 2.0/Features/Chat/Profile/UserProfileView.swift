//
//  UserProfileView.swift
//  Gym 2.0
//
//  Created by Colin Rüegg on 24.12.2026.
//

import SwiftUI
import SwiftData

/// Another user with the friend actions and, if they share them, the totals of their workouts, which open the
/// comparison with the current user's. With a private chat also its mute and delete buttons.
struct UserProfileView: View {

    let userId: Int
    /// Of a user who may not be stored, shown until the profile is loaded
    var profile: UserDTO? = nil
    /// Whether it was opened from the private chat, which is closed when the chat is deleted or the user blocked
    var isOpenedFromChat = false
    @Binding var path: NavigationPath

    @Environment(\.modelContext) private var context
    @Environment(\.userService) private var userService
    @Environment(\.friendService) private var friendService
    @Environment(\.chatService) private var chatService
    @Environment(SyncService.self) private var syncService

    var body: some View {
        let chats = ChatRepository(context: context)
        UserProfileContentView(
            model: UserProfileViewModel(
                userId: userId,
                profile: profile,
                userService: userService,
                friendService: friendService,
                chatService: chatService,
                actions: .make(friendService: friendService, chatService: chatService, syncService: syncService, users: UserRepository(context: context), chats: chats),
                chats: chats,
                didCloseChat: {
                    if isOpenedFromChat { path = NavigationPath() }
                }
            ),
            compare: { path.append(ChatRoute.comparison($0)) }
        )
    }
}

private struct UserProfileContentView: View {

    @State private var model: UserProfileViewModel
    let compare: (StatsComparison) -> Void

    @Environment(AuthService.self) private var authService
    @AppStorage(MutedChats.key) private var mutedChats = MutedChats()

    @Query private var users: [User]
    @Query(filter: #Predicate<Chat> { !$0.groupChat }) private var directChats: [Chat]

    // The view model is created once, later ones of the parent's body are discarded
    init(model: UserProfileViewModel, compare: @escaping (StatsComparison) -> Void) {
        _model = State(initialValue: model)
        self.compare = compare
    }

    /// The stored user is kept up to date by the sync, the loaded profile is for users who aren't stored
    private struct Person {
        let username: String
        let iconHash: String
        let imageHash: String
        let color: String?
    }

    /// What the stats and the friend request are loaded again for
    private struct Friendship: Hashable {
        let isFriend: Bool
        let isBlocked: Bool
    }

    var body: some View {
        let user = users.first { $0.serverId == model.userId }
        let person = user.map { Person(username: $0.username, iconHash: $0.profileIconUrl, imageHash: $0.profileImageUrl, color: $0.schemeColor) }
            ?? model.profile.map { Person(username: $0.username, iconHash: $0.profileIconUrl, imageHash: $0.profileImageUrl, color: $0.schemeColor) }
        let friendship = Friendship(isFriend: user?.isFriend ?? false, isBlocked: user?.isBlocked ?? false)
        Group {
            if let person {
                content(person, user: user)
            } else if case .failed(let message, _) = model.stats {
                ContentUnavailableView("Profile not available", systemImage: "person.slash", description: Text(message))
            } else {
                ProgressView()
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
            }
        }
        .navigationTitle(person?.username ?? "")
        .navigationBarTitleDisplayMode(.inline)
        .task(id: friendship) {
            // The server doesn't return the profile of a blocked user
            guard !friendship.isBlocked else { return }
            await model.loadStats()
        }
        .task(id: friendship) {
            guard !friendship.isBlocked && !friendship.isFriend else { return }
            await model.loadRequest()
        }
    }

    private func content(_ person: Person, user: User?) -> some View {
        @Bindable var model = model
        let isCurrentUser = user?.isCurrentUser ?? (model.userId == authService.currentUser?.id)
        let chat = isCurrentUser ? nil : directChats.first { chat in chat.members.contains { $0.userId == model.userId } }
        return Form {
            Section {
                header(person, relation: user?.relation)
            }
            .listRowBackground(Color.clear)

            if !isCurrentUser {
                Section {
                    actions(username: person.username, user: user)
                } footer: {
                    if let message = model.message {
                        Text(message)
                            .frame(maxWidth: .infinity)
                    }
                }
                .listRowBackground(Color.clear)
                .listRowInsets(EdgeInsets())
            }

            if let chat {
                Section {
                    Toggle(isOn: Binding(get: { mutedChats.contains(chat.serverId) }, set: { muted in Task { await model.setMuted(muted, chat: chat) } })) {
                        SettingsLabel("Mute", systemImage: "bell.slash")
                    }
                    .disabled(model.isChangingMuted)
                } footer: {
                    Text("You won't get notifications of new messages in this chat.")
                }
            }

            if !isCurrentUser && !(user?.isBlocked ?? false) {
                statsSection(person)
            }

            if let chat {
                Section {
                    Button(role: .destructive) {
                        model.confirmation = .deleteChat(chat)
                    } label: {
                        HStack {
                            Label("Delete chat", systemImage: "trash")
                            if model.isDeleting {
                                Spacer()
                                ProgressView()
                            }
                        }
                    }
                    .disabled(model.isDeleting)
                }
                .foregroundStyle(.red)
            }
        }
        .alert("Something went wrong", isPresented: Binding(get: { model.errorMessage != nil }, set: { if !$0 { model.errorMessage = nil } })) {
            Button("OK", role: .cancel) {}
        } message: {
            Text(model.errorMessage ?? "")
        }
        .confirmationDialog(model.confirmationTitle, isPresented: Binding(get: { model.confirmation != nil }, set: { if !$0 { model.confirmation = nil } }), titleVisibility: .visible, presenting: model.confirmation) { confirmation in
            switch confirmation {
            case .remove:
                Button("Remove friend", role: .destructive) { Task { await model.removeFriend() } }
            case .block(let username):
                Button("Block", role: .destructive) { Task { await model.block() } }
                Button("Block and report…", role: .destructive) {
                    model.reportTarget = .user(id: model.userId, username: username, blocks: true)
                }
            case .deleteChat(let chat):
                Button("Delete chat", role: .destructive) { Task { await model.delete(chat) } }
            }
        } message: { confirmation in
            switch confirmation {
            case .remove:
                Text("You can't send each other messages in your direct chat anymore until you're friends again.")
            case .block:
                Text("They can't send you friend requests or messages anymore, and your chat with them is hidden. You can unblock them in the settings.")
            case .deleteChat:
                Text("The chat and all its messages are deleted for both of you.")
            }
        }
        .reportAlert(for: $model.reportTarget) { _, _ in
            try await model.blockAfterReport()
        }
    }

    /// The large image, which a tap opens in full screen, with the name and the relation below
    private func header(_ person: Person, relation: String?) -> some View {
        VStack(spacing: 10) {
            ProfileIconView(hash: person.imageHash.isEmpty ? person.iconHash : person.imageHash, size: 96, color: person.color, imageHash: person.imageHash)
                .accessibilityLabel("Profile image")
            VStack(spacing: 2) {
                Text(person.username)
                    .font(.title2.bold())
                    .multilineTextAlignment(.center)
                if let relation {
                    Text(relation)
                        .font(.subheadline)
                        .foregroundStyle(.secondary)
                }
            }
        }
        .frame(maxWidth: .infinity)
        .padding(.vertical, 4)
    }

    private func actions(username: String, user: User?) -> some View {
        HStack(spacing: 10) {
            if !(user?.isBlocked ?? false) {
                if user?.isFriend ?? false {
                    ActionTile(title: "Remove friend", systemImage: "person.badge.minus", isDestructive: true) {
                        model.confirmation = .remove(username: username)
                    }
                } else if model.isRequested {
                    ActionTile(title: "Cancel request", systemImage: "clock") {
                        Task { await model.cancelRequest() }
                    }
                } else {
                    ActionTile(title: "Add friend", systemImage: "person.badge.plus") {
                        Task { await model.sendRequest() }
                    }
                }
                ActionTile(title: "Block", systemImage: "hand.raised", isDestructive: true) {
                    model.confirmation = .block(username: username)
                }
            }
            ActionTile(title: "Report", systemImage: "exclamationmark.bubble", isDestructive: true) {
                model.reportTarget = .user(id: model.userId, username: username)
            }
        }
        .disabled(model.isBusy)
        .opacity(model.isBusy ? 0.5 : 1)
        .overlay {
            if model.isBusy {
                ProgressView()
            }
        }
    }

    // MARK: - Stats

    /// The totals of the user, or why they aren't shown
    @ViewBuilder
    private func statsSection(_ person: Person) -> some View {
        switch model.stats {
        case .loading:
            Section("Statistics") {
                TotalsGrid(total: nil) { _, tile in tile }
                    .listRowBackground(Color.clear)
                    .listRowInsets(EdgeInsets())
            }
        case .visible(let stats):
            Section {
                TotalsGrid(total: { stats.points(of: $0).last?.value ?? 0 }) { metric, tile in
                    // No link: a row of a form with several links opens all of them
                    Button {
                        compare(StatsComparison(username: person.username, color: person.color, stats: stats, metric: metric))
                    } label: {
                        tile
                    }
                }
                .listRowBackground(Color.clear)
                .listRowInsets(EdgeInsets())
            } header: {
                Text("Statistics")
            } footer: {
                Text("Tap a total to compare it with yours.")
            }
        case .hidden:
            Section("Statistics") {
                Label("\(person.username) doesn't share their stats with you.", systemImage: "eye.slash")
                    .foregroundStyle(.secondary)
            }
        case .failed(let message, let canRetry):
            Section("Statistics") {
                Label(message, systemImage: "chart.bar.xaxis")
                    .foregroundStyle(.secondary)
                if canRetry {
                    Button("Try again") { Task { await model.retry() } }
                }
            }
        }
    }
}

/// A button with its icon above its title
private struct ActionTile: View {

    let title: LocalizedStringKey
    let systemImage: String
    var isDestructive = false
    let action: () -> Void

    @Environment(UserSettings.self) private var userSettings

    var body: some View {
        Button(action: action) {
            VStack(spacing: 6) {
                Image(systemName: systemImage)
                    .font(.title3)
                    .frame(height: 24)
                Text(title)
                    .font(.caption.weight(.medium))
                    .lineLimit(1)
                    .minimumScaleFactor(0.7)
                    .padding(.horizontal, 6)
            }
            .foregroundStyle(isDestructive ? Color.red : userSettings.appColor)
            .frame(maxWidth: .infinity)
            .padding(.vertical, 12)
            .background(Color(.secondarySystemGroupedBackground), in: RoundedRectangle(cornerRadius: 14, style: .continuous))
        }
        .buttonStyle(.plain)
    }
}
