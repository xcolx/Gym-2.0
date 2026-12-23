//
//  NumberInsertView.swift
//  Gym 2.0
//
//  Created by Colin Rüegg on 29.08.2024.
//

import SwiftUI

struct NumberInsertView: View {

    @Bindable var workoutExercise: WorkoutExercise
    /// In the workout in progress: at most four rows, more scroll. Editing a past workout shows all of them.
    var limitsRows = true
    @Environment(UserSettings.self) var userSettings
    @Environment(StopwatchStore.self) var stopwatchStore: StopwatchStore?
    @Environment(PlateCalculatorStore.self) var plateCalculator: PlateCalculatorStore?

    // The text of every field per tracked metric, in the unit the user picked
    @State var strings: [SetMetric: [String]] = [:]

    @FocusState var focusedField: Field?

    // Triggers of the haptics. They are played from here, not from the buttons of the stopwatch in the keyboard toolbar.
    @State private var stopwatchEvent = StopwatchEvent(kind: .stopped)
    @State private var rejectedInputs = 0

    /// What the stopwatch did last. The count tells two equal events in a row apart, e.g. stopped twice.
    private struct StopwatchEvent: Equatable {
        enum Kind {
            case started, paused, stopped
        }
        var kind: Kind
        var count = 0

        mutating func note(_ kind: Kind) {
            self.kind = kind
            count += 1
        }
    }

    struct Field: Hashable {
        let metric: SetMetric
        let set: Int
    }

    // Smaller fields when there are many columns
    private var fieldFont: Font {
        workoutExercise.trackedMetrics.count <= 2 ? .title3.weight(.semibold) : .headline
    }

    var body: some View {
        // Removed from the workout and deleted: the view can be updated once more before it is removed, and reading a
        // deleted exercise crashes
        if !workoutExercise.isGone {
            content
        }
    }

    private var content: some View {

        VStack(spacing: 6) {
            HStack(spacing: 8) {
                Text("Set")
                    .frame(width: setColumnWidth)
                ForEach(workoutExercise.trackedMetrics, id: \.self) { metric in
                    Text(header(metric))
                        .lineLimit(1)
                        .minimumScaleFactor(0.5)
                        .frame(maxWidth: .infinity)
                }
            }
            .font(.caption.weight(.semibold))
            .foregroundStyle(.secondary)
            .frame(height: 20)

            if limitsRows {
                // At most four rows are shown, more scroll, so that the buttons below stay in place
                ScrollView {
                    rows
                }
                .frame(height: rowsHeight)
                // The last sets are shown, and an added set scrolls into view as the rows grow. Scrolling to it from
                // the change of the count ran before the new row was laid out, then only every second add scrolled.
                .defaultScrollAnchor(.bottom)
                .scrollBounceBehavior(.basedOnSize)
                // shows that there are more sets than the four rows
                .scrollIndicatorsFlash(onAppear: true)
            } else {
                rows
            }
        }
            .toolbar {
                // The decimal pad has no minus key, only the intensity can be negative
                if let focusedField, focusedField.metric == .intensity {
                    ToolbarItemGroup(placement: .keyboard) {
                        Button("±") {
                            toggleSign(focusedField)
                        }
                        Spacer()
                    }
                }
                // Only in the performing workout, there the store is in the environment
                if let focusedField, focusedField.metric == .weights, let plateCalculator, workoutExercise.usesBarbell {
                    ToolbarItemGroup(placement: .keyboard) {
                        plateCalculatorButton(plateCalculator)
                        Spacer()
                    }
                }
                // Only in the performing workout, there the store is in the environment
                if let focusedField, focusedField.metric == .time, let stopwatchStore {
                    ToolbarItemGroup(placement: .keyboard) {
                        stopwatch(focusedField, store: stopwatchStore)
                    }
                }
            }
            .onAppear{
                setStrings()
            }
            .onChange(of: workoutExercise.entryCount){
                setStrings()
            }
            .onChange(of: workoutExercise.trackedMetrics){
                setStrings()
            }
            .onChange(of: userSettings.weightUnit){
                setStrings()
            }
            .onChange(of: userSettings.distanceUnit){
                setStrings()
            }
            // The field shows the value formatted once it is left, e.g. "90" as "1:30" or "10000" as "10'000"
            .onChange(of: focusedField){ oldField, _ in
                if let oldField {
                    showStoredValue(oldField)
                }
            }
            // The plate calculator follows the focused weight field, also while the user types
            .onChange(of: plateCalculatorTarget, initial: true) { _, target in
                guard let plateCalculator else { return }
                if let target {
                    plateCalculator.focus(target)
                } else {
                    plateCalculator.unfocus(exercise: workoutExercise.persistentModelID)
                }
            }
            .onChange(of: plateCalculator?.applied) { _, applied in
                guard let applied, applied.target.exercise == workoutExercise.persistentModelID,
                      focusedField == Field(metric: .weights, set: applied.target.set),
                      workoutExercise.tracks(.weights), applied.target.set < workoutExercise.entryCount else { return }
                workoutExercise.setValue(applied.kilograms, of: .weights, at: applied.target.set)
                showStoredValue(Field(metric: .weights, set: applied.target.set))
            }
            // The stopwatch is started right before the set, without looking at the phone any longer
            .sensoryFeedback(trigger: stopwatchEvent) { _, event in
                switch event.kind {
                case .started: .impact(weight: .medium)
                case .paused: .impact(weight: .light)
                case .stopped: .success
                }
            }
            // The field silently shows the stored value again
            .sensoryFeedback(.error, trigger: rejectedInputs)

    }

