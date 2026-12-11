//
//  LegalDTOs.swift
//  Gym 2.0
//
//  Created by Colin Rüegg on 11.12.2026.
//

import Foundation

// Mirrors backend/app/schemas/legal.py

/// When the terms of use (gym2.app/tos) and the privacy policy (gym2.app/privacy) were last updated
struct LegalDocumentsDTO: Decodable, Equatable {
    let tosUpdatedAt: Date
    let privacyUpdatedAt: Date
}

/// Which of the current documents the user accepts. False leaves the stored acceptance as it is.
struct LegalAcceptance: Encodable, Equatable {
    let acceptedTos: Bool
    let acceptedPrivacy: Bool
}
