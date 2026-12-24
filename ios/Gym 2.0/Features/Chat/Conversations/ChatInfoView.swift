//
//  ChatInfoView.swift
//  Gym 2.0
//
//  Created by Colin Rüegg on 14.10.2026.
//

import SwiftUI
import SwiftData
import PhotosUI

/// The members of a group with the friend actions for them, and its name and image. Only its admins can change its name
/// and image, make it public or private, add and remove members of a private group, make other members admins and
/// delete it. All changes need a connection.
///
/// A direct chat has no info of its own, only the profile of the other member.
struct ChatInfoView: View {

    let chat: Chat
    @Binding var path: NavigationPath

    @Environment(\.modelContext) private var context
    @Environment(\.friendService) private var friendService
    @Environment(\.chatService) private var chatService
    @Environment(SyncService.self) private var syncService
    @Environment(AuthService.self) private var authService

    @Query(filter: #Predicate<User> { $0.isCurrentUser }) private var currentUsers: [User]

    /// The other member of a direct chat. Kept, since the chat is deleted from its profile.
    @State private var otherId: Int?

    var body: some View {
        if let otherId = otherId ?? currentOtherId {
            UserProfileView(userId: otherId, isOpenedFromChat: true, path: $path)
                .onAppear { self.otherId = otherId }
        } else {
            groupInfo
        }
    }

    private var currentOtherId: Int? {
        guard chat.modelContext != nil, !chat.isDeleted else { return nil }
        return chat.otherMemberId(currentUserId: currentUsers.first?.serverId ?? authService.currentUser?.id)
    }

    private var groupInfo: some View {
        let chats = ChatRepository(context: context)
        return ChatInfoContentView(model: ChatInfoViewModel(
            chat: chat,
            chatService: chatService,
            syncService: syncService,
            actions: .make(friendService: friendService, chatService: chatService, syncService: syncService, users: UserRepository(context: context), chats: chats),
            chats: chats,
            close: { path = NavigationPath() },
            open: { path.append(ChatRoute.chat($0)) }
        ), openProfile: { path.append(ChatRoute.user(id: $0)) })
    }
}

private struct ChatInfoContentView: View {

    @State private var model: ChatInfoViewModel
    let openProfile: (_ userId: Int) -> Void

    @Environment(\.chatService) private var chatService
    @Environment(SyncService.self) private var syncService
    @Environment(AuthService.self) private var authService
    @Environment(UserSettings.self) private var userSettings
    @AppStorage(MutedChats.key) private var mutedChats = MutedChats()

