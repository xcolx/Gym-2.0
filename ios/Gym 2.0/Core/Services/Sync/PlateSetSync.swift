//
//  PlateSetSync.swift
//  Gym 2.0
//
//  Created by Colin Rüegg on 13.12.2026.
//

import Foundation
import OSLog
import SwiftData

/// Pushes the plate sets the user created or changed and pulls all plate sets of the server: the public ones and the
/// user's own. The backend has no delta for them, the list is short, so every pull loads all of them. Used by
/// `SyncService`.
@MainActor
final class PlateSetSync {

    private let context: ModelContext
    private let plateSetService: PlateSetService
    private let rejections: SyncRejections

    init(context: ModelContext, plateSetService: PlateSetService, rejections: SyncRejections) {
        self.context = context
        self.plateSetService = plateSetService
        self.rejections = rejections
    }

    // MARK: - Push

    func push() async throws {
        for plateSet in try context.fetchAll(PlateSet.self) where !plateSet.isPublic && plateSet.syncState != .synced {
            do {
                if let serverId = plateSet.serverId {
                    let sent = plateSet.updateRequest
                    let dto = try await plateSetService.update(id: serverId, with: sent)
                    guard !plateSet.isGone else { continue }
                    if plateSet.updateRequest == sent {
                        plateSet.apply(dto)
                    }
                } else {
                    let sent = plateSet.newPlateSetRequest
                    let dto = try await plateSetService.create(sent)
                    guard !plateSet.isGone else {
                        PendingDeletions.add(.plateSet, serverId: dto.id)
                        continue
                    }
                    if plateSet.newPlateSetRequest == sent {
                        plateSet.apply(dto)
                    } else {
                        plateSet.serverId = dto.id
                        plateSet.syncState = .updated
                    }
                }
            } catch {
                guard error.isRejection else { throw error }
                guard !plateSet.isGone else { continue }
                rejections.didReject(plateSet, kind: "plate set", name: plateSet.name, error: error, notFound: "PlateSetNotFoundError", syncTime: nil)
            }
        }
    }

    // MARK: - Pull

    /// Replaces the stored sets with the server's. Sets with unpushed changes are kept as they are.
    func pull() async throws {
        let list: PlateSetListDTO
        do {
            list = try await plateSetService.all()
        } catch {
            // e.g. a server from before the plate sets: the stored ones are kept
            guard error.isRejection else { throw error }
            Logger.sync.error("Loading the plate sets failed: \(error.localizedDescription, privacy: .public)")
            return
        }

        let local = try context.fetchAll(PlateSet.self)
        var kept = Set<PersistentIdentifier>()
        for dto in list.plateSets {
            kept.insert(upsert(dto, into: local.matching(serverId: dto.id, clientUuid: dto.clientUuid)).persistentModelID)
        }
        for plateSet in local where !plateSet.isGone && plateSet.syncState == .synced && !kept.contains(plateSet.persistentModelID) {
            context.delete(plateSet)
        }
    }

    @discardableResult
    private func upsert(_ dto: PlateSetDTO, into match: PlateSet?) -> PlateSet {
        guard let match, !match.isGone else {
            let plateSet = PlateSet(dto)
            context.insert(plateSet)
            return plateSet
        }
        guard match.syncState == .synced else {
            // A create whose response got lost: it's on the server, the local changes are sent as an update
            if match.serverId == nil {
                match.serverId = dto.id
                match.syncState = .updated
            }
            return match
        }
        match.apply(dto)
        return match
    }
}
