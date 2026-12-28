//
//  SuggestedWorkoutSettingsView.swift
//  Gym 2.0
//
//  Created by Colin Rüegg on 15.08.2024.
//

import SwiftUI
import SwiftData

/// How long the suggested workout should take, the muscles to train and which equipment is available. The exercises are only picked when
/// "Create workout" is tapped.
struct SuggestedWorkoutSettingsView: View {

    @Binding var navigationStackPath: [NavigationDestination]

    @State private var timeForWorkout: Double = 90
    // server ids of the selected equipment, bodyweight exercises are always possible
    @State private var selectedEquipmentIds: Set<Int> = []

    /// Server ids of the muscles to train, empty for the full body
    @State private var selectedMuscleIds: Set<Int> = []
    @State private var history = WorkoutSuggestion.History()

    @Query(sort: \Muscle.name) private var muscles: [Muscle]
    @Query private var exercises: [Exercise]
    @Query(sort: \Equipment.name) private var equipment: [Equipment]

    @Environment(\.modelContext) private var context
    @Environment(UserSettings.self) private var userSettings

    var body: some View {
        let exerciseCount = WorkoutSuggestion.exerciseCount(minutes: timeForWorkout, pace: history.pace)
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                VStack(alignment: .leading, spacing: 12) {
                    Text("How long?")
                        .font(.headline)
                    Text(formatTime(timeInMinutes: timeForWorkout))
                        .font(.largeTitle.bold())
                        .fontDesign(.rounded)
                        .monospacedDigit()
                        .contentTransition(.numericText())
                        .animation(.snappy, value: timeForWorkout)
                        .frame(maxWidth: .infinity)
                    Slider(value: $timeForWorkout, in: 15...180, step: 15) {
                        Text("Time")
                    } minimumValueLabel: {
                        Text("15 min")
                    } maximumValueLabel: {
                        Text("3 h")
                    }
                    .font(.caption)
                    .foregroundStyle(.secondary)
                    .sensoryFeedback(.selection, trigger: timeForWorkout)
                    VStack(spacing: 2) {
                        Text(exerciseCount == 1 ? "About 1 exercise" : "About \(exerciseCount) exercises")
                        if history.pace.isMeasured {
                            Text("Your average: \(StatsSummary.formatTime(seconds: history.pace.minutesPerExercise * 60)) per exercise, \(StatsSummary.formatTime(seconds: history.pace.minutesPerSet * 60)) per set")
                        }
                    }
                    .font(.footnote)
                    .foregroundStyle(.secondary)
                    .multilineTextAlignment(.center)
                    .frame(maxWidth: .infinity)
                }
                .padding()
                .cardBackground()

                VStack(alignment: .leading, spacing: 12) {
                    Text("What do you want to train?")
                        .font(.headline)
                    FlowLayout(spacing: 8) {
                        ForEach(WorkoutSuggestion.Focus.allCases, id: \.self) { focus in
                            let muscleIds = focus.muscleIds(in: muscles)
                            tag(focus.name, isSelected: selectedMuscleIds == muscleIds) { selectedMuscleIds = muscleIds }
                        }
                    }
                    Text("Or pick single muscles")
                        .font(.footnote)
                        .foregroundStyle(.secondary)
                    FlowLayout(spacing: 8) {
                        ForEach(muscles) { muscle in
                            tag(muscle.name, isSelected: selectedMuscleIds.contains(muscle.serverId)) {
                                selectedMuscleIds.formSymmetricDifference([muscle.serverId])
                            }
                        }
                    }
                }
                .padding()
                .frame(maxWidth: .infinity, alignment: .leading)
                .cardBackground()

                VStack(alignment: .leading, spacing: 12) {
                    Text("Which equipment do you have?")
                        .font(.headline)
                    FlowLayout(spacing: 8) {
                        ForEach(equipment) { pieceOfEquipment in
                            tag(pieceOfEquipment.name, isSelected: isSelected(pieceOfEquipment)) {
                                selectedEquipmentIds.formSymmetricDifference([pieceOfEquipment.serverId])
                            }
                            // always selected, but not dimmed like a disabled button
                            .allowsHitTesting(!WorkoutSuggestion.isAlwaysAvailable(pieceOfEquipment))
                        }
                    }
                    Text("Bodyweight exercises are always included.")
                        .font(.footnote)
                        .foregroundStyle(.secondary)
                }
                .padding()
                .frame(maxWidth: .infinity, alignment: .leading)
                .cardBackground()
            }
            .padding()
        }
        .background(Color(.systemGroupedBackground))
        .navigationTitle("Suggested workout")
        .navigationBarTitleDisplayMode(.inline)
        .onAppear {
            history = WorkoutSuggestion.History(context: context, trainingCycleDays: userSettings.trainingCycleDays)
        }
        .bottomActionBar {
            Button(action: create) {
                Label("Create workout", systemImage: "sparkles")
            }
            .buttonStyle(PrimaryButtonStyle())
        }
    }

    private func tag(_ title: String, isSelected: Bool, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            HStack(spacing: 4) {
                if isSelected {
                    Image(systemName: "checkmark")
                        .font(.caption.weight(.bold))
                }
                Text(title)
            }
            .font(.subheadline.weight(.medium))
            .foregroundStyle(isSelected ? userSettings.appColorForeground : Color.primary)
            .padding(.horizontal, 12)
            .padding(.vertical, 8)
            .background(isSelected ? userSettings.appColor : Color(.tertiarySystemFill), in: Capsule())
        }
        .buttonStyle(.plain)
        .accessibilityAddTraits(isSelected ? .isSelected : [])
    }

    private func create() {
        let settings = WorkoutSuggestion.Settings(equipmentIds: selectedEquipmentIds, minutes: timeForWorkout, muscleIds: selectedMuscleIds)
        let list = WorkoutSuggestion.exercises(for: settings, exercises: exercises, equipment: equipment, history: history)
        navigationStackPath.append(.suggestedWorkout(settings: settings, exerciseList: list))
    }

    func formatTime(timeInMinutes: Double) -> String {
        let timeInMinutes = Int(timeInMinutes)
        let hours = timeInMinutes / 60
        let minutes = timeInMinutes % 60

        if hours == 0 {
            return "\(minutes) min".leftToRight
        } else if minutes == 0 {
            return "\(hours) h".leftToRight
        } else {
            return "\(hours) h \(minutes) min".leftToRight
        }
    }

    func isSelected(_ pieceOfEquipment: Equipment) -> Bool {
        WorkoutSuggestion.isAlwaysAvailable(pieceOfEquipment) || selectedEquipmentIds.contains(pieceOfEquipment.serverId)
    }
}
