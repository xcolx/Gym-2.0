//
//  SettingsView.swift
//  Gym 2.0
//
//  Created by Colin Rüegg on 14.08.24.
//

import SwiftUI
import SwiftData

struct SettingsView: View {

    @Environment(UserSettings.self) var userSettings
    @AppStorage(AppTheme.storageKey) private var theme: AppTheme = .system
    @AppStorage(PostPrompt.key) private var asksToPost = true

    @Query(filter: #Predicate<User> { $0.isCurrentUser }) private var currentUsers: [User]
    @Query(filter: #Predicate<User> { $0.isBlocked }) private var blockedUsers: [User]

    var body: some View {
        NavigationStack {
            Form {
                if let user = currentUsers.first {
                    Section {
                        AccountProfileLink(user: user)
                    }
                }

                // Can only be changed once the first sync loaded the current user
                trainingSection
                    .disabled(!userSettings.isAvailable)
                trainingCycleSection
                    .disabled(!userSettings.isAvailable)
                notificationsSection
                appearanceSection
                languageSection
                privacySection
                    .disabled(!userSettings.isAvailable)

                AboutSection()

                if currentUsers.first != nil {
                    LogoutSection()
                }

                Section {
                } footer: {
                    Text("Gym 2.0 \(version)")
                        .frame(maxWidth: .infinity)
                }
            }
            .navigationTitle("Settings")
        }
    }

    /// Like "3.0.2 (3)"
    private var version: String {
        let info = Bundle.main.infoDictionary
        let version = info?["CFBundleShortVersionString"] as? String ?? ""
        let build = info?["CFBundleVersion"] as? String ?? ""
        return "\(version) (\(build))"
    }

    // MARK: - Training

    private var trainingSection: some View {
        Section {
            BodyweightRow()
            unitPicker("Weight", systemImage: "scalemass", metric: "kg", imperial: "lbs", selection: Binding(get: { userSettings.weightUnit }, set: { userSettings.setWeightUnit($0) }))
            PlateSetLink()
            unitPicker("Distance", systemImage: "ruler", metric: "m", imperial: "ft", selection: Binding(get: { userSettings.distanceUnit }, set: { userSettings.setDistanceUnit($0) }))
        } header: {
            Text("Training")
        } footer: {
            Text("Your bodyweight is used as the weight of bodyweight exercises. The barbell is the bar and the plates the plate calculator loads.")
        }
    }

    // Below the training section, with the explanation as its footer
    private var trainingCycleSection: some View {
        Section {
            Stepper(value: Binding(get: { userSettings.trainingCycleDays }, set: { userSettings.setTrainingCycleDays($0) }), in: UserSettings.trainingCycleRange) {
                LabeledContent {
                    Text(userSettings.trainingCycleDays == 1 ? "1 day" : "\(userSettings.trainingCycleDays) days")
                        .monospacedDigit()
                } label: {
                    SettingsLabel("Training cycle", systemImage: "calendar.badge.clock")
                }
            }
        } footer: {
            Text("The days in which you train all your muscles once. Home shows the muscles you trained in this time, so the body fills up again with every workout of your cycle. The default is \(UserSettings.defaultTrainingCycleDays) days.")
        }
    }

    private func unitPicker(_ title: LocalizedStringKey, systemImage: String, metric: String, imperial: String, selection: Binding<UnitSystem>) -> some View {
        LabeledContent {
            AppColorSegmentedPicker(options: [UnitSystem.metric, .imperial], selection: selection) { $0 == .metric ? metric : imperial }
                .frame(width: 120)
        } label: {
            SettingsLabel(title, systemImage: systemImage)
        }
    }

    // MARK: - Notifications

    private var notificationsSection: some View {
        Section {
            NotificationsRow()
            // Stored on the server, can only be changed once the first sync loaded the current user
            Group {
                Toggle(isOn: Binding(get: { userSettings.notifyFriendRequests }, set: { userSettings.setNotifyFriendRequests($0) })) {
                    SettingsLabel("Friend requests", systemImage: "person.badge.plus")
                }
                Toggle(isOn: Binding(get: { userSettings.notifyMessages }, set: { userSettings.setNotifyMessages($0) })) {
                    SettingsLabel("Chat messages", systemImage: "bubble.left")
                }
                Toggle(isOn: Binding(get: { userSettings.notifyFriendWorkouts }, set: { userSettings.setNotifyFriendWorkouts($0) })) {
                    SettingsLabel("Friends working out", systemImage: "figure.strengthtraining.traditional")
                }
                Toggle(isOn: Binding(get: { userSettings.notifyWorkoutReminders }, set: { userSettings.setNotifyWorkoutReminders($0) })) {
                    SettingsLabel("Workout reminders", systemImage: "timer")
                }
            }
            .disabled(!userSettings.isAvailable)
        } footer: {
            Text("Friend requests include accepted ones, chat messages the groups you're added to. You can also mute a single chat in its info. Friends working out: when a friend has been training for 5 minutes and you haven't started a workout that day, at most 3 a day. Workout reminders: when your workout hasn't changed for 20 minutes, in case you forgot to end it.")
        }
    }

    // MARK: - Appearance

    private var appearanceSection: some View {
        Section {
            VStack(alignment: .leading, spacing: 12) {
                SettingsLabel("App color", systemImage: "paintpalette")
                AppColorSwatches()
            }
            .padding(.vertical, 4)
            .disabled(!userSettings.isAvailable)

            // Only stored on the device, so it can always be changed
            LabeledContent {
                AppColorSegmentedPicker(options: AppTheme.allCases, selection: $theme) { $0.title }
                    .frame(width: 190)
            } label: {
                SettingsLabel("Theme", systemImage: "circle.lefthalf.filled")
            }
        } header: {
            Text("Appearance")
        }
    }

    // MARK: - Language

    private var languageSection: some View {
        Section {
            AppLanguagePicker()
            DataLanguagePicker()
                .disabled(!userSettings.isAvailable)
        } header: {
            Text("Language")
        } footer: {
            Text("The app language is the language of the app, its notifications and emails. The exercise language is the language of the names and descriptions of the exercises, muscles and equipment, e.g. English if you know them from the gym in English.")
        }
    }

    // MARK: - Privacy and data

    private var privacySection: some View {
        Section {
            NavigationLink {
                BlockedUsersView()
            } label: {
                LabeledContent {
                    Text("\(blockedUsers.count)")
                } label: {
                    SettingsLabel("Blocked users", systemImage: "hand.raised")
                }
            }
            Toggle(isOn: Binding(get: { userSettings.shareWorkouts }, set: { userSettings.setShareWorkouts($0) })) {
                SettingsLabel("Tell friends when I work out", systemImage: "figure.wave")
            }
            Picker(selection: Binding(get: { userSettings.shareStats }, set: { userSettings.setShareStats($0) })) {
                ForEach(ShareStats.allCases, id: \.self) { shareStats in
                    Text(shareStats.title).tag(shareStats)
                }
            } label: {
                SettingsLabel("Who can see your stats", systemImage: "chart.bar.xaxis")
            }
            Toggle(isOn: Binding(get: { userSettings.autoPost }, set: { userSettings.setAutoPost($0) })) {
                SettingsLabel("Post workouts automatically", systemImage: "rectangle.stack.badge.person.crop")
            }
            // Only stored on the device, "Never" turns it off
            if !userSettings.autoPost {
                Toggle(isOn: $asksToPost) {
                    SettingsLabel("Ask to post after a workout", systemImage: "questionmark.bubble")
                }
            }
            SyncLink()
        } header: {
            Text("Privacy and data")
        } footer: {
            Text("Your friends get a notification once you've been training for 5 minutes, unless they turned it off. Your stats are the totals of your workouts and how they grew, without the workouts themselves. Only your friends see the workouts you post, with their muscles, notes and exercises.")
        }
    }
}

private extension ShareStats {
    var title: LocalizedStringKey {
        switch self {
        case .noOne: "No one"
        case .friends: "Friends"
        case .everyone: "Everyone"
        }
    }
}

// MARK: - Bodyweight

private struct BodyweightRow: View {

    @Environment(UserSettings.self) var userSettings

    @State private var text = ""
    @FocusState private var isFocused: Bool

    private var unit: UnitSystem {
        userSettings.weightUnit
    }

    /// The entered number, also with a comma as the decimal separator (e.g. a German keyboard)
    private var value: Double? {
        Double(text.latinDigits.replacingOccurrences(of: ",", with: "."))
    }

    /// The server takes 0 < kg < 1000
    private var isValid: Bool {
        guard let value else { return text.isEmpty }
        let kilograms = unit.kilograms(fromEnteredWeight: value)
        return kilograms > 0 && kilograms < 1000
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 4) {
            HStack {
                SettingsLabel("Bodyweight", systemImage: "figure.stand")
                Spacer()
                TextField("–", text: $text)
                    .focused($isFocused)
                    .keyboardType(.decimalPad)
                    .multilineTextAlignment(.trailing)
                    .frame(width: 80)
                    .foregroundStyle(isValid ? Color.primary : Color.red)
                Text(unit.weightSymbol)
                    .foregroundStyle(.secondary)
            }
            if !isValid {
                Text("Enter a weight between 0 and \(UnitSystem.number(unit.weight(fromKilograms: 1000), maxDecimals: 0)) \(unit.weightSymbol).")
                    .font(.footnote)
                    .foregroundStyle(.red)
            }
        }
        .onAppear(perform: showStoredValue)
        .onChange(of: unit) { showStoredValue() }
        // e.g. pulled from the server, but not while the user is typing
        .onChange(of: userSettings.bodyweight) {
            if !isFocused { showStoredValue() }
        }
        .onChange(of: isFocused) {
            if !isFocused { showStoredValue() }
        }
        .onChange(of: text) {
            guard isFocused, isValid, let value else { return }
            userSettings.setBodyweight(unit.kilograms(fromEnteredWeight: value))
        }
    }

    private func showStoredValue() {
        text = userSettings.bodyweight.map { UnitSystem.number(unit.weight(fromKilograms: $0), maxDecimals: 1) } ?? ""
    }
}

// MARK: - App color

/// A choice of colors that work as the app color, and the color picker for any other. Also on the last page of the
/// tutorial (OnboardingView).
struct AppColorSwatches: View {

