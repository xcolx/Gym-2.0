//
//  PostView.swift
//  Gym 2.0
//
//  Created by Colin Rüegg on 30.12.2026.
//

import SwiftUI

/// A posted workout: who did it, the body with its muscles, the notes and the exercises, with the congrats and the
/// comments below
struct PostView: View {

    let post: PostDTO
    let primaryMuscles: [Muscle]
    let secondaryMuscles: [Muscle]
    let onCongratulate: () -> Void
    let onComment: () -> Void
    /// Opens the profile, nil for the own posts
    var onOpenUser: (() -> Void)? = nil
    /// Takes the post back, only for the own posts
    var onRemove: (() -> Void)? = nil

    /// The exercises shown until the user asks for all
    static let maxExercises = 5

    @Environment(UserSettings.self) private var userSettings
    @State private var showsAllExercises = false

    var body: some View {
        VStack(alignment: .leading, spacing: 14) {
            header

            Text(post.name)
                .font(.title3.bold())

            if !primaryMuscles.isEmpty || !secondaryMuscles.isEmpty {
                HighlightedBodyView(primaryMuscles: primaryMuscles, secondaryMuscles: secondaryMuscles)
                    .frame(height: 210)
                    .frame(maxWidth: .infinity)
                    .accessibilityElement(children: .ignore)
                    .accessibilityLabel("Muscles")
                    .accessibilityValue((primaryMuscles + secondaryMuscles).map(\.name).formatted(.list(type: .and)))
            }

            if let notes = post.notes {
                Text(notes)
                    .font(.subheadline)
                    .fixedSize(horizontal: false, vertical: true)
            }

            if !post.exercises.isEmpty {
                exercises
            }

            Divider()

            actions
        }
        .padding()
        .frame(maxWidth: .infinity, alignment: .leading)
        .cardBackground()
    }

    private var header: some View {
        HStack(spacing: 10) {
            ProfileIconView(
                hash: post.user.profileIconUrl,
                size: 42,
                color: post.user.schemeColor,
                imageHash: post.user.profileImageUrl,
                profileLink: onOpenUser.map { .init(username: post.user.username, open: $0) }
            )
            VStack(alignment: .leading, spacing: 1) {
                PostUsername(username: post.user.username, onOpen: onOpenUser)
                    .font(.headline)
                Text(verbatim: "\(post.date.formatted(date: .abbreviated, time: .shortened)) · \(StatsSummary.formatDuration(minutes: post.duration))")
                    .font(.caption)
                    .foregroundStyle(.secondary)
            }
            Spacer(minLength: 0)
            if let onRemove {
                Menu {
                    Button("Remove post", systemImage: "trash", role: .destructive, action: onRemove)
                } label: {
                    Image(systemName: "ellipsis")
                        .foregroundStyle(.secondary)
                        .frame(width: 36, height: 36)
                        .contentShape(Rectangle())
                }
                .accessibilityLabel("More")
            }
        }
    }

    private var exercises: some View {
        // one more than the cap is shown as well, the button would take the same room
        let isCapped = !showsAllExercises && post.exercises.count > Self.maxExercises + 1
        let shown = isCapped ? Array(post.exercises.prefix(Self.maxExercises)) : post.exercises
        return VStack(alignment: .leading, spacing: 8) {
            ForEach(Array(shown.enumerated()), id: \.offset) { _, exercise in
                HStack(spacing: 10) {
                    Text(exercise.name)
                        .lineLimit(1)
                    Spacer(minLength: 0)
                    Text("\(exercise.sets) sets")
                        .foregroundStyle(.secondary)
                        .layoutPriority(1)
                }
                .accessibilityElement(children: .combine)
            }
            if isCapped {
                Button("Show \(post.exercises.count - Self.maxExercises) more exercises") {
                    withAnimation(.easeInOut(duration: 0.2)) { showsAllExercises = true }
                }
                .foregroundStyle(userSettings.appColor)
                .buttonStyle(.plain)
            }
        }
        .font(.subheadline)
    }

    private var actions: some View {
        HStack(spacing: 10) {
            Button(action: onCongratulate) {
                HStack(spacing: 6) {
                    Text(verbatim: "💪")
                        // gray until it's pressed
                        .grayscale(post.congratulated ? 0 : 1)
                        .opacity(post.congratulated ? 1 : 0.55)
                        .scaleEffect(post.congratulated ? 1.15 : 1)
                    if post.congrats > 0 {
                        Text("\(post.congrats)")
                            .contentTransition(.numericText(value: Double(post.congrats)))
                    }
                }
                .modifier(PostActionStyle(tint: post.congratulated ? userSettings.appColor : nil))
            }
            .animation(.spring(duration: 0.3, bounce: 0.5), value: post.congratulated)
            .sensoryFeedback(.impact, trigger: post.congratulated) { _, congratulated in congratulated }
            .accessibilityLabel("Congratulate")
            .accessibilityValue("\(post.congrats)")
            .accessibilityAddTraits(post.congratulated ? .isSelected : [])

            Button(action: onComment) {
                HStack(spacing: 6) {
                    Image(systemName: "bubble.right")
                    if post.comments > 0 {
                        Text("\(post.comments)")
                    }
                }
                .modifier(PostActionStyle(tint: nil))
            }
            .accessibilityLabel("Comments")
            .accessibilityValue("\(post.comments)")
        }
        .buttonStyle(.plain)
    }
}

/// The username at a post or comment, which opens the profile like the profile icon next to it
struct PostUsername: View {

    let username: String
    /// Nil for the current user
    let onOpen: (() -> Void)?

    var body: some View {
        if let onOpen {
            Button(action: onOpen) { text }
                .buttonStyle(.plain)
        } else {
            text
        }
    }

    private var text: some View {
        Text(username)
            .lineLimit(1)
    }
}

/// The capsule of the buttons below a post, tinted while it's lit up
private struct PostActionStyle: ViewModifier {

    let tint: Color?

    func body(content: Content) -> some View {
        content
            .font(.subheadline.weight(.medium))
            .monospacedDigit()
            .padding(.horizontal, 14)
            .frame(height: 36)
            .background(tint?.opacity(0.22) ?? Color(.tertiarySystemFill), in: Capsule())
            .overlay { Capsule().strokeBorder(tint ?? .clear, lineWidth: 1.5) }
            .contentShape(Capsule())
    }
}
