//
//  PlateSetsView.swift
//  Gym 2.0
//
//  Created by Colin Rüegg on 13.12.2026.
//

import SwiftData
import SwiftUI

/// The row of the training settings: the plate set of the plate calculator, opens `PlateSetsView`
struct PlateSetLink: View {

    @Environment(UserSettings.self) private var userSettings
    @Query private var plateSets: [PlateSet]

    var body: some View {
        NavigationLink {
            PlateSetsView()
        } label: {
            LabeledContent {
                Text(PlateSet.current(in: plateSets, selected: userSettings.plateSetSelection)?.name ?? "Olympic Men's Barbell")
                    .lineLimit(1)
            } label: {
                SettingsLabel("Barbell", systemImage: "circle.grid.cross")
            }
        }
    }
}

/// Selects the plate set of the plate calculator, and creates, changes and deletes the user's own sets
struct PlateSetsView: View {

    @Environment(\.modelContext) private var context
    @Environment(UserSettings.self) private var userSettings
    @Query private var plateSets: [PlateSet]

    @State private var editing: PlateSetEditor.Mode?

    private var sorted: [PlateSet] {
        PlateSet.sorted(plateSets)
    }

    private var current: PlateSet? {
        PlateSet.current(in: plateSets, selected: userSettings.plateSetSelection)
    }

    private var ownSets: [PlateSet] {
        sorted.filter { !$0.isPublic }
    }

    var body: some View {
        List {
            Section {
                ForEach(sorted.filter(\.isPublic)) { plateSet in
                    row(plateSet)
                        .swipeActions(edge: .trailing) {
                            duplicateButton(plateSet)
                                .tint(userSettings.appColor)
                        }
                        .contextMenu {
                            duplicateButton(plateSet)
                        }
                }
            } header: {
                Text("Standard")
            }

            Section {
                ForEach(ownSets) { plateSet in
                    row(plateSet)
                        .swipeActions(edge: .trailing) {
                            Button("Delete", systemImage: "trash", role: .destructive) {
                                delete(plateSet)
                            }
                            Button("Edit", systemImage: "pencil") {
                                editing = .edit(plateSet)
                            }
                            duplicateButton(plateSet)
                                .tint(userSettings.appColor)
                        }
                        .contextMenu {
                            Button("Edit", systemImage: "pencil") {
                                editing = .edit(plateSet)
                            }
                            duplicateButton(plateSet)
                            Button("Delete", systemImage: "trash", role: .destructive) {
                                delete(plateSet)
                            }
                        }
                }
                Button {
                    editing = .new(from: current)
                } label: {
                    Label("New plate set", systemImage: "plus")
                }
                .disabled(ownSets.count >= PlateSet.maxOwnSets)
            } header: {
                Text("Your plate sets")
            } footer: {
                Text("Choose the bar and the plates you train with. When you enter the weight of a barbell exercise, the plates button above the keyboard shows which plates to put on each side.")
            }
        }
        .navigationTitle("Barbell")
        .navigationBarTitleDisplayMode(.inline)
        .sheet(item: $editing) { mode in
            PlateSetEditor(mode: mode)
        }
    }

    /// All plates of the set, e.g. "20 plates" for the Olympic sets with 2 of each
    private func plateCountText(_ plateSet: PlateSet) -> String {
        let total = plateSet.plates.reduce(0) { $0 + $1.count }
        return String(localized: "\(total) plates")
    }

    /// Opens the editor with a new set filled in like this one, e.g. the Olympic set without the plates missing at home
    private func duplicateButton(_ plateSet: PlateSet) -> some View {
        Button("Duplicate", systemImage: "plus.square.on.square") {
            editing = .duplicate(plateSet)
        }
        .disabled(ownSets.count >= PlateSet.maxOwnSets)
    }

    private func row(_ plateSet: PlateSet) -> some View {
        let unit = userSettings.weightUnit
        return Button {
            userSettings.setPlateSet(plateSet)
        } label: {
            HStack(spacing: 12) {
                VStack(alignment: .leading, spacing: 4) {
                    Text(plateSet.name)
                        .foregroundStyle(Color.primary)
                    Text("\(UnitSystem.number(unit.weight(fromKilograms: plateSet.deadweight), maxDecimals: 2)) \(unit.weightSymbol) bar · \(plateCountText(plateSet))")
                        .font(.footnote)
                        .foregroundStyle(.secondary)
                    PlateChips(plates: plateSet.plates)
                }
                Spacer(minLength: 8)
                if plateSet.persistentModelID == current?.persistentModelID {
                    Image(systemName: "checkmark")
                        .font(.body.weight(.semibold))
                        .foregroundStyle(userSettings.appColor)
                        .accessibilityLabel("Selected")
                }
                if !plateSet.isPublic {
                    Button {
                        editing = .edit(plateSet)
                    } label: {
                        Image(systemName: "info.circle")
                            .font(.title3)
                            .foregroundStyle(userSettings.appColor)
                    }
                    .buttonStyle(.borderless)
                    .accessibilityLabel("Edit \(plateSet.name)")
                }
            }
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
    }

    private func delete(_ plateSet: PlateSet) {
        context.deleteSynced(plateSet)
        try? context.save()
    }
}

/// The plates of a set as small colored dots, heaviest first
struct PlateChips: View {