    @Query private var users: [User]
    @Query(filter: #Predicate<User> { $0.isCurrentUser }) private var currentUsers: [User]

    // The view model is created once, later ones of the parent's body are discarded
    init(model: ChatInfoViewModel, openProfile: @escaping (_ userId: Int) -> Void) {
        _model = State(initialValue: model)
        self.openProfile = openProfile
    }

    private var chat: Chat { model.chat }

    private var currentUserId: Int? {
        currentUsers.first?.serverId ?? authService.currentUser?.id
    }

    private var membership: ChatMembership {
        ChatMembership(chat: chat, currentUserId: currentUserId)
    }

    var body: some View {
        // Removed by a sync, e.g. after the user was removed from the group
        if chat.modelContext == nil || chat.isDeleted {
            ContentUnavailableView("Chat not available", systemImage: "bubble.left.and.exclamationmark.bubble.right", description: Text("You're no longer a member of this chat."))
        } else {
            content
        }
    }

    private var content: some View {
        @Bindable var model = model
        let users = User.byServerId(users)
        let membership = membership
        return Form {
            Section {
                header(users: users)
            }
            .listRowBackground(Color.clear)

            if membership.isAdmin {
                groupSection
            }

            Section {
                if membership.isAdmin && !chat.isPublic {
                    Button {
                        model.showsAddMembers = true
                    } label: {
                        HStack(spacing: 12) {
                            Image(systemName: "person.badge.plus")
                                .font(.body.weight(.medium))
                                .foregroundStyle(userSettings.appColor)
                                .frame(width: 40, height: 40)
                                .background(userSettings.appColor.opacity(0.15), in: Circle())
                            Text("Add members")
                                .foregroundStyle(userSettings.appColor)
                        }
                    }
                }
                ForEach(membership.sortedMembers(users: users), id: \.userId) { member in
                    memberRow(member, user: users[member.userId])
                }
            } header: {
                Text(chat.members.count == 1 ? "1 member" : "\(chat.members.count) members")
            } footer: {
                if let message = model.message {
                    Text(message)
                }
            }

            Section {
                Toggle(isOn: Binding(get: { mutedChats.contains(chat.serverId) }, set: { muted in Task { await model.setMuted(muted) } })) {
                    SettingsLabel("Mute", systemImage: "bell.slash")
                }
                .disabled(model.isChangingMuted)
            } footer: {
                Text("You won't get notifications of new messages in this chat.")
            }

            Section {
                Button("Report group…", systemImage: "exclamationmark.bubble", role: .destructive) {
                    model.reportTarget = .chat(id: chat.serverId, name: chat.name ?? String(localized: "Group"))
                }
                Button(role: .destructive) {
                    model.confirmation = .leave
                } label: {
                    HStack {
                        Label("Leave group", systemImage: "rectangle.portrait.and.arrow.right")
                        if model.isLeaving {
                            Spacer()
                            ProgressView()
                        }
                    }
                }
                .disabled(model.isLeaving || model.isDeleting)
                if membership.isAdmin {
                    Button(role: .destructive) {
                        model.confirmation = .delete
                    } label: {
                        HStack {
                            Label("Delete group", systemImage: "trash")
                            if model.isDeleting {
                                Spacer()
                                ProgressView()
                            }
                        }
                    }
                    .disabled(model.isLeaving || model.isDeleting)
                }
            }
            .foregroundStyle(.red)
        }
        .sheet(isPresented: $model.showsAddMembers) {
            AddMembersView(model: AddMembersViewModel(chat: chat, chatService: chatService, syncService: syncService))
        }
        .navigationTitle(chat.title(users: users, currentUserId: currentUserId))
        .navigationBarTitleDisplayMode(.inline)
        .onAppear { model.onAppear() }
        // Not a .task(id:): resetting the selection would cancel it and with it the upload
        .onChange(of: model.selectedPhoto) {
            guard let item = model.selectedPhoto else { return }
            model.selectedPhoto = nil
            Task { await model.uploadGroupImage(from: item) }
        }
        .alert("Something went wrong", isPresented: Binding(get: { model.errorMessage != nil }, set: { if !$0 { model.errorMessage = nil } })) {
            Button("OK", role: .cancel) {}
        } message: {
            Text(model.errorMessage ?? "")
        }
        .confirmationDialog(model.confirmationTitle(), isPresented: Binding(get: { model.confirmation != nil }, set: { if !$0 { model.confirmation = nil } }), titleVisibility: .visible, presenting: model.confirmation) { confirmation in
            switch confirmation {
            case .remove(let id, _):
                Button("Remove friend", role: .destructive) { Task { await model.removeFriend(id: id) } }
            case .removeFromGroup(let id, _):
                Button("Remove from group", role: .destructive) { Task { await model.removeFromGroup(id) } }
            case .leave:
                Button("Leave group", role: .destructive) { Task { await model.leave(currentUserId: currentUserId) } }
            case .delete:
                Button("Delete group", role: .destructive) { Task { await model.delete() } }
            case .block(let id, let username):
                Button("Block", role: .destructive) { Task { await model.block(id: id) } }
                Button("Block and report…", role: .destructive) {
                    model.reportTarget = .user(id: id, username: username, blocks: true)
                }
            }
        } message: { confirmation in
            switch confirmation {
            case .remove:
                Text("You can't send each other messages in your direct chat anymore until you're friends again.")
            case .block:
                Text("They can't send you friend requests or direct messages anymore, and your direct chat with them is hidden. You can unblock them in the settings.")
            case .removeFromGroup:
                Text("They can't see the group anymore. An admin can add them again.")
            case .leave:
                let rejoin = chat.isPublic || chat.members.count <= 1
                    ? String(localized: "You can join it again in the public groups, as long as it has members.")
                    : String(localized: "Only an admin can add you again.")
                Text(membership.isOnlyAdmin && chat.members.count > 1
                     ? rejoin + " " + String(localized: "You're its only admin, so a random member becomes admin.")
                     : rejoin)
            case .delete:
                Text("The group and all its messages are deleted for all members.")
            }
        }
        .reportAlert(for: $model.reportTarget) { id, _ in
            try await model.blockAfterReport(id: id)
        }
    }

    // MARK: - Header

    /// The large image with the name, and what kind of group it is below
    private func header(users: [Int: User]) -> some View {
        @Bindable var model = model
        let title = chat.title(users: users, currentUserId: currentUserId)
        let subtitle = (chat.isPublic ? String(localized: "Public group") : String(localized: "Private group")) + " · " + String(localized: "\(chat.members.count) members")
        return VStack(spacing: 10) {
            if membership.isAdmin {
                PhotosPicker(selection: $model.selectedPhoto, matching: .images, photoLibrary: .shared()) {
                    ChatImageView(chat: chat, users: users, currentUserId: currentUserId, size: 96, opensPhotoViewer: false)
                        .overlay {
                            if model.isSavingGroup {
                                Circle()
                                    .fill(.black.opacity(0.35))
                                ProgressView()
                                    .tint(.white)
                            }
                        }
                        .overlay(alignment: .bottomTrailing) {
                            Image(systemName: "camera.fill")
                                .font(.caption.weight(.semibold))
                                .foregroundStyle(userSettings.appColorForeground)
                                .frame(width: 30, height: 30)
                                .background(userSettings.appColor, in: Circle())
                                .overlay { Circle().strokeBorder(Color(.systemGroupedBackground), lineWidth: 3) }
                        }
                }
                .buttonStyle(.plain)
                .disabled(model.isSavingGroup)
                .accessibilityLabel("Change group image")
            } else {
                ChatImageView(chat: chat, users: users, currentUserId: currentUserId, size: 96)
            }
            VStack(spacing: 2) {
                Text(title)
                    .font(.title2.bold())
                    .multilineTextAlignment(.center)
                Text(subtitle)
                    .font(.subheadline)
                    .foregroundStyle(.secondary)
            }
        }
        .frame(maxWidth: .infinity)
        .padding(.vertical, 4)
    }

    // MARK: - Group

    /// The name, the image and the visibility of the group, only for its admins
    private var groupSection: some View {
        @Bindable var model = model
        return Section {
            HStack {
                TextField("Group name", text: $model.name)
                    .submitLabel(.done)
                    .onSubmit(saveName)
                if model.isSavingGroup {
                    ProgressView()
                } else if model.nameChanged {
                    Button("Save", action: saveName)
                        .fontWeight(.semibold)
                        .disabled(!model.canSaveName)
                }
            }
            HStack {
                Toggle(isOn: Binding(get: { chat.isPublic }, set: { isPublic in Task { await model.setPublic(isPublic) } })) {
                    SettingsLabel("Public", systemImage: "globe")
                }
                .disabled(model.isChangingPublic)
                if model.isChangingPublic {
                    ProgressView()
                }
            }
            if chat.imageUrl != nil {
                Button("Remove group image", systemImage: "photo.badge.minus", role: .destructive) {
                    Task { await model.removeGroupImage() }
                }
                .foregroundStyle(.red)
                .disabled(model.isSavingGroup)
            }
        } header: {
            Text("Group")
        } footer: {
            Text(chat.isPublic
                 ? "Everyone can find and join the group. Members can't be added or removed."
                 : "Only its members can see the group, and its admins can add and remove members.")
        }
    }

    private func saveName() {
        Task { await model.saveName() }
    }

    // MARK: - Members

    @ViewBuilder
    private func memberRow(_ member: ChatMember, user: User?) -> some View {
        let userId = member.userId
        let username = user?.username ?? String(localized: "Unknown user")
        let membership = membership
        let details = [userId == currentUserId ? String(localized: "You") : nil, membership.relation(to: user)].compactMap { $0 }
        HStack(spacing: 12) {
            ProfileIconView(hash: user?.profileIconUrl ?? "", size: 40, color: user?.schemeColor, imageHash: user?.profileImageUrl, profileLink: userId == currentUserId || user == nil ? nil : .init(username: username) { openProfile(userId) })
            VStack(alignment: .leading, spacing: 1) {
                Text(username)
                    .lineLimit(1)
                if !details.isEmpty {
                    Text(details.joined(separator: " · "))
                        .font(.caption)
                        .foregroundStyle(.secondary)
                }
            }
            Spacer(minLength: 8)
            if membership.isAdmin(member) {
                Text("Admin")
                    .font(.caption2.weight(.semibold))
                    .foregroundStyle(userSettings.appColor)
                    .padding(.horizontal, 8)
                    .padding(.vertical, 3)
                    .background(userSettings.appColor.opacity(0.15), in: Capsule())
            }
            if model.busyIds.contains(userId) {
                ProgressView()
                    .frame(width: 28)
            } else if (userId != currentUserId && user != nil) || membership.canRemove(userId) || membership.adminChange(for: member) != nil {
                Menu {
                    memberActions(member, user: user, username: username)
                } label: {
                    Image(systemName: "ellipsis.circle")
                        .font(.title3)
                        .frame(width: 28)
                }
                .accessibilityLabel("Actions for \(username)")
            }
        }
        .accessibilityElement(children: .combine)
    }

    @ViewBuilder
    private func memberActions(_ member: ChatMember, user: User?, username: String) -> some View {
        let userId = member.userId
        let membership = membership
        if userId != currentUserId, let user, !user.isBlocked {
            if user.isFriend {
                Button("Message", systemImage: "bubble.left") {
                    Task { await model.openDirectChat(with: userId) }
                }
                Button("Remove friend", systemImage: "person.badge.minus", role: .destructive) {
                    model.confirmation = .remove(id: userId, username: username)
                }
            } else {
                Button("Add friend", systemImage: "person.badge.plus") {
                    Task { await model.sendRequest(to: userId) }
                }
            }
            Button("Block", systemImage: "hand.raised", role: .destructive) {
                model.confirmation = .block(id: userId, username: username)
            }
        }
        if userId != currentUserId, user != nil {
            Button("Report…", systemImage: "exclamationmark.bubble", role: .destructive) {
                model.reportTarget = .user(id: userId, username: username)
            }
        }
        if let makesAdmin = membership.adminChange(for: member) {
            Button(makesAdmin ? "Make admin" : "Remove admin", systemImage: makesAdmin ? "checkmark.shield" : "xmark.shield") {
                Task { await model.setAdmin(makesAdmin, userId: userId) }
            }
        }
        if membership.canRemove(userId) {
            Button("Remove from group", systemImage: "person.crop.circle.badge.minus", role: .destructive) {
                model.confirmation = .removeFromGroup(id: userId, username: username)
            }
        }
    }
}

/// Adds friends that aren't members yet to a private group
private struct AddMembersView: View {