    private static let presets = ["#FF0000", "#FF9500", "#FFCC00", "#34C759", "#00C7BE", "#007AFF", "#5856D6", "#AF52DE", "#FF2D55"]

    @Environment(UserSettings.self) var userSettings

    private var isCustom: Bool {
        !Self.presets.contains(userSettings.schemeColor.uppercased())
    }

    var body: some View {
        HStack(spacing: 0) {
            ForEach(Self.presets, id: \.self) { hex in
                let isSelected = userSettings.schemeColor.uppercased() == hex
                Button {
                    userSettings.setColor(Color(hex: hex)!)
                } label: {
                    Circle()
                        .fill(Color(hex: hex)!)
                        .frame(width: 26, height: 26)
                        .padding(3)
                        .overlay {
                            if isSelected {
                                Circle().strokeBorder(Color.primary.opacity(0.8), lineWidth: 2)
                            }
                        }
                        .frame(maxWidth: .infinity)
                }
                .buttonStyle(.plain)
                .accessibilityLabel(hex)
                .accessibilityAddTraits(isSelected ? .isSelected : [])
            }

            // Any other color, with a ring like the selected presets while one is chosen
            ColorPicker("Other color", selection: Binding(get: { userSettings.appColor }, set: { userSettings.setColor($0) }), supportsOpacity: false)
                .labelsHidden()
                .padding(3)
                .overlay {
                    if isCustom {
                        Circle().strokeBorder(Color.primary.opacity(0.8), lineWidth: 2)
                    }
                }
                .frame(maxWidth: .infinity)
        }
    }
}

// MARK: - Sync

/// Opens the state of the sync, with the problems in red
private struct SyncLink: View {