    let plates: [Plate]

    var body: some View {
        HStack(spacing: 3) {
            ForEach(plates) { plate in
                Circle()
                    .fill(Color(hex: plate.color) ?? .gray)
                    .overlay { Circle().strokeBorder(Color.primary.opacity(0.25), lineWidth: 0.5) }
                    .frame(width: 10, height: 10)
            }
        }
        .accessibilityHidden(true)
    }
}

/// Creates or changes one of the user's plate sets. The weights are entered in the user's unit.
struct PlateSetEditor: View {

    enum Mode: Identifiable {
        /// A new set, filled in with the bar and plates of another one
        case new(from: PlateSet?)
        /// A new set, filled in like another one with its name and " 2"
        case duplicate(PlateSet)
        case edit(PlateSet)

        var id: String {
            switch self {
            case .new(let source): "new-\(source.map { "\($0.persistentModelID.hashValue)" } ?? "")"
            case .duplicate(let source): "duplicate-\(source.persistentModelID.hashValue)"
            case .edit(let plateSet): "edit-\(plateSet.persistentModelID.hashValue)"
            }
        }
    }

    private struct PlateDraft: Identifiable {
        let id = UUID()
        var color: Color
        var weight: String
        var count: Int = Plate.defaultCount
    }

    let mode: Mode

    @Environment(\.dismiss) private var dismiss
    @Environment(\.modelContext) private var context
    @Environment(UserSettings.self) private var userSettings

    @State private var name = ""
    @State private var deadweight = ""
    @State private var plates: [PlateDraft] = []
    @State private var loaded = false
    @State private var asksToDelete = false

    private var unit: UnitSystem {
        userSettings.weightUnit
    }

    private var isNew: Bool {
        if case .edit = mode { return false }
        return true
    }

