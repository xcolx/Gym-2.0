//
//  ExercisesStatsDetailView.swift
//  Gym 2.0
//
//  Created by Colin Rüegg on 10.09.2024.
//

import Charts
import SwiftUI
import SwiftData

/// The stats of one exercise: the totals, its progress over time, the personal record and every time it was done
struct ExercisesStatsDetailView: View {

    @State var exercise: Exercise
    @Environment(UserSettings.self) var userSettings

    @State var filteredPastWorkoutExercises: [WorkoutExercise] = []
    @State private var chartMode: ExerciseChartMode = .cumulative
    @State private var chartMetric: ExerciseChartMetric = .heaviest
    @State private var chartRange: ExerciseChartRange = .sixMonths

    // Sorted in onAppear: a SortDescriptor through the optional relationship (\WorkoutExercise.workout?.date)
    // crashes in release builds, SwiftData can't find the optimized key path
    @Query(
        filter: #Predicate <WorkoutExercise> {$0.workout?.inProgress == false}
    ) var workoutExercises: [WorkoutExercise]

    var body: some View {
        let summary = StatsCalculator.summary(of: filteredPastWorkoutExercises)
        let records = PersonalRecords(of: exercise.recordMetrics, in: filteredPastWorkoutExercises)
        ScrollView {
            VStack(alignment: .leading, spacing: 24) {
                if filteredPastWorkoutExercises.isEmpty {
                    ContentUnavailableView("Not done yet", systemImage: "dumbbell", description: Text("You have never done this exercise. You will see your past workouts with this exercise here."))
                        .padding(.top, 40)
                } else {
                    statTiles(summary, records: records)

                    if !ExerciseChartMetric.metrics(for: exercise).isEmpty {
                        chartCard
                    }

                    if let best = records.best {
                        VStack(spacing: 12) {
                            recordCard("Personal record", value: format(best.values), set: best)
                            if let oneRepMax = records.oneRepMax, let value = records.oneRepMaxValue {
                                recordCard(
                                    "Estimated one-rep max",
                                    value: userSettings.weightUnit.formatWeight(kilograms: value),
                                    detail: format(oneRepMax.values),
                                    set: oneRepMax,
                                    color: Color(.systemGray)
                                )
                            }
                        }
                    }

                    history(records: records)
                }
            }
            .padding()
        }
        .background(Color(.systemGroupedBackground))
        .navigationTitle(exercise.name)
        .onAppear{
            // Computed once: as a computed property, cancelling updates the view again for a workout that doesn't
            // exist anymore
            self.filteredPastWorkoutExercises = workoutExercises.compactMap { workoutExercise in
                if workoutExercise.exercise == exercise {
                    return workoutExercise
                } else {
                    return nil
                }
            }
            .sorted { ($0.workout?.date ?? .distantPast) > ($1.workout?.date ?? .distantPast) }

            let metrics = ExerciseChartMetric.metrics(for: exercise)
            if !metrics.contains(chartMetric), let first = metrics.first {
                chartMetric = first
            }
        }
    }

    // MARK: - Totals

