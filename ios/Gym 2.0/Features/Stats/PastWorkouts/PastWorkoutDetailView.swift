//
//  PastWorkoutDetailView.swift
//  Gym 2.0
//
//  Created by Colin Rüegg on 21.08.2024.
//

import SwiftData
import SwiftUI

struct PastWorkoutDetailView: View {

    let workout: Workout

    @Binding var tabSelection: String
    @Binding var workoutNavigationStackPath: [NavigationDestination]

    @Environment(\.modelContext) private var context

    var body: some View {
        PastWorkoutDetailContentView(
            vm: PastWorkoutDetailViewModel(workouts: WorkoutRepository(context: context)),
            workout: workout,
            tabSelection: $tabSelection,
            workoutNavigationStackPath: $workoutNavigationStackPath
        )
    }
}

private struct PastWorkoutDetailContentView: View {

    @State private var vm: PastWorkoutDetailViewModel
    @State var workout: Workout

    @State var showDeleteAlert: Bool = false
    @State var showContinueAlert: Bool = false
    @State var showNotContinueAlert: Bool = false
    @State var showNotRepeatAlert: Bool = false

    @State var showSheet: Bool = false
    @State private var showSchemeSheet = false

    /// The image of the workout while the share sheet shows it
    @State private var sharedImage: SharedFile?
    @State private var isMakingShareImage = false
    @State private var madeShareImages: [URL] = []

    @Environment(\.modelContext) var context
    @Environment(\.dismiss) private var dismiss
    @Environment(\.colorScheme) private var colorScheme
    @Environment(\.imageService) private var imageService
    @Environment(UserSettings.self) var userSettings

    @Binding var tabSelection: String
    @Binding var workoutNavigationStackPath: [NavigationDestination]

    // The view model is created once, later ones of the parent's body are discarded
    init(vm: PastWorkoutDetailViewModel, workout: Workout, tabSelection: Binding<String>, workoutNavigationStackPath: Binding<[NavigationDestination]>) {
        _vm = State(initialValue: vm)
        _workout = State(initialValue: workout)
        _tabSelection = tabSelection
        _workoutNavigationStackPath = workoutNavigationStackPath
    }

