//
//  PlateSetService.swift
//  Gym 2.0
//
//  Created by Colin Rüegg on 13.12.2026.
//

import Foundation

/// The plate sets of the plate calculator against /plate-sets: the public ones and the current user's.
final class PlateSetService {
    private let api: APIClient

    init(api: APIClient) {
        self.api = api
    }

    /// The public sets and the user's own, always all of them
    func all() async throws -> PlateSetListDTO {
        try await api.send(.allPlateSets)
    }

    func create(_ plateSet: PlateSetRequest) async throws -> PlateSetDTO {
        try await api.send(.createPlateSet(plateSet))
    }

    /// Replaces the name, deadweight and plates. Only the user's own sets can be changed.
    func update(id: Int, with plateSet: PlateSetRequest) async throws -> PlateSetDTO {
        try await api.send(.updatePlateSet(id: id, plateSet))
    }

    func delete(id: Int) async throws {
        try await api.send(.deletePlateSet(id: id))
    }
}

private extension Endpoint {
    static let allPlateSets = Endpoint(method: .get, path: "/plate-sets")

    static func createPlateSet(_ plateSet: PlateSetRequest) -> Endpoint {
        Endpoint(method: .post, path: "/plate-sets", body: .json(plateSet))
    }

    static func updatePlateSet(id: Int, _ plateSet: PlateSetRequest) -> Endpoint {
        Endpoint(method: .put, path: "/plate-sets/\(id)", body: .json(plateSet))
    }

    static func deletePlateSet(id: Int) -> Endpoint {
        Endpoint(method: .delete, path: "/plate-sets/\(id)")
    }
}
