//
//  ExercisesView.swift
//  Gym 2.0
//
//  Created by Colin Rüegg on 17.08.2024.
//

import SwiftUI
import SwiftData

/// All exercises to pick from for a workout, filtered and searched. Tapping an exercise adds it to the picked ones,
/// again with every tap, since an exercise can be in a workout more than once. "Add" appends them in the picked order
/// to `exerciseList` and closes the sheet.
struct ExercisesView: View {

    @Binding var showExercisesView: Bool
    @Binding var exerciseList: [Exercise]

    /// In the order they were picked, the same exercise more than once if it was picked again
    @State private var picked: [Exercise] = []
    @State private var path: [Exercise] = []

    @State private var showCreateExerciseSheet: Bool = false

    @Environment(UserSettings.self) private var userSettings

    var body: some View {
        NavigationStack(path: $path) {
            ExerciseBrowser(onCreate: { showCreateExerciseSheet = true }) { exercise, label in
                exerciseRow(exercise, label: label)
            }
            // By value, see StatsRoute
            .navigationDestination(for: Exercise.self) { exercise in
                ExerciseDetailView(exercise: exercise, picked: $picked)
            }
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Cancel") { showExercisesView = false }
                }
            }
            .bottomActionBar {
                if !picked.isEmpty {
                    Button {
                        picked.removeAll()
                    } label: {
                        Text("Clear")
                            .font(.headline)
                            .frame(height: 52)
                            .padding(.horizontal, 16)
                            .background(Color(.secondarySystemFill), in: RoundedRectangle(cornerRadius: 16, style: .continuous))
                    }
                    .buttonStyle(.plain)
                }
                Button(action: add) {
                    Text(picked.isEmpty ? "Tap exercises to add them" : picked.count == 1 ? "Add 1 exercise" : "Add \(picked.count) exercises")
                }
                .buttonStyle(PrimaryButtonStyle())
                .disabled(picked.isEmpty)
            }
            .animation(.snappy(duration: 0.2), value: picked.isEmpty)
        }
        // A tap on a row picks the exercise, which only the small badge shows
        .sensoryFeedback(trigger: picked.count) { old, new in
            new > old ? .increase : .decrease
        }
        // Not on a view inside the stack: its presentations are created anew when the app goes to the background,
        // which lost the input of the exercise being created
        .fullScreenCover(isPresented: $showCreateExerciseSheet) {
            CreateExerciseView(exercise: nil, deletedExercise: Binding.constant(false))
        }
    }

    private func add() {
        exerciseList.append(contentsOf: picked)
        showExercisesView = false
    }

    // MARK: - Rows

    private func exerciseRow(_ exercise: Exercise, label: ExerciseRowLabel) -> some View {
        let positions = picked.indices.filter { picked[$0] == exercise }.map { $0 + 1 }
        return HStack(spacing: 12) {
            HStack(spacing: 12) {
                label
                Spacer(minLength: 4)
                if !positions.isEmpty {
                    PickedBadge(positions: positions)
                }
            }
            .contentShape(Rectangle())
            .onTapGesture {
                withAnimation(.snappy(duration: 0.2)) { picked.append(exercise) }
            }

            if !positions.isEmpty {
                Button {
                    withAnimation(.snappy(duration: 0.2)) {
                        if let last = picked.lastIndex(of: exercise) { picked.remove(at: last) }
                    }
                } label: {
                    Image(systemName: "minus.circle.fill")
                        .font(.title3)
                        .foregroundStyle(.secondary)
                }
                .buttonStyle(.borderless)
                .accessibilityLabel("Remove \(exercise.name) once")
            }

            // a button, not a NavigationLink, which would make the whole row open the details
            Button {
                path.append(exercise)
            } label: {
                Image(systemName: "info.circle")
                    .font(.title3)
                    .foregroundStyle(userSettings.appColor)
            }
            .buttonStyle(.borderless)
            .accessibilityLabel("Details of \(exercise.name)")
        }
        .listRowBackground(positions.isEmpty ? Color(.secondarySystemGroupedBackground) : userSettings.appColor.opacity(0.1))
        .accessibilityElement(children: .contain)
        .accessibilityAction(named: "Add") { picked.append(exercise) }
    }
}

/// The list of all exercises of the exercise picker and the exercise library: searched, filtered and sorted by the
/// chips above it, split into sections (by first letter for the sort by name), with "+" to create an exercise. `row` makes a row of an exercise from its label, the
/// picker one that picks it and the library one that opens its details.
struct ExerciseBrowser<Row: View>: View {

