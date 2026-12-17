//
//  OnboardingView.swift
//  Gym 2.0
//
//  Created by Colin Rüegg on 17.12.2026.
//

import SwiftUI
import SwiftData

/// The welcome tutorial before the app: a few pages that show the main features, and the settings to make the app
/// yours on the last one. It can be skipped on every page. Shown instead of the app and not on top of it (RootView).
struct OnboardingView: View {

    /// Called when the user finished or skipped the tutorial
    let onFinish: () -> Void

    @State private var page: OnboardingPage = .welcome
    @Environment(UserSettings.self) private var userSettings

    private var isLastPage: Bool {
        page == OnboardingPage.allCases.last
    }

    var body: some View {
        VStack(spacing: 0) {
            HStack {
                Spacer()
                Button("Skip", action: onFinish)
                    .font(.body.weight(.semibold))
                    .opacity(isLastPage ? 0 : 1)
                    .disabled(isLastPage)
            }
            .padding(.horizontal, 24)
            .frame(height: 44)

            TabView(selection: $page) {
                ForEach(OnboardingPage.allCases) { page in
                    OnboardingPageView(page: page)
                        .tag(page)
                }
            }
            .tabViewStyle(.page(indexDisplayMode: .never))

            VStack(spacing: 20) {
                PageIndicator(selection: $page)

                Button {
                    if isLastPage {
                        onFinish()
                    } else if let next = page.next {
                        withAnimation { page = next }
                    }
                } label: {
                    Text(isLastPage ? "Get started" : "Continue")
                        .contentTransition(.identity)
                }
                .buttonStyle(PrimaryButtonStyle())
            }
            .padding(.horizontal, 24)
            .padding(.top, 12)
            .padding(.bottom, 8)
            .frame(maxWidth: 500)
        }
        .background(Color(.systemGroupedBackground))
        .tint(userSettings.appColor)
    }
}

// MARK: - Pages

enum OnboardingPage: Int, CaseIterable, Identifiable {
    case welcome, workouts, trackingSets, exercises, progress, social, personalize

    var id: Int { rawValue }

    var next: OnboardingPage? {
        OnboardingPage(rawValue: rawValue + 1)
    }

    var title: String {
        switch self {
        case .welcome: "Welcome to Gym 2.0"
        case .workouts: "Start a workout"
        case .trackingSets: "Track your sets"
        case .exercises: "Exercise library"
        case .progress: "See your progress"
        case .social: "Train together"
        case .personalize: "Make it yours"
        }
    }

    var subtitle: String {
        switch self {
        case .welcome: "A free workout tracker without ads. Here's a quick look at what it can do."
        case .workouts: "Everything starts in the Workout tab."
        case .trackingSets: "During a workout you go through your exercises one by one."
        case .exercises: "Find out how an exercise is done and which muscles it trains."
        case .progress: "Home shows how much of your body you trained in your training cycle."
        case .social: "Chat with your friends and ask the AI about your training."
        case .personalize: "You can change all of this later in the settings."
        }
    }

    var features: [OnboardingFeature] {
        switch self {
        case .welcome: [
            OnboardingFeature(icon: .symbol("wifi.slash"), title: "Works offline", text: "Track your workouts anywhere. They sync once you're back online."),
            OnboardingFeature(icon: .symbol("laptopcomputer.and.iphone"), title: "On your iPhone and the web", text: "Sign in at gym2.app with the same account to use it in the browser."),
        ]
        case .workouts: [
            OnboardingFeature(icon: .symbol("plus"), title: "Free workout", text: "Pick your exercises and add more as you go."),
            OnboardingFeature(icon: .symbol("sparkles"), title: "Suggested", text: "Get a workout for the muscles you haven't trained this week, for the time and equipment you have."),
            OnboardingFeature(icon: .symbol("list.bullet.rectangle"), title: "Workout schemes", text: "Save the workouts you do often and start them with one tap."),
            OnboardingFeature(icon: .symbol("arrow.counterclockwise"), title: "Repeat a workout", text: "Start one of your past workouts again from the statistics."),
        ]
        case .trackingSets: [
            OnboardingFeature(icon: .symbol("square.and.pencil"), title: "Weight and reps", text: "Log every set as you do it."),
            OnboardingFeature(icon: .symbol("clock.arrow.circlepath"), title: "History", text: "See what you did the last times you trained the exercise."),
            OnboardingFeature(icon: .symbol("circle.circle"), title: "Plate calculator", text: "See which plates to put on the barbell."),
            OnboardingFeature(icon: .symbol("flag.checkered"), title: "End the workout", text: "See the muscles you trained and celebrate what you've done."),
        ]
        case .exercises: [
            OnboardingFeature(icon: .symbol("figure.arms.open"), title: "Muscles", text: "The main muscles are shown in red, the secondary ones in orange."),
            OnboardingFeature(icon: .symbol("hand.draw"), title: "Swipe through the images", text: "They play the movement like a flip book."),
            OnboardingFeature(icon: .symbol("note.text"), title: "Notes", text: "Keep a note on an exercise, e.g. the settings of a machine."),
            OnboardingFeature(icon: .symbol("plus.circle"), title: "Your own exercises", text: "Create the exercises that aren't in the library yet."),
        ]
        case .progress: [
            OnboardingFeature(icon: .symbol("chart.xyaxis.line"), title: "Statistics", text: "Your past workouts, the progress of each exercise and how you split your training."),
            OnboardingFeature(icon: .symbol("square.grid.3x3.fill"), title: "Activity", text: "Every day you trained in the last year at a glance."),
            OnboardingFeature(icon: .symbol("square.and.arrow.down"), title: "Import and export", text: "Bring your workouts along as JSON or CSV files, or take them with you."),
        ]
        case .social: [
            OnboardingFeature(icon: .symbol("person.2"), title: "Friends", text: "Add friends by their username, QR code or link."),
            OnboardingFeature(icon: .symbol("bubble.left.and.bubble.right"), title: "Chats", text: "Direct and group chats with photos."),
            OnboardingFeature(icon: .symbol("figure.wave"), title: "Working out together", text: "Your friends get a notification when you work out, unless you turn it off."),
            OnboardingFeature(icon: .asset("Gym-AI"), title: "AI chat", text: "Ask questions about your training."),
        ]
        case .personalize: []
        }
    }
}

