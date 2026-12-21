//
//  PlateCalculatorPanel.swift
//  Gym 2.0
//
//  Created by Colin Rüegg on 13.12.2026.
//

import SwiftData
import SwiftUI

/// The plate calculator of the workout in progress. The plates button in the keyboard toolbar of a weight field (of a
/// barbell exercise) shows and hides it. While it is shown, the panel above the keyboard shows the plates for the
/// weight of the focused field, so the keyboard stays open.
@MainActor
@Observable
final class PlateCalculatorStore {

    /// The focused weight field of a barbell exercise
    struct Target: Equatable {
        let exercise: PersistentIdentifier
        let set: Int
        /// In kilograms, nil while the field is empty
        var kilograms: Double?
    }

    /// The closest weight the user took over, applied by the field of the target
    struct Applied: Equatable {
        let target: Target
        let kilograms: Double
        let id = UUID()
    }

    /// Hidden until the user shows it, then it stays shown for the workout until the user hides it
    var isShown = false
    private(set) var target: Target?
    private(set) var applied: Applied?

    func focus(_ target: Target) {
        if self.target != target {
            self.target = target
        }
    }

    /// The field of the target lost its focus
    func unfocus(exercise: PersistentIdentifier) {
        if target?.exercise == exercise {
            target = nil
        }
    }

    func apply(kilograms: Double) {
        guard let target else { return }
        applied = Applied(target: target, kilograms: kilograms)
    }
}

extension WorkoutExercise {
    /// The plate calculator is offered for the exercises with a barbell
    var usesBarbell: Bool {
        exercise?.equipment?.codeName == "Barbell"
    }
}

/// Shown above the keyboard while a weight field of a barbell exercise is focused and the calculator is shown
struct PlateCalculatorPanel: View {

    let store: PlateCalculatorStore

    @Environment(UserSettings.self) private var userSettings
    @Query private var plateSets: [PlateSet]

    var body: some View {
        if store.isShown, let target = store.target {
            content(target)
                .transition(.move(edge: .bottom).combined(with: .opacity))
        }
    }

    private func content(_ target: Target) -> some View {
        let unit = userSettings.weightUnit
        let plateSet = PlateSet.current(in: plateSets, selected: userSettings.plateSetSelection)
        let deadweight = plateSet?.deadweight ?? PlateCalculator.defaultDeadweight
        let plates = plateSet?.plates ?? PlateCalculator.defaultPlates
        // The weight as the field shows it, a tenth of the unit
        let wanted = target.kilograms.map { (unit.weight(fromKilograms: $0) * 10).rounded() / 10 }
        let loading = wanted.map { PlateCalculator.load($0, on: (deadweight: deadweight, plates: plates), unit: unit) }

        return VStack(alignment: .leading, spacing: 10) {
            HStack(alignment: .firstTextBaseline, spacing: 6) {
                Text(plateSet?.name ?? "Olympic Men's Barbell")
                    .font(.subheadline.weight(.semibold))
                    .lineLimit(1)
                Text("\(format(unit.weight(fromKilograms: deadweight))) \(unit.weightSymbol) bar")
                    .font(.subheadline)
                    .foregroundStyle(.secondary)
                    .lineLimit(1)
                Spacer(minLength: 4)
                Button {
                    withAnimation(.snappy(duration: 0.2)) { store.isShown = false }
                } label: {
                    Image(systemName: "xmark.circle.fill")
                        .font(.title3)
                        .symbolRenderingMode(.hierarchical)
                        .foregroundStyle(.secondary)
                }
                .buttonStyle(.plain)
                .accessibilityLabel("Hide plate calculator")
            }

            if let loading {
                BarbellSideView(plates: loading.platesPerSide, heaviest: unit.weight(fromKilograms: plates.map(\.weight).max() ?? 25), unit: unit)
                if !loading.isExact, let wanted {
                    closest(loading, wanted: wanted, unit: unit)
                }
            } else {
                Text("Enter a weight to see the plates for each side.")
                    .font(.subheadline)
                    .foregroundStyle(.secondary)
                    .frame(maxWidth: .infinity, minHeight: 60, alignment: .leading)
            }
        }
        .padding(12)
        .background(.regularMaterial, in: RoundedRectangle(cornerRadius: 18, style: .continuous))
        .shadow(color: .black.opacity(0.15), radius: 10, y: 2)
        .padding(.horizontal, 12)
        .padding(.bottom, 8)
    }