    @Environment(SyncService.self) private var syncService

    var body: some View {
        NavigationLink {
            SyncView()
        } label: {
            LabeledContent {
                if !syncService.problems.isEmpty {
                    Text(syncService.problems.count == 1 ? "1 problem" : "\(syncService.problems.count) problems")
                        .foregroundStyle(.red)
                } else {
                    switch syncService.state {
                    case .idle: Text("Up to date")
                    case .syncing: Text("Syncing…")
                    case .failed: Text("Failed").foregroundStyle(.red)
                    }
                }
            } label: {
                SettingsLabel("Sync", systemImage: "arrow.triangle.2.circlepath")
            }
        }
    }
}

/// The state of the sync, the manual resync and what is out of sync
private struct SyncView: View {

    @Environment(SyncService.self) private var syncService

    @State private var isResyncing = false
    @State private var didFinish = false

    var body: some View {
        Form {
            Section {
                LabeledContent("Status") {
                    switch syncService.state {
                    case .idle: Text("Up to date")
                    case .syncing: Text("Syncing…")
                    case .failed: Text("Failed").foregroundStyle(.red)
                    }
                }
                if let lastSyncDate = syncService.lastSyncDate {
                    LabeledContent("Last synced") {
                        Text(lastSyncDate, format: .relative(presentation: .named))
                    }
                }
                if case .failed(let message) = syncService.state {
                    Text(message)
                        .font(.footnote)
                        .foregroundStyle(.red)
                }
            }

            if !syncService.problems.isEmpty {
                Section {
                    NavigationLink {
                        SyncProblemsView()
                    } label: {
                        LabeledContent {
                            Text("\(syncService.problems.count)")
                                .foregroundStyle(.red)
                        } label: {
                            Label("Sync problems", systemImage: "exclamationmark.triangle.fill")
                                .foregroundStyle(.red)
                        }
                    }
                }
            }

            Section {
                Button {
                    Task {
                        isResyncing = true
                        didFinish = false
                        await syncService.resync()
                        isResyncing = false
                        didFinish = true
                    }
                } label: {
                    HStack {
                        Text("Resync everything")
                        Spacer()
                        if isResyncing {
                            ProgressView()
                        }
                    }
                }
                .disabled(isResyncing)
            } footer: {
                if didFinish, case .failed(let message) = syncService.state {
                    Text("The resync failed: \(message)")
                        .foregroundStyle(.red)
                } else if didFinish {
                    Text("Everything was reloaded from the server.")
                } else {
                    Text("Uploads all changes that are not on the server yet and then loads everything again. Use it if something seems out of sync.")
                }
            }
        }
        .navigationTitle("Sync")
        .navigationBarTitleDisplayMode(.inline)
    }
}

// MARK: - About

private struct AboutSection: View {

