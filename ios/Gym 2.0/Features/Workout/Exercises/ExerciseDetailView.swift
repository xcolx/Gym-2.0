//
//  ExerciseDetailView.swift
//  Gym 2.0
//
//  Created by Colin Rüegg on 18.08.2024.
//

import SwiftUI
import SwiftData

/// An exercise with its images, the note of the user, muscles, description and what's tracked per set. From the
/// exercise list it can be added to the picked exercises, again if it's already picked.
struct ExerciseDetailView: View {

    @State var exercise: Exercise
    /// The exercises picked in the exercise list. Nil in the performing workout, there the exercise is already part of it.
    var picked: Binding<[Exercise]>? = nil

    @State private var deletedExercise: Bool = false
    @State private var showSheet: Bool = false
    /// The text of the note field, saved shortly after typing (`noteEdited`), see `noteCard`
    @State private var noteText: String = ""
    @State private var noteEdited: Bool = false
    @FocusState private var noteFocused: Bool

    @Query(sort: \Muscle.name) private var muscles: [Muscle]

    @Environment(\.dismiss) private var dismiss
    @Environment(\.modelContext) private var context
    @Environment(UserSettings.self) private var userSettings

    var body: some View {
        let worked = [exercise].musclesWorked(in: muscles)
        let pickedCount = picked?.wrappedValue.count { $0 == exercise } ?? 0
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                images

                VStack(alignment: .leading, spacing: 4) {
                    ExerciseNameText(name: exercise.name, verified: exercise.verified)
                        .font(.title2.bold())
                    Text([exercise.muscleGroup?.name, exercise.equipment?.name].compactMap { $0 }.joined(separator: " · "))
                        .font(.subheadline)
                        .foregroundStyle(.secondary)
                    if !exercise.aliases.isEmpty {
                        aliases
                            .padding(.top, 8)
                    }
                }
                .padding(.horizontal, 4)

                noteCard

                card("Muscles") {
                    HStack(alignment: .center, spacing: 16) {
                        HighlightedBodyView(primaryMuscles: worked.primary, secondaryMuscles: worked.secondary)
                            .frame(height: 190)
                        VStack(alignment: .leading, spacing: 12) {
                            MuscleLegend(color: MuscleLegend.primaryColor, title: "Main", muscles: worked.primary)
                            if !worked.secondary.isEmpty {
                                MuscleLegend(color: MuscleLegend.secondaryColor, title: "Also", muscles: worked.secondary)
                            }
                        }
                        .frame(maxWidth: .infinity, alignment: .leading)
                    }
                }

                card("How to") {
                    if let description = exercise.exerciseDescription, !description.isEmpty {
                        Text(description)
                            .font(.subheadline)
                            .fixedSize(horizontal: false, vertical: true)
                    } else {
                        Text("No description yet.")
                            .font(.subheadline)
                            .foregroundStyle(.secondary)
                    }
                }

                card("Tracked per set") {
                    FlowLayout(spacing: 8) {
                        ForEach(exercise.trackedMetrics, id: \.self) { metric in
                            Text(metric.name)
                                .font(.subheadline.weight(.medium))
                                .foregroundStyle(userSettings.appColor)
                                .padding(.horizontal, 12)
                                .padding(.vertical, 6)
                                .background(userSettings.appColor.opacity(0.15), in: Capsule())
                        }
                    }
                }
            }
            .padding(.horizontal)
            .padding(.bottom)
        }
        .scrollDismissesKeyboard(.interactively)
        .background(Color(.systemGroupedBackground))
        .navigationTitle(exercise.name)
        .navigationBarTitleDisplayMode(.inline)
        .toolbar {
            ToolbarItemGroup(placement: .topBarTrailing) {
                likeButton(true, label: "Like", systemImage: "hand.thumbsup")
                likeButton(false, label: "Dislike", systemImage: "hand.thumbsdown")
            }
            // verified exercises can't be changed
            if exercise.canEdit {
                ToolbarItem(placement: .topBarTrailing) {
                    Button("Edit") { showSheet = true }
                }
            }
        }
        // no bar in the performing workout, there's nothing to add the exercise to
        .bottomActionBar(isPresented: picked != nil) {
            if let picked {
                Button {
                    picked.wrappedValue.append(exercise)
                    dismiss()
                } label: {
                    Label(pickedCount == 0 ? "Add to workout" : "Add again (\(pickedCount + 1)×)", systemImage: "plus")
                }
                .buttonStyle(PrimaryButtonStyle())
            }
        }
        .fullScreenCover(isPresented: $showSheet) {
            CreateExerciseView(exercise: exercise, editMode: true, deletedExercise: $deletedExercise)
        }
        .onChange(of: deletedExercise) {
            dismiss()
        }
        .onAppear {
            noteText = exercise.note ?? ""
        }
        // a note of the sync is shown while the user isn't writing
        .onChange(of: exercise.note) {
            if !noteFocused && !noteEdited {
                noteText = exercise.note ?? ""
            }
        }
        .onChange(of: noteFocused) {
            if !noteFocused {
                saveNote()
                noteText = exercise.note ?? ""
            }
        }
        // saved shortly after the last keystroke
        .task(id: noteText) {
            guard noteEdited else { return }
            try? await Task.sleep(for: .milliseconds(500))
            guard !Task.isCancelled else { return }
            saveNote()
        }
        .onDisappear {
            saveNote()
        }
    }

    /// The note of the user, e.g. the settings of the machine: a text field of two lines that can always be changed,
    /// without the edit mode. An empty note deletes it.
    private var noteCard: some View {
        let length = noteText.trimmingCharacters(in: .whitespacesAndNewlines).unicodeScalars.count
        return VStack(alignment: .leading, spacing: 10) {
            HStack {
                Label {
                    Text("Notes")
                } icon: {
                    Image(systemName: "note.text")
                        .foregroundStyle(userSettings.appColor)
                }
                .font(.headline)
                Spacer()
                // only close to the limit
                if length > Exercise.maxNoteLength - 50 {
                    Text(verbatim: "\(length)/\(Exercise.maxNoteLength)")
                        .font(.caption)
                        .monospacedDigit()
                        .foregroundStyle(.secondary)
                }
            }
            TextField("Machine settings, more weight next time, …", text: noteBinding, axis: .vertical)
                .font(.subheadline)
                .lineLimit(2, reservesSpace: true)
                .focused($noteFocused)
                .accessibilityLabel("Notes")
        }
        .padding()
        .frame(maxWidth: .infinity, alignment: .leading)
        .cardBackground()
    }

    private var noteBinding: Binding<String> {
        Binding {
            noteText
        } set: { newValue in
            let limited = newValue.prefix(unicodeScalars: Exercise.maxNoteLength)
            guard limited != noteText else { return }
            noteText = limited
            noteEdited = true
        }
    }

    /// Stores what the user wrote, trimmed, if the exercise still exists
    private func saveNote() {
        guard noteEdited else { return }
        noteEdited = false
        guard !exercise.isGone else { return }
        ExerciseRepository(context: context).setNote(noteText, of: exercise)
    }

    /// The thumbs up (true) or down (false), filled while it's active. A tap on the active one takes the like or dislike back.
    private func likeButton(_ like: Bool, label: LocalizedStringKey, systemImage: String) -> some View {
        let isActive = exercise.like == like
        return Button {
            ExerciseRepository(context: context).toggleLike(like, of: exercise)
        } label: {
            Image(systemName: isActive ? "\(systemImage).fill" : systemImage)
        }
        .accessibilityLabel(label)
        .accessibilityAddTraits(isActive ? .isSelected : [])
    }

    /// The other names of the exercise, which the search finds it by as well
    private var aliases: some View {
        VStack(alignment: .leading, spacing: 6) {
            Text("Also known as")
                .font(.caption.weight(.semibold))
                .foregroundStyle(.secondary)
            FlowLayout(spacing: 6) {
                ForEach(exercise.aliases, id: \.self) { alias in
                    Text(alias)
                        .font(.subheadline)
                        .padding(.horizontal, 10)
                        .padding(.vertical, 5)
                        .background(Color(.tertiarySystemFill), in: Capsule())
                }
            }
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("Also known as \(exercise.aliases.joined(separator: ", "))")
    }

    private var images: some View {
        ExerciseImagesView(images: imageItems) {
            VStack(spacing: 8) {
                Image(systemName: "photo")
                    .font(.largeTitle)
                Text("No images yet")
                    .font(.subheadline)
            }
            .foregroundStyle(.secondary)
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .background(Color(.tertiarySystemFill))
        }
        .aspectRatio(imageItems.isEmpty ? 2 : 1, contentMode: .fit)
        .frame(maxWidth: .infinity)
        .background(Color(.secondarySystemGroupedBackground))
        .clipShape(RoundedRectangle(cornerRadius: 20, style: .continuous))
        .overlay(alignment: .topLeading) {
            // the images of verified exercises are generated
            if exercise.verified && !imageItems.isEmpty {
                AIImageTag()
                    .padding(10)
            }
        }
        .padding(.top, 8)
    }

    private func card<Content: View>(_ title: LocalizedStringKey, @ViewBuilder content: () -> Content) -> some View {
        VStack(alignment: .leading, spacing: 10) {
            Text(title)
                .font(.headline)
            content()
        }
        .padding()
        .frame(maxWidth: .infinity, alignment: .leading)
        .cardBackground()
    }

    // e.g. one per keyframe of the movement, the pending ones after the uploaded ones
    var imageItems: [ExerciseImageItem] {
        ExerciseImageItem.items(
            imageUrls: exercise.imageUrls,
            pendingImages: exercise.pendingImages.enumerated().map { (id: "pending-\($0.offset)", data: $0.element) }
        )
    }
}

/// Marks the images of verified exercises as generated by an AI, with the full note in a popover when it's tapped
private struct AIImageTag: View {

    @State private var showsNote = false

    private static let note = String(localized: "The form isn't necessarily completely correct. It's only here to give you a general idea of the movement.")

    var body: some View {
        Button {
            showsNote = true
        } label: {
            Label("AI image", systemImage: "sparkles")
                .font(.caption.weight(.semibold))
                .foregroundStyle(.white)
                .padding(.horizontal, 10)
                .padding(.vertical, 5)
                .background(Color.black.opacity(0.55), in: Capsule())
        }
        .buttonStyle(.plain)
        .accessibilityLabel("AI-generated image. \(Self.note)")
        .popover(isPresented: $showsNote, arrowEdge: .top) {
            VStack(alignment: .leading, spacing: 6) {
                Label("AI-generated image", systemImage: "sparkles")
                    .font(.headline)
                Text(Self.note)
                    .font(.subheadline)
                    .foregroundStyle(.secondary)
                    .fixedSize(horizontal: false, vertical: true)
            }
            .padding()
            .frame(width: 280, alignment: .leading)
            .presentationCompactAdaptation(.popover)
        }
    }
}