    let onCreate: () -> Void
    @ViewBuilder let row: (Exercise, ExerciseRowLabel) -> Row

    @State private var searchText = ""
    @State private var selectedMuscleGroup: MuscleGroup?
    @State private var selectedPrimaryMuscle: Muscle?
    @State private var selectedEquipment: Equipment?
    /// Kept per device, like the sort of the web app (localStorage "exerciseSort")
    @AppStorage("exerciseSort") private var sort: ExerciseSort = .name

    @Query(
        sort: [SortDescriptor(\Exercise.name, order: .forward)]
    ) private var exercises: [Exercise]

    @Query(sort: \MuscleGroup.name) private var muscleGroups: [MuscleGroup]
    @Query(sort: \Muscle.name) private var muscles: [Muscle]
    @Query(sort: \Equipment.name) private var equipment: [Equipment]

    private var filteredExercises: [Exercise] {
        var filteredExercises: [Exercise] = exercises

        if let selectedMuscleGroup {
            filteredExercises = filteredExercises.filter { $0.muscleGroupId == selectedMuscleGroup.serverId }
        }
        if let selectedEquipment {
            filteredExercises = filteredExercises.filter { $0.equipmentId == selectedEquipment.serverId }
        }
        if let selectedPrimaryMuscle {
            filteredExercises = filteredExercises.filter { $0.primaryMuscleIds.contains(selectedPrimaryMuscle.serverId) }
        }

        // best match first
        if !searchText.isEmpty {
            filteredExercises = FuzzySearch.filter(filteredExercises, query: searchText) { $0.searchNames }
        }
        return filteredExercises
    }

    /// The exercises in sections for the sort (exerciseSections in exercise-sort.ts). The order of `exercises` (by name,
    /// or by how well they match the search) is kept inside a section, apart from "performed", which puts the most
    /// performed first. Searched and sorted by name, they stay in one section without a title in the order of the match.
    private func sections(_ exercises: [Exercise], performedCounts: [PersistentIdentifier: Int]) -> [(title: String, exercises: [Exercise])] {
        switch sort {
        case .name:
            if !searchText.isEmpty { return exercises.isEmpty ? [] : [("", exercises)] }
            return exercisesByLetter(exercises).map { ($0.letter, $0.exercises) }
        case .equipment:
            let names = Dictionary(equipment.map { ($0.serverId, $0.name) }, uniquingKeysWith: { first, _ in first })
            let other = String(localized: "Other")
            let groups = Dictionary(grouping: exercises) { names[$0.equipmentId] ?? other }
            return groups.keys
                .sorted { ($0 == other) != ($1 == other) ? $1 == other : $0.localizedStandardCompare($1) == .orderedAscending }
                .map { ($0, groups[$0] ?? []) }
        case .performed:
            let count = { (exercise: Exercise) in performedCounts[exercise.persistentModelID] ?? 0 }
            // by the index on equal counts, since sorted(by:) isn't guaranteed to be stable
            let performed = exercises.enumerated()
                .filter { count($0.element) > 0 }
                .sorted { count($0.element) != count($1.element) ? count($0.element) > count($1.element) : $0.offset < $1.offset }
                .map(\.element)
            let never = exercises.filter { count($0) == 0 }
            return [(String(localized: "Performed"), performed), (String(localized: "Never performed"), never)].filter { !$0.1.isEmpty }
        case .like:
            return [
                (String(localized: "Liked"), exercises.filter { $0.like == true }),
                (String(localized: "Neutral"), exercises.filter { $0.like == nil }),
                (String(localized: "Disliked"), exercises.filter { $0.like == false }),
            ].filter { !$0.1.isEmpty }
        case .verified:
            return [
                (String(localized: "Custom exercises"), exercises.filter { !$0.verified }),
                (String(localized: "Verified"), exercises.filter { $0.verified }),
            ].filter { !$0.1.isEmpty }
        }
    }

    // The exercises grouped by their first letter, "#" for names starting with something else
    private func exercisesByLetter(_ exercises: [Exercise]) -> [(letter: String, exercises: [Exercise])] {
        let groups = Dictionary(grouping: exercises) { exercise -> String in
            let first = exercise.name.trimmingCharacters(in: .whitespaces).prefix(1)
                .folding(options: [.caseInsensitive, .diacriticInsensitive], locale: .current)
                .uppercased()
            return first.first?.isLetter == true ? first : "#"
        }
        return groups.keys
            .sorted { ($0 == "#") != ($1 == "#") ? $1 == "#" : $0 < $1 }
            .map { ($0, groups[$0] ?? []) }
    }