struct OnboardingFeature: Identifiable {

    enum Icon {
        case symbol(String)
        case asset(String)
    }

    let icon: Icon
    let title: String
    let text: String

    var id: String { title }
}

private struct OnboardingPageView: View {

    let page: OnboardingPage

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 12) {
                OnboardingHero(page: page)
                    .frame(height: 220)
                    .frame(maxWidth: .infinity)
                    .padding(.bottom, 8)

                Text(page.title)
                    .font(.largeTitle.bold())
                Text(page.subtitle)
                    .foregroundStyle(.secondary)
                    .padding(.bottom, 8)

                if page == .personalize {
                    OnboardingSettings()
                } else {
                    VStack(alignment: .leading, spacing: 18) {
                        ForEach(page.features) { feature in
                            FeatureRow(feature: feature)
                        }
                    }
                    .padding()
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .cardBackground()
                }
            }
            .padding(.horizontal, 24)
            // the arc of the gauge reaches a bit above its frame, the scroll view would cut it off
            .padding(.top, 8)
            .padding(.bottom, 16)
            .frame(maxWidth: 500)
            .frame(maxWidth: .infinity)
        }
    }
}

private struct FeatureRow: View {

    let feature: OnboardingFeature

    var body: some View {
        HStack(alignment: .top, spacing: 14) {
            icon
                .frame(width: 36, height: 36)
                .accessibilityHidden(true)
            // On iOS 26.5 SwiftUI measured the text "Track your workouts anywhere. Everything syncs once you're
            // online again." a line shorter than it draws it and cut it off ("…"), in any layout of this row. Check
            // that a changed text isn't cut off.
            VStack(alignment: .leading, spacing: 2) {
                Text(feature.title)
                    .font(.headline)
                Text(feature.text)
                    .font(.subheadline)
                    .foregroundStyle(.secondary)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        }
        .accessibilityElement(children: .combine)
    }

    @ViewBuilder
    private var icon: some View {
        switch feature.icon {
        case .symbol(let name):
            Image(systemName: name)
                .font(.body.weight(.semibold))
                .foregroundStyle(.tint)
                .frame(maxWidth: .infinity, maxHeight: .infinity)
                .background(.tint.opacity(0.15), in: Circle())
        case .asset(let name):
            Image(name)
                .resizable()
                .scaledToFill()
                .clipShape(Circle())
        }
    }
}

// MARK: - Heroes

/// The picture at the top of a page. The pages about exercises and progress show the real body of the app with the
/// muscles of well-known exercises of the library, or a symbol before the first sync loaded them.
private struct OnboardingHero: View {

    let page: OnboardingPage