    @State private var model: AddMembersViewModel

    @Environment(\.dismiss) private var dismiss

    @Query(filter: #Predicate<User> { $0.isFriend }, sort: \User.username) private var friends: [User]

    init(model: AddMembersViewModel) {
        _model = State(initialValue: model)
    }

    var body: some View {
        let candidates = model.candidates(from: friends)
        NavigationStack {
            List(candidates) { friend in
                Button {
                    model.toggle(friend)
                } label: {
                    HStack(spacing: 12) {
                        ProfileIconView(hash: friend.profileIconUrl, size: 36, color: friend.schemeColor, imageHash: friend.profileImageUrl)
                        Text(friend.username)
                            .foregroundStyle(.primary)
                        Spacer()
                        Image(systemName: model.selectedIds.contains(friend.serverId) ? "checkmark.circle.fill" : "circle")
                    }
                }
            }
            .overlay {
                if candidates.isEmpty {
                    ContentUnavailableView("No friends to add", systemImage: "person.2", description: Text("All your friends are already in the group."))
                }
            }
            .navigationTitle("Add members")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Cancel") { dismiss() }
                }
                ToolbarItem(placement: .confirmationAction) {
                    if model.isAdding {
                        ProgressView()
                    } else {
                        Button("Add", action: add)
                            .disabled(model.selectedIds.isEmpty)
                    }
                }
            }
            .alert("Could not add the members", isPresented: Binding(get: { model.errorMessage != nil }, set: { if !$0 { model.errorMessage = nil } })) {
                Button("OK", role: .cancel) {}
            } message: {
                Text(model.errorMessage ?? "")
            }
        }
    }

    private func add() {
        Task {
            if await model.add(from: friends) {
                dismiss()
            }
        }
    }
}