    private let rowHeight: CGFloat = 40
    private let rowSpacing: CGFloat = 6
    // between the sets of a unilateral exercise, more than between its two sides
    private let pairSpacing: CGFloat = 12
    private let maxVisibleRows = 4

    private var setColumnWidth: CGFloat {
        workoutExercise.unilateral ? 52 : 36
    }

    // Four rows, or two sets of a unilateral exercise with both sides
    private var rowsHeight: CGFloat {
        let rows = max(1, min(workoutExercise.entryCount, maxVisibleRows))
        if workoutExercise.unilateral {
            let pairs = max(1, (rows + 1) / 2)
            return CGFloat(pairs) * (2 * rowHeight + rowSpacing) + CGFloat(pairs - 1) * pairSpacing
        }
        return CGFloat(rows) * rowHeight + CGFloat(rows - 1) * rowSpacing
    }

    @ViewBuilder
    private var rows: some View {
        if workoutExercise.unilateral {
            VStack(spacing: pairSpacing) {
                ForEach(0..<(workoutExercise.entryCount / 2), id: \.self) { pair in
                    // One number for both sides, the sides next to their fields
                    HStack(spacing: 8) {
                        HStack(spacing: 4) {
                            setNumber(pair)
                            VStack(spacing: rowSpacing) {
                                sideLabel("R")
                                sideLabel("L")
                            }
                        }
                        .frame(width: setColumnWidth, alignment: .leading)
                        VStack(spacing: rowSpacing) {
                            fields(set: pair * 2)
                            fields(set: pair * 2 + 1)
                        }
                    }
                }
            }
        } else {
            VStack(spacing: rowSpacing) {
                ForEach(0..<workoutExercise.entryCount, id: \.self) { set in
                    HStack(spacing: 8) {
                        setNumber(set)
                            .frame(width: setColumnWidth)
                        fields(set: set)
                    }
                }
            }
        }
    }

    private func setNumber(_ index: Int) -> some View {
        Text("\(index + 1)")
            .font(.subheadline.weight(.semibold))
            .monospacedDigit()
            .foregroundStyle(userSettings.appColor)
            .frame(width: 30, height: 30)
            .background(userSettings.appColor.opacity(0.15), in: Circle())
            .accessibilityLabel("Set \(index + 1)")
    }