    var body: some View {
        let musclesTrained = workout.musclesTrained()
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                Text(workout.date.formatted(.dateTime.weekday(.wide).day().month(.wide).year().hour().minute()))
                    .font(.subheadline)
                    .foregroundStyle(.secondary)
                    .padding(.horizontal, 4)

                // The body with the totals of the workout next to it
                HStack(alignment: .center, spacing: 16) {
                    HighlightedBodyView(primaryMuscles: musclesTrained.0, secondaryMuscles: musclesTrained.1)
                        .frame(width: 130)
                    LazyVGrid(columns: [GridItem(.flexible(), alignment: .leading), GridItem(.flexible(), alignment: .leading)], alignment: .leading, spacing: 14) {
                        ForEach(summaryLines().filter { $0.title != String(localized: "Date") }, id: \.title) { line in
                            VStack(alignment: .leading, spacing: 2) {
                                Text(line.title)
                                    .font(.caption)
                                    .foregroundStyle(.secondary)
                                    .lineLimit(1)
                                Text(line.value)
                                    .font(.headline)
                                    .fontDesign(.rounded)
                                    .lineLimit(1)
                                    .minimumScaleFactor(0.6)
                            }
                            .accessibilityElement(children: .combine)
                        }
                    }
                }
                .padding()
                .frame(maxWidth: .infinity, alignment: .leading)
                .cardBackground()

                WorkoutNotesCard(notes: workout.notes)

                PastWorkoutExerciseList(workout: workout)
            }
            .padding()
        }
        .background(Color(.systemGroupedBackground))
        .safeAreaInset(edge: .bottom) {
            Button(action: repeatWorkout) {
                Label("Repeat workout", systemImage: "arrow.counterclockwise")
                    .font(.headline)
                    .foregroundStyle(userSettings.appColorForeground)
                    .frame(maxWidth: .infinity, minHeight: 50)
                    .background(userSettings.appColor, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
            }
            .padding(.horizontal)
            .padding(.vertical, 8)
        }
        .navigationTitle(workout.name)
        .toolbar {
            ToolbarItem(placement: .topBarTrailing) {
                Button(action: shareWorkout) {
                    Label("Share workout", systemImage: "square.and.arrow.up")
                }
                .disabled(isMakingShareImage)
            }
            ToolbarItem(placement: .topBarTrailing) {
                Menu {
                    Button("Continue workout", systemImage: "play") {
                        showContinueAlert = true
                    }
                    Button("Edit workout", systemImage: "pencil") {
                        showSheet = true
                    }
                    Button("Save to your workouts", systemImage: "plus.square.on.square") {
                        showSchemeSheet = true
                    }
                    if workout.post == true {
                        Button("Remove from feed", systemImage: "rectangle.stack.badge.minus") {
                            vm.togglePost(workout)
                        }
                    } else {
                        Button("Add to feed", systemImage: "rectangle.stack.badge.plus") {
                            vm.togglePost(workout)
                        }
                    }
                    Divider()
                    Button(role: .destructive) {
                        showDeleteAlert = true
                    } label: {
                        // The menu would draw the icon in the app color, like the others
                        Label {
                            Text("Delete workout")
                        } icon: {
                            Image(uiImage: UIImage(systemName: "trash")!.withTintColor(.systemRed, renderingMode: .alwaysOriginal))
                        }
                    }
                } label: {
                    Label("More", systemImage: "ellipsis")
                }
            }
        }
        .alert("Delete this workout?", isPresented: $showDeleteAlert) {
            Button("Delete", role: .destructive) {
                vm.delete(workout)
                dismiss()
            }
            Button("Cancel", role: .cancel) {}
        } message: {
            Text("If you delete this workout all of the progress you made will be deleted from the statistics as well.")
        }
        .alert("Continue this workout?", isPresented: $showContinueAlert) {
            Button("Continue", action: continueWorkout)
            Button("Cancel", role: .cancel) {}
        } message: {
            Text("You can continue with this workout if you accidentally ended it.")
        }
        .alert("Can't continue this workout", isPresented: $showNotContinueAlert) {
            Button("OK", role: .cancel) {}
        } message: {
            Text("You cannot continue a workout if another workout is already in progress.")
        }
        .alert("Can't repeat this workout", isPresented: $showNotRepeatAlert) {
            Button("OK", role: .cancel) {}
        } message: {
            Text("You cannot repeat a workout if another workout is already in progress.")
        }
        .fullScreenCover(isPresented: $showSheet, content: {
            EditPastWorkoutView(workout: workout, container: context.container)
        })
        // A new workout scheme with the name and the exercises of this workout, which can still be changed. Above
        // this screen and not in the workout tab, which would show a workout in progress instead.
        .fullScreenCover(isPresented: $showSchemeSheet) {
            NavigationStack {
                AddSchemeWorkoutView(localName: workout.name, localExercises: vm.exercisesDone(in: workout), showsCancel: true)
            }
        }
        // The file is removed once it was shared or the sheet was closed
        .sheet(item: $sharedImage, onDismiss: removeSharedImages) { image in
            ShareSheet(items: [image.url]) {
                sharedImage = nil
            }
            .ignoresSafeArea()
        }
    }

    // Makes the image of the workout and opens the share sheet with it
    func shareWorkout() {
        guard !isMakingShareImage else { return }
        isMakingShareImage = true
        let content = WorkoutShareImageContent(workout: workout, summaryLines: summaryLines(), weightUnit: userSettings.weightUnit, distanceUnit: userSettings.distanceUnit)
        let musclesTrained = workout.musclesTrained()
        Task {
            let file = await WorkoutShareImageView.renderFile(content: content, musclesTrained: musclesTrained, colorScheme: colorScheme, imageService: imageService)
            isMakingShareImage = false
            if let file {
                madeShareImages.append(file)
                sharedImage = SharedFile(url: file)
            }
        }
    }

    func removeSharedImages() {
        for file in madeShareImages {
            try? FileManager.default.removeItem(at: file.deletingLastPathComponent())
        }
        madeShareImages = []
    }
    
    func continueWorkout() {
        if vm.continueWorkout(workout) {
            tabSelection = "Workout"
            workoutNavigationStackPath = [.workout(workout)]
            dismiss()
        } else {
            // after the continue alert is gone
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.5) {
                showNotContinueAlert = true
            }
        }
    }
    
    // Opens the free workout with the same name and exercises in the workout tab, where it can still be changed
    func repeatWorkout() {
        guard let exercises = vm.exercisesToRepeat(workout) else {
            showNotRepeatAlert = true
            return
        }
        tabSelection = "Workout"
        workoutNavigationStackPath = [.repeatedWorkout(name: workout.name, exercises: exercises)]
        dismiss()
    }
    
    // Time and sets, and the metrics tracked by at least one of the exercises of the workout
    func summaryLines() -> [(title: String, value: String)] {
        let summary = StatsCalculator.summary(of: [workout])
        var lines: [(title: String, value: String)] = [
            (String(localized: "Date"), formatDate(date: workout.date)),
            (String(localized: "Time trained"), StatsSummary.formatDuration(minutes: summary.duration)),
            (String(localized: "Sets"), "\(summary.sets)")
        ]
        if summary.reps.isTracked {
            lines.append((String(localized: "Reps"), "\(Int(summary.reps.total))"))
        }
        if workout.workoutExercises.contains(where: { $0.reps != nil && $0.weights != nil }) {
            lines.append((String(localized: "Volume"), userSettings.weightUnit.formatVolume(kilograms: summary.volume)))
        }
        if summary.time.isTracked {
            lines.append((String(localized: "Exercise time"), StatsSummary.formatTime(seconds: summary.time.total)))
        }
        if summary.intensity.isTracked {
            lines.append((String(localized: "Avg intensity"), summary.intensity.average.map(StatsSummary.formatIntensity) ?? "–"))
        }
        if summary.distance.isTracked {
            lines.append((String(localized: "Distance"), userSettings.distanceUnit.formatDistance(meters: summary.distance.total)))
        }
        return lines
    }
}