    @Query(filter: #Predicate<Exercise> { $0.verified }, sort: \Exercise.name) private var exercises: [Exercise]
    @Query private var muscles: [Muscle]

    /// The first exercise of the library whose name contains one of these
    private static let demoExerciseNames = ["bench press", "squat", "pull-up", "deadlift"]

    private func demoExercise(_ name: String) -> Exercise? {
        exercises.first { $0.name.localizedCaseInsensitiveContains(name) && !$0.primaryMuscleIds.isEmpty }
    }

    var body: some View {
        switch page {
        case .welcome:
            Image("Icon_image")
                .resizable()
                .scaledToFit()
                .frame(width: 120, height: 120)
                .clipShape(RoundedRectangle(cornerRadius: 27, style: .continuous))
                .shadow(color: .black.opacity(0.15), radius: 12, y: 6)
                .frame(maxHeight: .infinity)
        case .exercises:
            if let exercise = demoExercise(Self.demoExerciseNames[0]) ?? exercises.first(where: { !$0.primaryMuscleIds.isEmpty }) {
                let worked = [exercise].musclesWorked(in: muscles)
                VStack(spacing: 8) {
                    HighlightedBodyView(primaryMuscles: worked.primary, secondaryMuscles: worked.secondary)
                    Text(exercise.name)
                        .font(.footnote.weight(.semibold))
                        .foregroundStyle(.secondary)
                }
                .accessibilityHidden(true)
            } else {
                SymbolHero(systemImage: "books.vertical.fill")
            }
        case .progress:
            let demo = Self.demoExerciseNames.prefix(2).compactMap(demoExercise)
            if !demo.isEmpty, !muscles.isEmpty {
                let worked = demo.musclesWorked(in: muscles)
                MuscleCoverageGaugeView(percentage: Int((Double(worked.primary.count) / Double(muscles.count) * 100).rounded())) {
                    HighlightedBodyView(primaryMuscles: worked.primary, secondaryMuscles: worked.secondary)
                }
                .accessibilityHidden(true)
            } else {
                SymbolHero(systemImage: "chart.xyaxis.line")
            }
        case .workouts:
            SymbolHero(systemImage: "figure.strengthtraining.traditional")
        case .trackingSets:
            SymbolHero(systemImage: "dumbbell.fill")
        case .social:
            SymbolHero(systemImage: "bubble.left.and.bubble.right.fill")
        case .personalize:
            SymbolHero(systemImage: "paintpalette.fill")
        }
    }
}

/// A large symbol on a circle in the app color
private struct SymbolHero: View {

    let systemImage: String

    @Environment(UserSettings.self) private var userSettings

    var body: some View {
        Image(systemName: systemImage)
            .font(.system(size: 64, weight: .medium))
            .foregroundStyle(userSettings.appColorForeground)
            .frame(width: 150, height: 150)
            .background(userSettings.appColor.gradient, in: Circle())
            .shadow(color: userSettings.appColor.opacity(0.3), radius: 16, y: 8)
            .frame(maxHeight: .infinity)
            .accessibilityHidden(true)
    }
}

// MARK: - Settings

/// The settings of the last page, the same as in the settings tab. They are stored on the server, so they can only be
/// changed once the first sync loaded the current user.
private struct OnboardingSettings: View {

    @Environment(UserSettings.self) private var userSettings

    var body: some View {
        VStack(alignment: .leading, spacing: 18) {
            VStack(alignment: .leading, spacing: 12) {
                SettingsLabel("App color", systemImage: "paintpalette")
                AppColorSwatches()
            }

            Divider()

            unitPicker("Weight", systemImage: "scalemass", metric: "kg", imperial: "lbs", selection: Binding(get: { userSettings.weightUnit }, set: { userSettings.setWeightUnit($0) }))
            unitPicker("Distance", systemImage: "ruler", metric: "m", imperial: "ft", selection: Binding(get: { userSettings.distanceUnit }, set: { userSettings.setDistanceUnit($0) }))

            Divider()

            VStack(alignment: .leading, spacing: 6) {
                Stepper(value: Binding(get: { userSettings.trainingCycleDays }, set: { userSettings.setTrainingCycleDays($0) }), in: UserSettings.trainingCycleRange) {
                    LabeledContent {
                        Text(userSettings.trainingCycleDays == 1 ? "1 day" : "\(userSettings.trainingCycleDays) days")
                            .monospacedDigit()
                    } label: {
                        SettingsLabel("Training cycle", systemImage: "calendar.badge.clock")
                    }
                }
                Text("The days in which you train all your muscles once.")
                    .font(.footnote)
                    .foregroundStyle(.secondary)
            }
        }
        .padding()
        .frame(maxWidth: .infinity, alignment: .leading)
        .cardBackground()
        .disabled(!userSettings.isAvailable)
        .overlay(alignment: .bottom) {
            if !userSettings.isAvailable {
                ProgressView()
                    .frame(maxHeight: .infinity)
            }
        }
    }

    private func unitPicker(_ title: String, systemImage: String, metric: String, imperial: String, selection: Binding<UnitSystem>) -> some View {
        LabeledContent {
            AppColorSegmentedPicker(options: [UnitSystem.metric, .imperial], selection: selection) { $0 == .metric ? metric : imperial }
                .frame(width: 120)
        } label: {
            SettingsLabel(title, systemImage: systemImage)
        }
    }
}

// MARK: - Page indicator

/// The dots below the pages, the current one wider and in the app color. Tapping a dot opens its page.
private struct PageIndicator: View {

    @Binding var selection: OnboardingPage

    var body: some View {
        HStack(spacing: 8) {
            ForEach(OnboardingPage.allCases) { page in
                let isSelected = page == selection
                Capsule()
                    .fill(isSelected ? AnyShapeStyle(.tint) : AnyShapeStyle(Color(.systemFill)))
                    .frame(width: isSelected ? 22 : 8, height: 8)
                    .contentShape(Rectangle().inset(by: -6))
                    .onTapGesture {
                        withAnimation { selection = page }
                    }
            }
        }
        .animation(.snappy, value: selection)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("Page \(selection.rawValue + 1) of \(OnboardingPage.allCases.count)")
    }
}
