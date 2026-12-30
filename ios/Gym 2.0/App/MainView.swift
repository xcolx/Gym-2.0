//
//  MainView.swift
//  Gym 2.0
//
//  Created by Colin Rüegg on 14.08.24.
//

import SwiftUI
import SwiftData

struct MainView: View {
    
    @State var tabSelection: String = "Home"
    @State var workoutNavigationStackPath: [NavigationDestination] = []
    @Environment(\.modelContext) var context
    @Environment(\.scenePhase) private var scenePhase
    @Environment(SyncService.self) private var syncService
    @Environment(OpenedFriendLink.self) private var openedFriendLink
    @Environment(PushService.self) private var pushService
    
    @Environment(UserSettings.self) var userSettings
    
    @Query(
        filter: #Predicate <Workout> {$0.inProgress == true}
    ) var workouts: [Workout]
    
    @Query private var muscles: [Muscle]
    @Environment(\.imageService) private var imageService

    @State private var showsWorkoutChooser = false
    @State private var celebration: WorkoutCelebration?
    // The ended workout while asking whether to post it, after its celebration
    @State private var workoutToPost: Workout?
    @AppStorage(PostPrompt.key) private var asksToPost = true

    // Whether an exercise was being created when the app went to the background. Scene storage is restored after the
    // system ended the app in the background, but not after the user closed it in the app switcher, so only then is
    // the create view opened again with the input of CreateExerciseDraft.
    @SceneStorage("createsExercise") private var createsExercise = false
    @State private var restoredExerciseDraft: CreateExerciseDraft?

    
    private var showsRejectedChanges: Binding<Bool> {
        Binding(
            get: { !syncService.rejectedChanges.isEmpty },
            set: { if !$0 { syncService.dismissRejectedChanges() } }
        )
    }

    private var isShowingWorkout: Bool {
        shownWorkout(in: workoutNavigationStackPath) != nil
    }

    private func shownWorkout(in path: [NavigationDestination]) -> Workout? {
        for destination in path {
            if case .workout(let workout) = destination { return workout }
        }
        return nil
    }

    // Opens the workout in progress, or lets the user pick the one to continue if there are several. They are synced,
    // so e.g. one started on another device can be in progress as well. The user is asked again every time the
    // workout tab is opened, until only one is left.
    private func openWorkoutInProgress() {
        if workouts.count == 1, let workout = workouts.first {
            workoutNavigationStackPath = [.workout(workout)]
            tabSelection = "Workout"
        } else if workouts.count > 1 {
            showsWorkoutChooser = true
        }
    }

    // The workout of a tapped reminder to end it. If it isn't in progress here (anymore, or not synced yet), the workout
    // tab opens as usual.
    private func openRemindedWorkout(serverId: Int) {
        if let workout = workouts.first(where: { $0.serverId == serverId }) {
            workoutNavigationStackPath = [.workout(workout)]
        } else if tabSelection == "Workout" && !isShowingWorkout {
            // Selecting the tab again wouldn't open it, see onChange(of: tabSelection)
            openWorkoutInProgress()
        }
        tabSelection = "Workout"
    }

    private func offerPost(_ workout: Workout) {
        switch PostPrompt.decision(for: workout, autoPost: userSettings.autoPost, asks: asksToPost) {
        case .post: post(workout)
        case .ask: workoutToPost = workout
        case .nothing: break
        }
    }

    private func post(_ workout: Workout) {
        // It may have been deleted on another device while the question was shown
        guard !workout.isDeleted, workout.modelContext != nil else { return }
        WorkoutRepository(context: context).setPost(true, for: workout)
    }