/// The exercises of the workout as cards with every set. The sets that were a record when the workout was done have a
/// trophy, also if they were beaten since. A view of its own, so that the records are only computed again when the
/// workouts change, not for every alert of the screen.
private struct PastWorkoutExerciseList: View {

    let workout: Workout

    var body: some View {
        // Reading a deleted workout crashes, the screen is still shown while it's dismissed
        if !workout.isGone {
            let workoutExercises = workout.workoutExercises.sorted { $0.index < $1.index }
            let records = records(of: workoutExercises)
            ForEach(workoutExercises) { workoutExercise in
                VStack(alignment: .leading, spacing: 8) {
                    ExerciseNameText(name: workoutExercise.exercise?.name ?? "", verified: workoutExercise.exercise?.verified == true)
                        .font(.headline)
                    Grid(alignment: .leading, horizontalSpacing: 12, verticalSpacing: 4) {
                        ForEach(0..<workoutExercise.entryCount, id: \.self) { set in
                            GridRow {
                                Text("\(set + 1)")
                                    .foregroundStyle(.secondary)
                                    .monospacedDigit()
                                    .gridColumnAlignment(.trailing)
                                RecordEntryView(
                                    workoutExercise: workoutExercise,
                                    entry: set,
                                    records: workoutExercise.exercise.flatMap { records[$0.persistentModelID] },
                                    trophyAfter: true
                                )
                            }
                        }
                    }
                    .font(.subheadline)
                }
                .padding()
                .frame(maxWidth: .infinity, alignment: .leading)
                .cardBackground()
            }
        }
    }

    /// The records back then, once per exercise
    private func records(of workoutExercises: [WorkoutExercise]) -> [PersistentIdentifier: PersonalRecords] {
        var records: [PersistentIdentifier: PersonalRecords] = [:]
        for exercise in workoutExercises.compactMap(\.exercise) where !exercise.isGone && records[exercise.persistentModelID] == nil {
            records[exercise.persistentModelID] = PersonalRecords(of: exercise, asOf: workout)
        }
        return records
    }
}

/// A file the share sheet shows
private struct SharedFile: Identifiable {
    let url: URL
    var id: URL { url }
}