    private var hasFilter: Bool {
        selectedMuscleGroup != nil || selectedPrimaryMuscle != nil || selectedEquipment != nil
    }

    var body: some View {
        let filtered = filteredExercises
        let details = RowDetails(muscleGroups: muscleGroups, equipment: equipment)
        // only counted for the sort by them, since it loads the workout exercises of every exercise
        let performedCounts = sort == .performed
            ? Dictionary(filtered.map { ($0.persistentModelID, $0.workoutExercises.count) }, uniquingKeysWith: { first, _ in first })
            : [:]
        List {
            ForEach(Array(sections(filtered, performedCounts: performedCounts).enumerated()), id: \.element.title) { index, section in
                Section {
                    ForEach(section.exercises) { exercise in
                        row(exercise, label(exercise, details: details, performedCount: performedCounts[exercise.persistentModelID]))
                    }
                } header: {
                    if index == 0 {
                        Text([countText(filtered.count), section.title].filter { !$0.isEmpty }.joined(separator: " · "))
                    } else {
                        Text(section.title)
                    }
                }
            }
        }
        .listSectionSpacing(.compact)
        .safeAreaInset(edge: .top, spacing: 0) {
            filterChips
                .padding(.horizontal)
                .padding(.vertical, 8)
                .background(Color(.systemGroupedBackground))
        }
        .overlay {
            if filtered.isEmpty {
                ContentUnavailableView {
                    Label("No exercises found", systemImage: "magnifyingglass")
                } description: {
                    Text(hasFilter ? "Try other filters or another search." : "Try another search, or create the exercise.")
                } actions: {
                    Button("Create exercise", action: onCreate)
                }
            }
        }
        .navigationTitle("Exercises")
        .navigationBarTitleDisplayMode(.inline)
        .toolbar {
            ToolbarItem(placement: .topBarTrailing) {
                Button(action: onCreate) {
                    Image(systemName: "plus")
                }
                .accessibilityLabel("Create exercise")
            }
        }
        .searchable(text: $searchText, placement: .navigationBarDrawer(displayMode: .always))
    }

    /// `performedCount` is shown after the details ("Chest · Barbell · 12×") while sorted by it
    private func label(_ exercise: Exercise, details: RowDetails, performedCount: Int?) -> ExerciseRowLabel {
        let worked = [exercise].musclesWorked(in: muscles)
        var text = details.text(for: exercise)
        if let performedCount, performedCount > 0 {
            text = [text, "\(performedCount)×"].filter { !$0.isEmpty }.joined(separator: " · ")
        }
        return ExerciseRowLabel(exercise: exercise, details: text, primaryMuscles: worked.primary, secondaryMuscles: worked.secondary)
    }

    private func countText(_ count: Int) -> String {
        String(localized: "\(count) exercises")
    }

    // MARK: - Filters

    private var filterChips: some View {
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: 8) {
                if hasFilter {
                    Button {
                        withAnimation {
                            selectedMuscleGroup = nil
                            selectedPrimaryMuscle = nil
                            selectedEquipment = nil
                        }
                    } label: {
                        FilterChipLabel(title: String(localized: "Clear"), isActive: false, systemImage: "xmark")
                    }
                    .buttonStyle(.plain)
                }
                SortChip(selection: $sort)
                FilterChip(title: String(localized: "Muscle group"), options: muscleGroups, name: \.name, selection: $selectedMuscleGroup)
                FilterChip(title: String(localized: "Muscle"), options: muscles, name: \.name, selection: $selectedPrimaryMuscle)
                FilterChip(title: String(localized: "Equipment"), options: equipment, name: \.name, selection: $selectedEquipment)
            }
            .padding(.horizontal, 4)
            .padding(.vertical, 2)
        }
    }
}

/// The muscles worked on a body, the name and "Chest · Barbell" of an exercise in the exercise list
struct ExerciseRowLabel: View {

    let exercise: Exercise
    let details: String
    let primaryMuscles: [Muscle]
    let secondaryMuscles: [Muscle]

    var body: some View {
        HStack(spacing: 12) {
            HighlightedBodyView(primaryMuscles: primaryMuscles, secondaryMuscles: secondaryMuscles)
                .frame(width: 40, height: 48)
                .accessibilityHidden(true)
            VStack(alignment: .leading, spacing: 2) {
                ExerciseNameText(name: exercise.name, verified: exercise.verified)
                    .font(.body.weight(.medium))
                Text(details)
                    .font(.caption)
                    .foregroundStyle(.secondary)
                    .lineLimit(1)
            }
        }
    }
}