    private func sideLabel(_ side: String) -> some View {
        Text(side)
            .font(.caption.weight(.bold))
            .foregroundStyle(.secondary)
            .frame(width: 16, height: rowHeight)
            .accessibilityLabel(side == "R" ? "Right" : "Left")
    }

    @ViewBuilder
    private func fields(set: Int) -> some View {
        HStack(spacing: 8) {
            ForEach(workoutExercise.trackedMetrics, id: \.self) { metric in
                if let values = strings[metric], values.count == workoutExercise.entryCount {
                    field(metric, set: set)
                } else {
                    Color.clear.frame(height: rowHeight)
                }
            }
        }
    }

    private func field(_ metric: SetMetric, set: Int) -> some View {
        TextField(placeholder(metric), text: binding(metric, set: set))
            .font(fieldFont)
            .fontDesign(.rounded)
            .monospacedDigit()
            .multilineTextAlignment(.center)
            .frame(height: rowHeight)
            .keyboardType(keyboard(metric))
            .focused($focusedField, equals: Field(metric: metric, set: set))
            .background(Color(.tertiarySystemFill), in: RoundedRectangle(cornerRadius: 10, style: .continuous))
            .overlay {
                if focusedField == Field(metric: metric, set: set) {
                    RoundedRectangle(cornerRadius: 10, style: .continuous)
                        .strokeBorder(userSettings.appColor, lineWidth: 2)
                }
            }
    }

    func binding(_ metric: SetMetric, set: Int) -> Binding<String> {
        Binding(
            get: { strings[metric]?[safe: set] ?? "" },
            set: { text in
                guard strings[metric]?.indices.contains(set) == true else { return }
                strings[metric]?[set] = text
                textChanged(metric, set: set)
            }
        )
    }

    func header(_ metric: SetMetric) -> String {
        switch metric {
        case .reps: String(localized: "Reps")
        case .weights: userSettings.weightUnit.weightSymbol
        case .time: String(localized: "Time")
        case .intensity: String(localized: "Level")
        case .distance: userSettings.distanceUnit.distanceSymbol
        }
    }

    func placeholder(_ metric: SetMetric) -> String {
        metric == .time ? "m.ss" : ""
    }

    func keyboard(_ metric: SetMetric) -> UIKeyboardType {
        metric == .reps ? .numberPad : .decimalPad
    }

    // Takes the entered text over if it is valid, otherwise the field shows the stored value again. An empty field
    // removes the value, 0 is a value. Partial input like "-" or "1:" is kept as it is.
    func textChanged(_ metric: SetMetric, set: Int) {
        guard !workoutExercise.isGone, let text = strings[metric]?[safe: set], workoutExercise.tracks(metric) else { return }

        let stored = workoutExercise.value(of: metric, at: set)
        if isWithoutValue(text, metric: metric) {
            if stored != nil {
                workoutExercise.setValue(nil, of: metric, at: set)
            }
        } else if let value = parse(text, metric: metric), metric.range.contains(value) {
            // Not set again for the value that is shown, e.g. right after setStrings formatted it
            if stored.flatMap({ parse(format($0, metric: metric), metric: metric) }) != value {
                // "-0" on the way to "-0.5" is 0
                workoutExercise.setValue(value == 0 ? 0 : value, of: metric, at: set)
            }
        } else {
            showStoredValue(Field(metric: metric, set: set))
            rejectedInputs += 1
        }
    }

    func showStoredValue(_ field: Field) {
        // e.g. the field loses the focus because its exercise was deleted
        guard !workoutExercise.isGone, strings[field.metric]?.indices.contains(field.set) == true,
              workoutExercise.tracks(field.metric) else { return }
        strings[field.metric]?[field.set] = storedText(field.metric, set: field.set)
    }