    // Only the values the exercise tracks
    private func statTiles(_ summary: StatsSummary, records: PersonalRecords) -> some View {
        let weightUnit = userSettings.weightUnit
        let distanceUnit = userSettings.distanceUnit
        let recordTile = ("Personal record", records.best.map { format($0.values) } ?? "–")
        var tiles: [(title: String, value: String)] = [
            ("Workouts", "\(summary.workouts)"),
            ("Sets", "\(summary.sets)"),
        ]
        if exercise.tracksReps {
            tiles.append(("Total reps", "\(Int(summary.reps.total))"))
            tiles.append(("Avg reps per set", average(summary.reps) { UnitSystem.number($0, maxDecimals: 1) }))
        }
        if exercise.tracksWeights {
            if exercise.tracksReps {
                tiles.append(("Volume", weightUnit.formatVolume(kilograms: summary.volume)))
            }
            tiles.append(recordTile)
        }
        if exercise.tracksTime {
            tiles.append(("Total time", StatsSummary.formatTime(seconds: summary.time.total)))
            tiles.append(("Avg time per set", average(summary.time) { StatsSummary.formatTime(seconds: $0) }))
            tiles.append(("Longest set", maximum(summary.time) { StatsSummary.formatTime(seconds: $0) }))
        }
        if exercise.tracksIntensity {
            tiles.append(("Avg intensity", average(summary.intensity, StatsSummary.formatIntensity)))
            tiles.append(("Highest intensity", maximum(summary.intensity, StatsSummary.formatIntensity)))
        }
        if exercise.tracksDistance {
            tiles.append(("Total distance", distanceUnit.formatDistance(meters: summary.distance.total)))
            tiles.append(("Avg distance per set", average(summary.distance) { distanceUnit.formatDistance(meters: $0) }))
            tiles.append(("Longest set", maximum(summary.distance) { distanceUnit.formatDistance(meters: $0) }))
        }
        // With the weight tiles if the exercise tracks weights, else last
        if !exercise.tracksWeights {
            tiles.append(recordTile)
        }

        return LazyVGrid(columns: [GridItem(.flexible(), spacing: 10), GridItem(.flexible(), spacing: 10)], spacing: 10) {
            ForEach(Array(tiles.enumerated()), id: \.offset) { _, tile in
                VStack(alignment: .leading, spacing: 4) {
                    Text(tile.title)
                        .font(.footnote)
                        .foregroundStyle(.secondary)
                        .lineLimit(1)
                    Text(tile.value)
                        .font(.title3.bold())
                        .fontDesign(.rounded)
                        .monospacedDigit()
                        // large numbers shrink instead of wrapping out of the tile
                        .lineLimit(1)
                        .minimumScaleFactor(0.5)
                }
                .padding(12)
                .frame(maxWidth: .infinity, alignment: .leading)
                .cardBackground()
                .accessibilityElement(children: .combine)
            }
        }
    }

    // "–" if no value was entered yet
    func average(_ metric: StatsSummary.Metric, _ format: (Double) -> String) -> String {
        metric.average.map(format) ?? "–"
    }

    func maximum(_ metric: StatsSummary.Metric, _ format: (Double) -> String) -> String {
        metric.count > 0 ? format(metric.max) : "–"
    }

    // MARK: - Progress

    private var chartCard: some View {
        // without a metric that adds up, there is only the single mode
        let canAccumulate = !ExerciseChartMetric.cumulativeMetrics(for: exercise).isEmpty
        let mode = canAccumulate ? chartMode : .single
        let metrics = ExerciseChartMetric.metrics(for: exercise, mode: mode)
        // heaviest or intensity stay chosen for the single mode, the cumulative one shows its first metric meanwhile
        let metric = metrics.contains(chartMetric) ? chartMetric : (metrics.first ?? chartMetric)
        let points = ExerciseChartMetric.points(
            of: filteredPastWorkoutExercises,
            metric: metric,
            mode: mode,
            from: chartRange.start(from: .now),
            weightUnit: userSettings.weightUnit,
            distanceUnit: userSettings.distanceUnit
        )

        return VStack(alignment: .leading, spacing: 12) {
            HStack(alignment: .firstTextBaseline) {
                Text("Progress")
                    .font(.headline)
                Spacer()
                Text(metric.unit(weightUnit: userSettings.weightUnit, distanceUnit: userSettings.distanceUnit))
                    .font(.footnote)
                    .foregroundStyle(.secondary)
            }

            if canAccumulate {
                AppColorSegmentedPicker(options: ExerciseChartMode.allCases, selection: $chartMode) { $0.title }
            }

            if metrics.count > 1 {
                // the shown metric, which is not the chosen one if that doesn't add up in the cumulative mode
                AppColorSegmentedPicker(
                    options: metrics,
                    selection: Binding(get: { metric }, set: { chartMetric = $0 })
                ) { $0.title }
            }

            Group {
                if points.isEmpty {
                    Text("No values in this period.")
                        .font(.subheadline)
                        .foregroundStyle(.secondary)
                        .frame(maxWidth: .infinity, maxHeight: .infinity)
                } else {
                    Chart(Array(points.enumerated()), id: \.offset) { _, point in
                        LineMark(x: .value("Date", point.date), y: .value(metric.title, point.value))
                            .interpolationMethod(.monotone)
                        PointMark(x: .value("Date", point.date), y: .value(metric.title, point.value))
                            .symbolSize(points.count > 30 ? 12 : 30)
                    }
                    .foregroundStyle(userSettings.appColor)
                    .chartYScale(domain: .automatic(includesZero: false))
                }
            }
            .frame(height: 180)

            AppColorSegmentedPicker(options: ExerciseChartRange.allCases, selection: $chartRange) { $0.rawValue }
        }
        .padding()
        .cardBackground()
    }