/// "Chest · Barbell" below the name of an exercise
private struct RowDetails {

    let groupNames: [Int: String]
    let equipmentNames: [Int: String]

    init(muscleGroups: [MuscleGroup], equipment: [Equipment]) {
        groupNames = Dictionary(muscleGroups.map { ($0.serverId, $0.name) }, uniquingKeysWith: { first, _ in first })
        equipmentNames = Dictionary(equipment.map { ($0.serverId, $0.name) }, uniquingKeysWith: { first, _ in first })
    }

    func text(for exercise: Exercise) -> String {
        [groupNames[exercise.muscleGroupId], equipmentNames[exercise.equipmentId]].compactMap { $0 }.joined(separator: " · ")
    }
}

/// The positions of a picked exercise among the picked ones, e.g. "2" or "1, 4"
private struct PickedBadge: View {

    let positions: [Int]

    @Environment(UserSettings.self) private var userSettings

    var body: some View {
        HStack(spacing: 3) {
            Image(systemName: "checkmark")
                .font(.caption2.weight(.heavy))
            Text(positions.map(String.init).joined(separator: ", "))
                .font(.caption.weight(.bold))
                .monospacedDigit()
        }
        .foregroundStyle(userSettings.appColorForeground)
        .padding(.horizontal, 8)
        .padding(.vertical, 4)
        .background(userSettings.appColor, in: Capsule())
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(positions.count == 1 ? "Added at position \(positions[0])" : "Added at positions \(positions.map(String.init).joined(separator: ", "))")
    }
}

/// The sorts of the exercise list (ExerciseSort in exercise-sort.ts), stored by their raw value
enum ExerciseSort: String, CaseIterable {
    case name, equipment, performed, like, verified

    var title: String {
        switch self {
        case .name: String(localized: "Name")
        case .equipment: String(localized: "Equipment")
        case .performed: String(localized: "Most performed")
        case .like: String(localized: "Liked")
        case .verified: String(localized: "Verified")
        }
    }
}

/// The sort of the list as a chip with a menu of the options, filled in the app color while it isn't by name
private struct SortChip: View {

    @Binding var selection: ExerciseSort

    @Environment(UserSettings.self) private var userSettings

    var body: some View {
        Menu {
            Picker("Sort by", selection: $selection) {
                ForEach(ExerciseSort.allCases, id: \.self) { sort in
                    Text(sort.title).tag(sort)
                }
            }
        } label: {
            let isActive = selection != .name
            HStack(spacing: 4) {
                Image(systemName: "arrow.up.arrow.down")
                    .font(.caption2.weight(.bold))
                Text(selection.title)
                    .lineLimit(1)
            }
            .font(.subheadline.weight(.medium))
            .foregroundStyle(isActive ? userSettings.appColorForeground : Color.primary)
            .padding(.horizontal, 12)
            .padding(.vertical, 7)
            .background(isActive ? userSettings.appColor : Color(.secondarySystemGroupedBackground), in: Capsule())
        }
        .buttonStyle(.plain)
        .accessibilityLabel("Sort by, \(selection.title)")
    }
}

/// A filter as a chip with a menu of its options, filled in the app color with its value while it's set
private struct FilterChip<Option: Hashable>: View {

    let title: String
    let options: [Option]
    let name: KeyPath<Option, String>
    @Binding var selection: Option?

    var body: some View {
        Menu {
            Picker(title, selection: $selection) {
                Text("All").tag(nil as Option?)
                ForEach(options, id: \.self) { option in
                    Text(option[keyPath: name]).tag(option as Option?)
                }
            }
        } label: {
            FilterChipLabel(title: selection.map { $0[keyPath: name] } ?? title, isActive: selection != nil, systemImage: "chevron.down")
        }
        .buttonStyle(.plain)
    }
}

private struct FilterChipLabel: View {

    let title: String
    let isActive: Bool
    let systemImage: String

    @Environment(UserSettings.self) private var userSettings

    var body: some View {
        HStack(spacing: 4) {
            Text(title)
                .lineLimit(1)
            Image(systemName: systemImage)
                .font(.caption2.weight(.bold))
        }
        .font(.subheadline.weight(.medium))
        .foregroundStyle(isActive ? userSettings.appColorForeground : Color.primary)
        .padding(.horizontal, 12)
        .padding(.vertical, 7)
        .background(isActive ? userSettings.appColor : Color(.secondarySystemGroupedBackground), in: Capsule())
    }
}
