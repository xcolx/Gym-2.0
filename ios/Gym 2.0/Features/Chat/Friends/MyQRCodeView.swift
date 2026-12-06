//
//  MyQRCodeView.swift
//  Gym 2.0
//
//  Created by Colin Rüegg on 06.12.2026.
//

import SwiftUI
import SwiftData

/// The QR code of the user's friend link to show to others, the link to copy and the share button
struct MyQRCodeView: View {

    @Query(filter: #Predicate<User> { $0.isCurrentUser }) private var currentUsers: [User]

    @Environment(UserSettings.self) private var userSettings
    @Environment(\.dismiss) private var dismiss

    @State private var copied = false

    var body: some View {
        NavigationStack {
            Group {
                if let user = currentUsers.first {
                    content(user: user)
                } else {
                    ProgressView()
                }
            }
            .navigationTitle("My QR code")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .confirmationAction) {
                    Button("Done") { dismiss() }
                }
            }
        }
    }

    /// Without scrolling: the QR code is 300 pt and only shrinks on screens too short for everything
    private func content(user: User) -> some View {
        let link = FriendLink.url(username: user.username)
        let inviteText = FriendLink.inviteText(username: user.username)
        return VStack(spacing: 20) {
            VStack(spacing: 16) {
                HStack(spacing: 12) {
                    ProfileIconView(hash: user.profileIconUrl, size: 44, color: user.schemeColor)
                    Text(user.username)
                        .font(.title3.weight(.semibold))
                        .lineLimit(1)
                }
                QRCodeImage(text: link.absoluteString, color: userSettings.appColor)
                    .shadow(color: .black.opacity(0.12), radius: 12, y: 4)
                    .frame(maxWidth: 300, maxHeight: 300)
                    .accessibilityLabel("QR code of \(user.username)")
                Text("Show this code to others so they can find you.")
                    .font(.subheadline)
                    .foregroundStyle(.secondary)
                    .multilineTextAlignment(.center)
            }
            // gets the space first, the QR code shrinks only on small screens
            .layoutPriority(1)

            Spacer(minLength: 0)

            VStack(alignment: .leading, spacing: 6) {
                Text("Your link")
                    .font(.footnote)
                    .foregroundStyle(.secondary)
                    .padding(.horizontal, 16)
                HStack(spacing: 12) {
                    Text(link.absoluteString)
                        .foregroundStyle(.secondary)
                        .lineLimit(1)
                        .truncationMode(.middle)
                        .textSelection(.enabled)
                    Spacer(minLength: 0)
                    Button {
                        UIPasteboard.general.string = inviteText
                        copied = true
                    } label: {
                        Label(copied ? "Copied" : "Copy link", systemImage: copied ? "checkmark" : "doc.on.doc")
                            .font(.body.weight(.medium))
                    }
                    .buttonStyle(.borderless)
                    .sensoryFeedback(.success, trigger: copied) { _, new in new }
                }
                .padding(.horizontal, 16)
                .frame(minHeight: 44)
                .background(Color(.secondarySystemGroupedBackground), in: RoundedRectangle(cornerRadius: 20, style: .continuous))
                Text("Send the link to someone who isn't next to you.")
                    .font(.footnote)
                    .foregroundStyle(.secondary)
                    .padding(.horizontal, 16)
            }

            ShareLink(item: inviteText) {
                Label("Share", systemImage: "square.and.arrow.up")
            }
            .buttonStyle(PrimaryButtonStyle())
        }
        .padding(.horizontal)
        .padding(.top, 8)
        .padding(.bottom)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(Color(.systemGroupedBackground))
        .task(id: copied) {
            guard copied else { return }
            try? await Task.sleep(for: .seconds(1.5))
            copied = false
        }
    }
}