    private static let email = "gym2@colinrueegg.com"

    @Environment(\.openURL) private var openURL
    /// The web page or email to open once the user confirmed leaving the app
    @State private var pendingURL: URL?

    var body: some View {
        Section {
            Button {
                pendingURL = URL(string: "mailto:\(Self.email)")
            } label: {
                LinkRow(title: "Contact and feedback", systemImage: "envelope")
            }
            Button {
                pendingURL = URL(string: "https://github.com/xcolx/Gym-2.0")
            } label: {
                LinkRow(title: "Source code", systemImage: "chevron.left.forwardslash.chevron.right")
            }
            Button {
                pendingURL = AppLanguage.webPage("tos")
            } label: {
                LinkRow(title: "Terms of use", systemImage: "doc.text")
            }
            Button {
                pendingURL = AppLanguage.webPage("privacy")
            } label: {
                LinkRow(title: "Privacy policy", systemImage: "lock.shield")
            }
        } header: {
            Text("About")
        }
        .alert("Leave Gym 2.0?", isPresented: Binding(get: { pendingURL != nil }, set: { if !$0 { pendingURL = nil } })) {
            Button("Open") {
                if let pendingURL { openURL(pendingURL) }
            }
            Button("Cancel", role: .cancel) {}
        } message: {
            Text(pendingURL?.scheme == "mailto" ? "This opens your mail app to write an email to \(Self.email)." : "This opens the page in your browser.")
        }
    }
}

private struct LinkRow: View {
    let title: LocalizedStringKey
    let systemImage: String