    // MARK: - Personal record

    private func format(_ values: SetRecordValues) -> String {
        PersonalRecords.format(values, weightUnit: userSettings.weightUnit, distanceUnit: userSettings.distanceUnit)
    }

    /// A record with the set it was done in. `detail` is the set, if the value isn't the set itself.
    private func recordCard(_ title: String, value: String, detail: String? = nil, set: RecordSet, color: Color? = nil) -> some View {
        let color = color ?? userSettings.appColor
        return HStack(spacing: 14) {
            Image(systemName: "trophy.fill")
                .font(.title2)
                .foregroundStyle(color)
                .frame(width: 44, height: 44)
                .background(color.opacity(0.12), in: Circle())
            VStack(alignment: .leading, spacing: 2) {
                Text(title)
                    .font(.footnote)
                    .foregroundStyle(.secondary)
                Text(value)
                    .font(.title3.bold())
                    .fontDesign(.rounded)
                if let workout = set.workoutExercise.workout {
                    Text([detail, workout.name, formatDate(date: workout.date)].compactMap { $0 }.joined(separator: " · "))
                        .font(.subheadline)
                        .foregroundStyle(.secondary)
                }
            }
            Spacer()
        }
        .padding()
        .cardBackground()
        .accessibilityElement(children: .combine)
    }

    // MARK: - History

    private func history(records: PersonalRecords) -> some View {
        VStack(alignment: .leading, spacing: 10) {
            Text("History")
                .font(.title3.bold())
                .padding(.horizontal, 4)

            ExerciseHistoryCard(workoutExercises: filteredPastWorkoutExercises, records: records)
        }
    }
}

// MARK: - Chart

/// What the progress chart of an exercise shows, one value per time it was done
enum ExerciseChartMetric: String, Hashable, CaseIterable {
    case heaviest
    case volume
    case reps
    case time
    case intensity
    case distance

    var title: String {
        switch self {
        case .heaviest: "Heaviest"
        case .volume: "Volume"
        case .reps: "Reps"
        case .time: "Time"
        case .intensity: "Intensity"
        case .distance: "Distance"
        }
    }

    /// The metrics the exercise tracks
    static func metrics(for exercise: Exercise) -> [ExerciseChartMetric] {
        var metrics: [ExerciseChartMetric] = []
        if exercise.tracksWeights { metrics.append(.heaviest) }
        if exercise.tracksWeights && exercise.tracksReps { metrics.append(.volume) }
        if exercise.tracksReps { metrics.append(.reps) }
        if exercise.tracksTime { metrics.append(.time) }
        if exercise.tracksIntensity { metrics.append(.intensity) }
        if exercise.tracksDistance { metrics.append(.distance) }
        return metrics
    }

    func unit(weightUnit: UnitSystem, distanceUnit: UnitSystem) -> String {
        switch self {
        case .heaviest, .volume: weightUnit.weightSymbol
        case .reps: "reps"
        case .time: "min"
        case .intensity: "level"
        case .distance: distanceUnit.distanceSymbol
        }
    }

