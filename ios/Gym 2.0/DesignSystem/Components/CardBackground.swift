//
//  CardBackground.swift
//  Gym 2.0
//
//  Created by Colin Rüegg on 03.11.2026.
//

import SwiftUI

extension View {
    /// The rounded card on the grouped background, e.g. of Home and the stats. `composited`: only the card casts the
    /// shadow, not every view on it, e.g. rows with an opaque background
    @ViewBuilder
    func cardBackground(composited: Bool = false) -> some View {
        let card = background(Color(.secondarySystemGroupedBackground), in: RoundedRectangle(cornerRadius: 20, style: .continuous))
        if composited {
            card
                .compositingGroup()
                .shadow(color: .black.opacity(0.06), radius: 10, y: 4)
        } else {
            card
                .shadow(color: .black.opacity(0.06), radius: 10, y: 4)
        }
    }
}