    typealias Target = PlateCalculatorStore.Target

    /// The warning for a weight that can't be loaded, with the button to take the closest one
    private func closest(_ loading: PlateLoading, wanted: Double, unit: UnitSystem) -> some View {
        HStack(spacing: 8) {
            Image(systemName: "exclamationmark.triangle.fill")
                .foregroundStyle(.orange)
            Text("\(format(wanted)) \(unit.weightSymbol) can't be loaded, the closest is \(format(loading.total)) \(unit.weightSymbol).")
                .font(.footnote)
                .fixedSize(horizontal: false, vertical: true)
            Spacer(minLength: 4)
            Button {
                store.apply(kilograms: unit.kilograms(fromEnteredWeight: loading.total))
            } label: {
                Text("Use \(format(loading.total))")
                    .font(.footnote.weight(.semibold))
                    .foregroundStyle(userSettings.appColorForeground)
                    .padding(.horizontal, 10)
                    .padding(.vertical, 6)
                    .background(userSettings.appColor, in: Capsule())
                    .fixedSize()
            }
            .buttonStyle(.plain)
        }
        .accessibilityElement(children: .combine)
    }

    private func format(_ weight: Double) -> String {
        UnitSystem.number(weight, maxDecimals: 2)
    }
}

/// One side of the bar: the end of the bar with the collar, then the plates from the inside out, each with its weight
/// below. Their sizes follow their weights, so that the big plates look big.
struct BarbellSideView: View {

    /// Their weights in `unit`, as `PlateCalculator.load` returns them
    let plates: [Plate]
    /// The heaviest plate of the set in `unit`, which is drawn at the full height
    let heaviest: Double
    let unit: UnitSystem

    private let maxPlateHeight: CGFloat = 56

    var body: some View {
        HStack(alignment: .center, spacing: 0) {
            // the bar and the collar
            Rectangle()
                .fill(Color(.systemGray3))
                .frame(width: 18, height: 8)
            RoundedRectangle(cornerRadius: 2)
                .fill(Color(.systemGray2))
                .frame(width: 6, height: 26)
            if plates.isEmpty {
                Rectangle()
                    .fill(Color(.systemGray3))
                    .frame(width: 40, height: 8)
                Text("Empty bar")
                    .font(.footnote)
                    .foregroundStyle(.secondary)
                    .padding(.leading, 10)
            } else {
                ScrollView(.horizontal, showsIndicators: false) {
                    HStack(alignment: .center, spacing: 2) {
                        ForEach(Array(plates.enumerated()), id: \.offset) { _, plate in
                            plateView(plate)
                        }
                        // the end of the sleeve
                        Rectangle()
                            .fill(Color(.systemGray3))
                            .frame(width: 22, height: 8)
                    }
                    .padding(.leading, 2)
                }
            }
        }
        .frame(height: maxPlateHeight + 18)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(plates.isEmpty ? String(localized: "Empty bar") : String(localized: "On each side: \(plates.map { "\(label($0)) \(unit.weightSymbol)" }.joined(separator: ", "))"))
    }

    private func plateView(_ plate: Plate) -> some View {
        let color = Color(hex: plate.color) ?? .gray
        return VStack(spacing: 2) {
            RoundedRectangle(cornerRadius: 4, style: .continuous)
                .fill(color)
                .overlay {
                    // white and very light plates on a light background
                    RoundedRectangle(cornerRadius: 4, style: .continuous)
                        .strokeBorder(Color.primary.opacity(0.25), lineWidth: 1)
                }
                .frame(width: width(plate), height: height(plate))
                .frame(height: maxPlateHeight)
            Text(label(plate))
                .font(.caption2.weight(.semibold))
                .monospacedDigit()
                .lineLimit(1)
                .fixedSize()
                .frame(minWidth: width(plate))
        }
    }

    /// Between 0 and 1, the heaviest plate of the set is 1
    private func share(_ plate: Plate) -> Double {
        min(max(plate.weight / max(heaviest, 0.001), 0), 1).squareRoot()
    }

    /// The heaviest plate is the full height, the lightest at least about a third of it
    private func height(_ plate: Plate) -> CGFloat {
        maxPlateHeight * CGFloat(0.35 + 0.65 * share(plate))
    }

    private func width(_ plate: Plate) -> CGFloat {
        CGFloat(10 + 9 * share(plate))
    }

    private func label(_ plate: Plate) -> String {
        UnitSystem.number(plate.weight, maxDecimals: 2)
    }
}