    /// In the units of the user, nil if no value above 0 was entered
    func value(of workoutExercise: WorkoutExercise, weightUnit: UnitSystem, distanceUnit: UnitSystem) -> Double? {
        let value: Double
        switch self {
        case .heaviest:
            // without the failed attempts, like the personal record
            let weights = (workoutExercise.weights ?? []).enumerated().compactMap { index, weight in
                workoutExercise.isFailedAttempt(at: index) ? nil : weight
            }
            value = weightUnit.weight(fromKilograms: weights.max() ?? 0)
        case .volume:
            value = weightUnit.weight(fromKilograms: workoutExercise.volume)
        case .reps:
            value = Double(workoutExercise.totalReps)
        case .time:
            value = Double((workoutExercise.time ?? []).reduce(0) { $0 + ($1 ?? 0) }) / 60
        case .intensity:
            let entered = (workoutExercise.intensity ?? []).compactMap { $0 }
            value = entered.isEmpty ? 0 : entered.reduce(0, +) / Double(entered.count)
        case .distance:
            value = distanceUnit.distance(fromMeters: (workoutExercise.distance ?? []).reduce(0) { $0 + ($1 ?? 0) })
        }
        return value > 0 ? value : nil
    }
}

extension ExerciseChartMetric {

    /// The metrics that add up over the workouts, so they make sense as a running total
    static func cumulativeMetrics(for exercise: Exercise) -> [ExerciseChartMetric] {
        metrics(for: exercise).filter { $0 != .heaviest && $0 != .intensity }
    }

    /// The metrics the chart offers in the mode
    static func metrics(for exercise: Exercise, mode: ExerciseChartMode) -> [ExerciseChartMetric] {
        switch mode {
        case .cumulative: cumulativeMetrics(for: exercise)
        case .single: metrics(for: exercise)
        }
    }

    /// The points of the chart, oldest first, only from `start` on. In the cumulative mode each point is the total up
    /// to that time, the times before the period included, so the line keeps growing from where it was.
    static func points(
        of workoutExercises: [WorkoutExercise],
        metric: ExerciseChartMetric,
        mode: ExerciseChartMode,
        from start: Date?,
        weightUnit: UnitSystem,
        distanceUnit: UnitSystem
    ) -> [(date: Date, value: Double)] {
        let values = workoutExercises
            .compactMap { workoutExercise -> (date: Date, value: Double)? in
                guard let date = workoutExercise.workout?.date,
                      let value = metric.value(of: workoutExercise, weightUnit: weightUnit, distanceUnit: distanceUnit)
                else { return nil }
                return (date, value)
            }
            .sorted { $0.date < $1.date }
        var total = 0.0
        let points = switch mode {
        case .cumulative:
            values.map { point in
                total += point.value
                return (date: point.date, value: total)
            }
        case .single:
            values
        }
        return points.filter { point in start.map { point.date >= $0 } ?? true }
    }
}

/// Whether the progress chart shows the value of each time the exercise was done, or the total of all times up to it
enum ExerciseChartMode: String, Hashable, CaseIterable {
    case cumulative
    case single

    var title: String {
        switch self {
        case .cumulative: "Cumulative"
        case .single: "Single"
        }
    }
}

/// The period the progress chart shows
enum ExerciseChartRange: String, Hashable, CaseIterable {
    case threeMonths = "3M"
    case sixMonths = "6M"
    case year = "1Y"
    case all = "All"

    /// Nil for all
    func start(from now: Date, calendar: Calendar = .current) -> Date? {
        switch self {
        case .threeMonths: calendar.date(byAdding: .month, value: -3, to: now)
        case .sixMonths: calendar.date(byAdding: .month, value: -6, to: now)
        case .year: calendar.date(byAdding: .year, value: -1, to: now)
        case .all: nil
        }
    }
}