    var body: some View {
        HStack {
            SettingsLabel(title, systemImage: systemImage)
            Spacer()
            Image(systemName: "arrow.up.forward")
                .font(.footnote.weight(.semibold))
                .foregroundStyle(.tertiary)
        }
    }
}

// MARK: - Language

/// The language of the app. iOS reads it when the app starts, so a new one is shown after the next start, which the
/// alert says. The Settings app shows and changes the same choice. Also in the tutorial (OnboardingView).
struct AppLanguagePicker: View {

    @State private var chosen = AppLanguage.chosen
    @State private var restartLanguage: String?

    var body: some View {
        Picker(selection: Binding(get: { chosen }, set: choose)) {
            Text("Device language").tag(String?.none)
            ForEach(AppLanguage.available, id: \.self) { code in
                Text(AppLanguage.name(of: code)).tag(Optional(code))
            }
        } label: {
            SettingsLabel("App language", systemImage: "globe")
        }
        .alert("Restart Gym 2.0", isPresented: Binding(get: { restartLanguage != nil }, set: { if !$0 { restartLanguage = nil } })) {
            Button("OK") {}
        } message: {
            if let restartLanguage {
                Text("The app is shown in \(restartLanguage) the next time you open it. Close it in the app switcher to restart it now.")
            }
        }
    }

    private func choose(_ code: String?) {
        guard code != chosen else { return }
        chosen = code
        AppLanguage.choose(code)
        // The language the app will start in: the chosen one, or the device's that the app has
        let next = code ?? Bundle.preferredLocalizations(from: AppLanguage.available, forPreferences: Locale.preferredLanguages).first ?? AppLanguage.english
        if next != AppLanguage.code {
            restartLanguage = AppLanguage.name(of: next)
        }
    }
}

/// The language of the exercises, muscles and equipment the server delivers. A change is pushed with the next sync,
/// which then loads them again in it. Also in the tutorial (OnboardingView).
struct DataLanguagePicker: View {

    @Environment(UserSettings.self) private var userSettings
    @Environment(SyncService.self) private var syncService

    var body: some View {
        Picker(selection: Binding(get: { userSettings.dataLanguage }, set: choose)) {
            ForEach(AppLanguage.available, id: \.self) { code in
                Text(AppLanguage.name(of: code)).tag(code)
            }
        } label: {
            SettingsLabel("Exercise language", systemImage: "character.book.closed")
        }
    }

    private func choose(_ language: String) {
        guard language != userSettings.dataLanguage else { return }
        userSettings.setDataLanguage(language)
        Task { await syncService.sync() }
    }
}

// MARK: - Notifications

/// Asks for the permission the first time, then opens the notification settings of the app in the Settings app
private struct NotificationsRow: View {

    @Environment(PushService.self) private var pushService
    @Environment(\.openURL) private var openURL

    private var status: String {
        switch pushService.authorization {
        case .authorized, .provisional, .ephemeral: String(localized: "On")
        case .denied: String(localized: "Off")
        default: ""
        }
    }

    var body: some View {
        Button {
            if pushService.authorization == .notDetermined {
                Task { await pushService.requestAuthorizationIfNeeded() }
            } else if let url = URL(string: UIApplication.openNotificationSettingsURLString) {
                openURL(url)
            }
        } label: {
            LabeledContent {
                Text(status)
            } label: {
                SettingsLabel("Notifications", systemImage: "bell")
            }
        }
    }
}
