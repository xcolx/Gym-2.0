//
//  RootView.swift
//  Gym 2.0
//
//  Created by Colin Rüegg on 05.10.2026.
//

import SwiftUI

/// Login first, then the import of the V2 data if there is any, then the welcome tutorial (OnboardingView) for users who
/// haven't seen it (TutorialService), then the app. Only the update screen once the backend no longer supports this app
/// version, and only the screen to accept the terms of use or the privacy policy once they changed since the user accepted
/// them. The links of the emails that open the app (EmailLink) show their sheet on top, signed in or not. A friend link
/// (FriendLink) opens the friends in the chat tab once signed in, a tapped push notification its chat (PushService).
struct RootView: View {

    /// Shown once after the launch, see CustomContainer
    let containerProblem: CustomContainer.Problem?
    @State private var showsContainerProblem = true
    @State private var emailLink: EmailLink?
    @State private var openedFriendLink = OpenedFriendLink()

    @Environment(AuthService.self) private var authService
    @Environment(LegacyImportService.self) private var legacyImportService
    @Environment(AppUpdateService.self) private var appUpdateService
    @Environment(LegalService.self) private var legalService
    @Environment(TutorialService.self) private var tutorialService
    @Environment(UserSettings.self) private var userSettings
    @Environment(PushService.self) private var pushService
    @Environment(\.scenePhase) private var scenePhase
    @Environment(\.openURL) private var openURL

    var body: some View {
        @Bindable var appUpdateService = appUpdateService
        Group {
            if appUpdateService.isUpdateRequired {
                UpdateRequiredView()
            } else {
                switch authService.state {
                case .signedOut:
                    AuthView()
                // While restoring, the stored session is used offline, like a signed in one
                case .restoring, .signedIn:
                    // Instead of the app and not on top of it, since an overlay would be below its open sheets
                    if let outdated = legalService.outdatedDocuments {
                        LegalUpdateView(outdated: outdated)
                    } else if legacyImportService.isPending {
                        LegacyImportView()
                    } else if tutorialService.isShown {
                        // Not before the documents to accept were checked, they would replace it right away
                        if !legalService.isFirstCheckPending {
                            OnboardingView { tutorialService.finish() }
                        }
                    } else {
                        MainView()
                    }
                }
            }
        }
        .onOpenURL { url in
            if let link = EmailLink(url: url) {
                emailLink = link
            } else if let username = FriendLink.username(of: url) {
                openedFriendLink.username = username
            }
        }
        // After the launch or login, and whenever the app comes back to the foreground
        .task(id: authService.state) {
            switch authService.state {
            case .signedIn:
                await pushService.refresh()
                await legalService.check()
            case .signedOut:
                pushService.didSignOut()
            case .restoring:
                break
            }
        }
        .onChange(of: scenePhase) {
            if scenePhase == .active {
                Task { await legalService.check() }
                if authService.state == .signedIn {
                    Task { await pushService.refresh() }
                }
            }
        }
        // If the tutorial was finished before the first sync stored the user
        .onChange(of: userSettings.tutorialSeen) { tutorialService.storeIfFinished() }
        .environment(openedFriendLink)
        .sheet(item: $emailLink) { link in
            EmailLinkView(model: EmailLinkViewModel(auth: authService, link: link))
        }
        .animation(.default, value: authService.state)
        .animation(.default, value: legacyImportService.isPending)
        .animation(.default, value: appUpdateService.isUpdateRequired)
        .animation(.default, value: legalService.outdatedDocuments)
        .animation(.default, value: tutorialService.isShown)
        .alert("Update available", isPresented: $appUpdateService.showsUpdateNotice) {
            Button("Later", role: .cancel) {}
            Button("Open the App Store") {
                openURL(AppUpdateService.appStoreURL)
            }
        } message: {
            Text("A new version of Gym 2.0 is available in the App Store.")
        }
        .alert(containerProblem?.title ?? "", isPresented: Binding(get: { containerProblem != nil && showsContainerProblem }, set: { showsContainerProblem = $0 })) {
            Button("OK", role: .cancel) {}
        } message: {
            Text(containerProblem?.message ?? "")
        }
    }
}