    var body: some View {
        TabView(selection: $tabSelection){
            
            HomeView()
                .tabItem{
                        Image(systemName: "house.fill")
                        Text("Home")
                }
                .tag("Home")
            
            ChatsView()
                .tabItem{
                    // outlined: the tab bar fills its symbols otherwise
                    Image(systemName: "bubble.left.and.bubble.right")
                        .environment(\.symbolVariants, .none)
                    Text("Chat")
                }
                .tag("Chats")
            
            WorkoutView(navigationStackPath: $workoutNavigationStackPath)
                .tabItem{
                        Image(systemName: "figure.strengthtraining.traditional")
                        Text("Workout")
                }
                .tag("Workout")
            
            StatsView(tabSelection: $tabSelection, workoutNavigationStackPath: $workoutNavigationStackPath)
                .tabItem{
                    Image(systemName: "chart.xyaxis.line")
                    Text("Stats")
                }
                .tag("Stats")
            
            SettingsView()
                .tabItem{
                    Image(systemName: "gear")
                    Text("Settings")
                }
                .tag("Settings")
        }
        .tint(userSettings.appColor)
        // Above the tab bar, so that the emojis can fly to the stats tab
        .overlay {
            if let celebration {
                WorkoutCelebrationView(celebration: celebration) {
                    if self.celebration?.id == celebration.id {
                        self.celebration = nil
                    }
                }
                .id(celebration.id)
            }
        }
        .environment(\.celebrateWorkout, CelebrateWorkoutAction { minutes, badges in
            let screen = (UIApplication.shared.connectedScenes.first as? UIWindowScene)?.screen.bounds ?? .zero
            let target = UIApplication.shared.tabBarItemCenter(titled: String(localized: "Stats"))
                ?? CGPoint(x: screen.width * 0.7, y: screen.height - 50)
            celebration = WorkoutCelebration(durationMinutes: minutes, badges: badges, target: target)
        })
        .environment(\.offerPost, OfferPostAction { offerPost($0) })
        .alert(
            "Do you want to post this workout to your friends' feeds?",
            isPresented: Binding(get: { workoutToPost != nil && celebration == nil }, set: { if !$0 { workoutToPost = nil } }),
            presenting: workoutToPost
        ) { workout in
            Button("Yes") { post(workout) }
                .keyboardShortcut(.defaultAction)
            Button("Always") {
                userSettings.setAutoPost(true)
                post(workout)
            }
            Button("Never") { asksToPost = false }
            Button("No", role: .cancel) {}
        } message: { _ in
            Text("Your friends see its muscles, notes and exercises on Home. You can change your answer in the settings.")
        }
        // If the app was closed during a workout, the running workout is opened again
        .onAppear{
            openWorkoutInProgress()
            if createsExercise, let draft = CreateExerciseDraft.load() {
                restoredExerciseDraft = draft
            } else {
                CreateExerciseDraft.remove()
            }
            createsExercise = false
        }
        .fullScreenCover(item: $restoredExerciseDraft) { draft in
            CreateExerciseView(exercise: nil, deletedExercise: .constant(false), draft: draft)
        }
        // The chat tab opens the friends with the link
        .onChange(of: openedFriendLink.username, initial: true) { _, username in
            if username != nil {
                tabSelection = "Chats"
            }
        }
        // and the chat or the friends of a tapped notification. That a friend is working out opens Home, the reminder to
        // end a workout opens it.
        .onChange(of: pushService.openedRoute, initial: true) { _, route in
            switch route {
            case .home:
                pushService.openedRoute = nil
                tabSelection = "Home"
            case .workout(let id):
                pushService.openedRoute = nil
                openRemindedWorkout(serverId: id)
            case .chat, .friends:
                tabSelection = "Chats"
            case nil:
                break
            }
        }
        // Once the app is shown after the login, the user knows what it's about
        .task { await pushService.requestAuthorizationIfNeeded() }
        .background { AppBadge() }
        .onChange(of: tabSelection) {
            if tabSelection == "Workout" && !isShowingWorkout {
                openWorkoutInProgress()
            }
        }
        // tapping the Workout tab again pops its stack to the root, which would hide the running workout
        // without a way back. Ending or cancelling the workout finishes it before clearing the path.
        .onChange(of: workoutNavigationStackPath) { oldPath, newPath in
            guard let workout = shownWorkout(in: oldPath),
                  shownWorkout(in: newPath) == nil,
                  !workout.isDeleted, workout.modelContext != nil, workout.inProgress
            else { return }
            // in the next run loop: set during the pop, the stack keeps showing its root
            DispatchQueue.main.async {
                var transaction = Transaction()
                transaction.disablesAnimations = true
                withTransaction(transaction) {
                    workoutNavigationStackPath = oldPath
                }
            }
        }
        .inProgressWorkoutChooser(isPresented: $showsWorkoutChooser, title: "Several workouts are in progress", message: "Which one do you want to continue now?") { workout in
            workoutNavigationStackPath = [.workout(workout)]
            tabSelection = "Workout"
        }
        // after the login or the legacy import, and whenever the app comes back to the foreground.
        // A .task would sync a second time at launch, when the scene becomes active right after.
        .onChange(of: scenePhase, initial: true) {
            if scenePhase == .active {
                Task { await syncService.sync() }
            } else if scenePhase == .background {
                createsExercise = CreateExerciseDraft.isOpen
            }
        }
        // The highlighted bodies show their muscles right away, also after a sync changed the images
        .task(id: muscles.map(\.imageUrl).sorted()) {
            guard let imageService else { return }
            await MuscleMasks.preload(hashes: muscles.map(\.imageUrl), imageService: imageService)
        }
        .alert("Not saved", isPresented: showsRejectedChanges) {
            Button("OK", role: .cancel) {}
        } message: {
            Text(syncService.rejectedChanges.joined(separator: "\n\n"))
        }
    }
}

/// Keeps the badge of the app icon at the number of unread messages, over all chats like the backend counts them
private struct AppBadge: View {

    @Environment(PushService.self) private var pushService
    @Environment(AuthService.self) private var authService

    @Query private var chats: [Chat]
    @Query(filter: #Predicate<User> { $0.isCurrentUser }) private var currentUsers: [User]

    var body: some View {
        let currentUserId = currentUsers.first?.serverId ?? authService.currentUser?.id
        let unread = chats.reduce(0) { $0 + $1.unreadCount(currentUserId: currentUserId) }
        Color.clear
            .onChange(of: unread, initial: true) { pushService.setBadge(unread) }
    }
}