    var body: some View {
        NavigationStack {
            Form {
                Section {
                    TextField("Name", text: $name)
                        .textInputAutocapitalization(.words)
                    LabeledContent("Bar") {
                        HStack(spacing: 4) {
                            TextField("0", text: $deadweight)
                                .keyboardType(.decimalPad)
                                .multilineTextAlignment(.trailing)
                                .foregroundStyle(deadweightKilograms == nil ? Color.red : Color.primary)
                            Text(unit.weightSymbol)
                                .foregroundStyle(.secondary)
                        }
                    }
                } footer: {
                    if name.trimmingCharacters(in: .whitespacesAndNewlines).count > PlateSet.maxNameLength {
                        Text("The name can have at most \(PlateSet.maxNameLength) characters.")
                            .foregroundStyle(.red)
                    } else if deadweightKilograms == nil {
                        Text("Enter the weight of the empty bar, at most \(format(unit.weight(fromKilograms: PlateSet.deadweightRange.upperBound))) \(unit.weightSymbol).")
                            .foregroundStyle(.red)
                    }
                }

                Section {
                    ForEach($plates) { $plate in
                        HStack(spacing: 12) {
                            ColorPicker("Color", selection: $plate.color, supportsOpacity: false)
                                .labelsHidden()
                            TextField("Weight", text: $plate.weight)
                                .keyboardType(.decimalPad)
                                .foregroundStyle(plateKilograms(plate.weight) == nil ? Color.red : Color.primary)
                            Text(unit.weightSymbol)
                                .foregroundStyle(.secondary)
                            Text("×\(plate.count)")
                                .monospacedDigit()
                                .frame(minWidth: 34, alignment: .trailing)
                            Stepper("Count", value: $plate.count, in: Plate.countRange, step: 1)
                                .labelsHidden()
                                .accessibilityValue("\(plate.count) plates")
                        }
                    }
                    .onDelete { plates.remove(atOffsets: $0) }
                    Button {
                        plates.append(PlateDraft(color: .gray, weight: ""))
                    } label: {
                        Label("Add plate", systemImage: "plus")
                    }
                    .disabled(plates.count >= PlateSet.maxPlates)
                } header: {
                    Text("Plates")
                } footer: {
                    Text(platesProblem ?? String(localized: "The count is how many of a plate you have for both sides together, each side gets half of them. Swipe a plate to remove it."))
                        .foregroundStyle(platesProblem == nil ? Color.secondary : Color.red)
                }

                if case .edit = mode {
                    Section {
                        Button("Delete Plate Set", role: .destructive) {
                            asksToDelete = true
                        }
                    }
                }
            }
            .navigationTitle(isNew ? "New Plate Set" : "Edit Plate Set")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Cancel") { dismiss() }
                }
                ToolbarItem(placement: .confirmationAction) {
                    Button("Save", action: save)
                        .disabled(!isValid)
                }
            }
            .confirmationDialog("Delete this plate set?", isPresented: $asksToDelete, titleVisibility: .visible) {
                Button("Delete", role: .destructive, action: delete)
            } message: {
                Text("If you use it, the plate calculator uses the Olympic men's barbell again.")
            }
            .onAppear(perform: load)
        }
    }

    // MARK: - Values

    private func parse(_ text: String) -> Double? {
        Double(text.latinDigits.trimmingCharacters(in: .whitespaces).replacingOccurrences(of: ",", with: "."))
    }

    private var deadweightKilograms: Double? {
        guard let value = parse(deadweight) else { return nil }
        let kilograms = PlateSet.serverWeight(unit.kilograms(fromWeight: value))
        return PlateSet.deadweightRange.contains(kilograms) ? kilograms : nil
    }

    private func plateKilograms(_ text: String) -> Double? {
        guard let value = parse(text) else { return nil }
        let kilograms = PlateSet.serverWeight(unit.kilograms(fromWeight: value))
        return PlateSet.plateWeightRange.contains(kilograms) ? kilograms : nil
    }

    private var platesProblem: String? {
        if plates.isEmpty {
            return String(localized: "Add at least one plate.")
        }
        let weights = plates.map { plateKilograms($0.weight) }
        if weights.contains(nil) {
            return String(localized: "Enter a weight above 0 and up to \(format(unit.weight(fromKilograms: PlateSet.plateWeightRange.upperBound))) \(unit.weightSymbol) for every plate.")
        }
        if Set(weights).count != weights.count {
            return String(localized: "Every weight can only be in the set once.")
        }
        return nil
    }

    private var isValid: Bool {
        let trimmed = name.trimmingCharacters(in: .whitespacesAndNewlines)
        return !trimmed.isEmpty && trimmed.count <= PlateSet.maxNameLength && deadweightKilograms != nil && platesProblem == nil
    }

    private func format(_ weight: Double) -> String {
        UnitSystem.number(weight, maxDecimals: 2)
    }

    // MARK: - Loading and saving

    private func load() {
        guard !loaded else { return }
        loaded = true
        let source: PlateSet?
        switch mode {
        case .new(let from):
            source = from
            name = String(localized: "My barbell")
        case .duplicate(let plateSet):
            source = plateSet
            name = PlateSet.duplicateName(of: plateSet.name)
        case .edit(let plateSet):
            source = plateSet
            name = plateSet.name
        }
        let sourceDeadweight = source?.deadweight ?? PlateCalculator.defaultDeadweight
        let sourcePlates = source?.plates ?? PlateCalculator.defaultPlates
        deadweight = format(unit.weight(fromKilograms: sourceDeadweight))
        plates = sourcePlates.map { PlateDraft(color: Color(hex: $0.color) ?? .gray, weight: format(unit.weight(fromKilograms: $0.weight)), count: $0.count) }
    }

    private func save() {
        guard isValid, let deadweightKilograms else { return }
        let newPlates = plates.compactMap { draft in plateKilograms(draft.weight).map { Plate(color: draft.color.hexString, weight: $0, count: draft.count) } }
        let trimmed = name.trimmingCharacters(in: .whitespacesAndNewlines)
        switch mode {
        case .new, .duplicate:
            let plateSet = PlateSet(name: trimmed, deadweight: deadweightKilograms)
            plateSet.plates = newPlates
            context.insert(plateSet)
            try? context.save()
            // A new set is the one the user wants to train with
            userSettings.setPlateSet(plateSet)
        case .edit(let plateSet):
            guard !plateSet.isGone else { break }
            plateSet.name = trimmed
            plateSet.deadweight = deadweightKilograms
            plateSet.plates = newPlates
            plateSet.noteChange()
            try? context.save()
        }
        dismiss()
    }

    private func delete() {
        if case .edit(let plateSet) = mode, !plateSet.isGone {
            context.deleteSynced(plateSet)
            try? context.save()
        }
        dismiss()
    }
}