    // Empty if no value was entered, an entered 0 is shown
    func storedText(_ metric: SetMetric, set: Int) -> String {
        workoutExercise.value(of: metric, at: set).map { format($0, metric: metric) } ?? ""
    }

    // An empty field, or only the first character of a value: the sign of an intensity or the point of a time
    func isWithoutValue(_ text: String, metric: SetMetric) -> Bool {
        switch text.latinDigits.trimmingCharacters(in: .whitespaces) {
        case "": true
        case "-": metric == .intensity
        case ".", ",", ":": metric == .time
        default: false
        }
    }

    // The value in the stored unit, nil if the text is invalid
    func parse(_ text: String, metric: SetMetric) -> Double? {
        // e.g. a German keyboard enters a comma
        let text = text.latinDigits.trimmingCharacters(in: .whitespaces)
            .replacingOccurrences(of: ",", with: ".")
            .replacingOccurrences(of: "'", with: "")
        switch metric {
        case .reps:
            return Int(text).map(Double.init)
        case .weights:
            return Double(text).map { userSettings.weightUnit.kilograms(fromEnteredWeight: $0) }
        case .time:
            return Self.seconds(from: text).map(Double.init)
        case .intensity:
            return Double(text)
        case .distance:
            return Double(text).map { userSettings.distanceUnit.meters(fromDistance: $0) }
        }
    }

    // The text of a stored value in the unit the user picked, e.g. "80.5" or "1:30"
    func format(_ value: Double, metric: SetMetric) -> String {
        switch metric {
        case .reps:
            return String(Int(value))
        case .weights:
            return UnitSystem.number(userSettings.weightUnit.weight(fromKilograms: value), maxDecimals: 1)
        case .time:
            return StatsSummary.formatSetTime(seconds: Int(value))
        case .intensity:
            return UnitSystem.number(value, maxDecimals: 2)
        case .distance:
            return Self.groupThousands(UnitSystem.number(userSettings.distanceUnit.distance(fromMeters: value), maxDecimals: 1))
        }
    }

    // e.g. "10000.5" as "10'000.5", numbers below 1000 stay the same
    static func groupThousands(_ number: String) -> String {
        // a comma in German
        let separator = number.firstIndex { $0 == "." || $0 == "," } ?? number.endIndex
        var integer = String(number[..<separator])
        var index = integer.endIndex
        while integer.distance(from: integer.startIndex, to: index) > 3 {
            index = integer.index(index, offsetBy: -3)
            integer.insert("'", at: index)
        }
        return integer + number[separator...]
    }

    // Without a point the number are seconds, "90" is 1:30. With a point it are minutes and seconds, "5.59" is 5:59,
    // "0.1" is 0:10 and seconds from 60 carry over, "8.79" is 9:19. A formatted time like "1:30" or "1:00:00" is read too.
    static func seconds(from text: String) -> Int? {
        let separator: Character = text.contains(":") ? ":" : "."
        let parts = text.split(separator: separator, omittingEmptySubsequences: false)
        guard parts.allSatisfy({ $0.allSatisfy(\.isASCIIDigit) }) else { return nil }

        if separator == ":" {
            guard parts.count <= 3 else { return nil }
            return parts.reduce(0) { $0 * 60 + (Int($1) ?? 0) }
        }
        guard parts.count <= 2 else { return nil }
        let first = Int(parts[0]) ?? 0
        guard parts.count == 2 else { return first }
        // the digits after the point are the seconds like decimals, so one digit are tens of seconds
        let secondsText = parts[1]
        guard secondsText.count <= 2 else { return nil }
        let seconds = (Int(secondsText) ?? 0) * (secondsText.count == 1 ? 10 : 1)
        return first * 60 + seconds
    }

