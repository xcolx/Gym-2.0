//
//  PostPrompt.swift
//  Gym 2.0
//
//  Created by Colin Rüegg on 30.12.2026.
//

import Foundation
import SwiftUI

/// Whether an ended workout is posted for the friends: right away with the setting UserSettings.autoPost, otherwise the
/// user is asked, unless they answered "Never" on this device. That is kept in the UserDefaults and not synced, the
/// settings can turn the question on again.
enum PostPrompt {
    static let key = "asksToPostWorkouts"

    enum Decision {
        case post, ask, nothing
    }

    static func decision(for workout: Workout, autoPost: Bool, asks: Bool) -> Decision {
        // e.g. a posted workout that was continued
        guard workout.post != true else { return .nothing }
        if autoPost { return .post }
        return asks ? .ask : .nothing
    }
}

extension EnvironmentValues {
    @Entry var offerPost = OfferPostAction { _ in }
}

/// Posts a workout that was just ended or asks whether to, see PostPrompt. Set by MainView.
struct OfferPostAction: Equatable {
    let action: (Workout) -> Void

    func callAsFunction(_ workout: Workout) {
        action(workout)
    }

    // Always equal like CelebrateWorkoutAction, so that the views that read it don't update whenever MainView does
    static func == (lhs: Self, rhs: Self) -> Bool { true }
}