    /// The focused weight field of a barbell exercise, for the plate calculator
    private var plateCalculatorTarget: PlateCalculatorStore.Target? {
        guard plateCalculator != nil, let focusedField, focusedField.metric == .weights, !workoutExercise.isGone,
              focusedField.set < workoutExercise.entryCount, workoutExercise.usesBarbell else { return nil }
        return PlateCalculatorStore.Target(
            exercise: workoutExercise.persistentModelID,
            set: focusedField.set,
            kilograms: workoutExercise.value(of: .weights, at: focusedField.set)
        )
    }

    /// Shows and hides the plate calculator above the keyboard
    func plateCalculatorButton(_ store: PlateCalculatorStore) -> some View {
        Button {
            withAnimation(.snappy(duration: 0.2)) { store.isShown.toggle() }
        } label: {
            Label(store.isShown ? "Hide plates" : "Plates", systemImage: store.isShown ? "chevron.down.circle" : "circle.grid.cross")
                .labelStyle(.titleAndIcon)
        }
        .accessibilityLabel(store.isShown ? "Hide plate calculator" : "Show plate calculator")
    }

    // Start at 0, pause and stop while running, resume and stop while paused.
    // Stop takes the measured time over into the field.
    func stopwatch(_ field: Field, store: StopwatchStore) -> some View {
        let key = StopwatchStore.Key(workoutExercise: workoutExercise.persistentModelID, set: field.set)
        let fieldSeconds = workoutExercise.value(of: .time, at: field.set) ?? 0
        let stopwatch = store.stopwatch(for: key, fieldSeconds: fieldSeconds)

        return HStack{
            TimelineView(.periodic(from: .now, by: 0.1)) { context in
                Text(Self.formatStopwatch(stopwatch.elapsed(at: context.date)))
                    .font(.headline.monospacedDigit())
            }
            Spacer()
            if stopwatch.isRunning {
                Button("Pause") {
                    store.pause(key, fieldSeconds: fieldSeconds)
                    stopwatchEvent.note(.paused)
                }
                Button("Stop") {
                    stopStopwatch(field, key: key, store: store, fieldSeconds: fieldSeconds)
                }
            } else if stopwatch.accumulated > 0 {
                Button("Resume") {
                    store.start(key, fieldSeconds: fieldSeconds)
                    stopwatchEvent.note(.started)
                }
                Button("Stop") {
                    stopStopwatch(field, key: key, store: store, fieldSeconds: fieldSeconds)
                }
            } else {
                Button("Start") {
                    store.start(key, fieldSeconds: fieldSeconds)
                    stopwatchEvent.note(.started)
                }
            }
        }
    }

    func stopStopwatch(_ field: Field, key: StopwatchStore.Key, store: StopwatchStore, fieldSeconds: Double) {
        let seconds = store.stop(key, fieldSeconds: fieldSeconds).rounded()
        let value = min(max(seconds, SetMetric.time.range.lowerBound), SetMetric.time.range.upperBound)
        workoutExercise.setValue(value, of: .time, at: field.set)
        showStoredValue(field)
        stopwatchEvent.note(.stopped)
    }

    // e.g. "1:05.3", with the tenths of a second so the user sees it running
    static func formatStopwatch(_ interval: TimeInterval) -> String {
        let tenths = Int(interval * 10)
        return StatsSummary.formatSetTime(seconds: tenths / 10) + ".\(tenths % 10)"
    }

    func toggleSign(_ field: Field) {
        guard let text = strings[field.metric]?[safe: field.set] else { return }
        let newText = text.hasPrefix("-") ? String(text.dropFirst()) : "-" + text
        strings[field.metric]?[field.set] = newText
        textChanged(field.metric, set: field.set)
    }

    func setStrings(){
        var newStrings: [SetMetric: [String]] = [:]
        for metric in workoutExercise.trackedMetrics {
            newStrings[metric] = (0..<workoutExercise.entryCount).map { storedText(metric, set: $0) }
        }
        strings = newStrings
    }


}

private extension Character {
    var isASCIIDigit: Bool {
        isASCII && isNumber
    }
}
