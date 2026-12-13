//
//  PlateSetSyncTests.swift
//  Gym 2.0Tests
//
//  Created by Colin Rüegg on 13.12.2026.
//
//  The sync of the plate sets against FakeBackend: the public and own sets are pulled completely with every sync,
//  the own sets and the selected one are pushed.
//

import Foundation
import SwiftData
import Testing
@testable import Gym_2_0

extension GlobalStateTests {

    @MainActor
    @Suite struct PlateSetSyncTests {

        let globalState = GlobalStateSnapshot()
        let store: TestStore
        let backend = FakeBackend()

        init() throws {
            store = try TestStore()
        }

        func makeSync() async throws -> SyncService {
            let api = StubURLProtocol.client(handler: backend.handle)
            let userService = UserService(api: api)
            let authService = AuthService(api: api, userService: userService)
            try await authService.login(email: "tester@example.com", password: "test-password-1")
            try #require(authService.state == .signedIn)
            return SyncService(
                context: store.context,
                authService: authService,
                exerciseService: ExerciseService(api: api),
                workoutService: WorkoutService(api: api),
                workoutSchemeService: WorkoutSchemeService(api: api),
                plateSetService: PlateSetService(api: api),
                chatService: ChatService(api: api),
                userService: userService,
                friendService: FriendService(api: api),
                imageService: ImageService(api: api)
            )
        }

        static func plateSetJSON(id: Int, name: String, deadweight: Double = 20, isPublic: Bool, clientUUID: String? = nil) -> String {
            let uuid = clientUUID.map { "\"\($0)\"" } ?? "null"
            return """
                {"id": \(id), "client_uuid": \(uuid), "name": "\(name)", "deadweight": \(deadweight), "public": \(isPublic),
                 "plates": [{"color": "#E31B23", "weight": 25, "count": 6}, {"color": "#FFFFFF", "weight": 0.5}]}
                """
        }

        func serve(_ sets: [String]) {
            backend.on("GET", "/plate-sets") { _ in .json(#"{"plate_sets": [\#(sets.joined(separator: ","))]}"#) }
        }

        func serveUser(plateSetId: Int?) {
            let json = FakeBackend.userJSON.replacingOccurrences(of: #""language": "en""#, with: #""language": "en", "plate_set_id": \#(plateSetId.map(String.init) ?? "null")"#)
            backend.on("GET", "/users/me") { _ in .json(json) }
        }

        func me() throws -> User {
            try #require(try store.context.fetchAll(User.self).first { $0.isCurrentUser })
        }

        @Test func pullsThePublicSetsAndTheSelectedOne() async throws {
            serve([Self.plateSetJSON(id: 1, name: "Olympic Men's Barbell", isPublic: true), Self.plateSetJSON(id: 2, name: "Olympic Women's Barbell", deadweight: 15, isPublic: true)])
            serveUser(plateSetId: 2)
            let sync = try await makeSync()

            await sync.sync()

            #expect(sync.state == .idle)
            let sets = PlateSet.sorted(try store.context.fetchAll(PlateSet.self))
            #expect(sets.map(\.name) == ["Olympic Men's Barbell", "Olympic Women's Barbell"])
            #expect(sets.allSatisfy { $0.isPublic && $0.syncState == .synced })
            #expect(sets[1].deadweight == 15)
            // A server that doesn't send the count means 2
            #expect(sets[0].plates == [Plate(color: "#E31B23", weight: 25, count: 6), Plate(color: "#FFFFFF", weight: 0.5, count: 2)])
            #expect(try me().plateSet?.serverId == 2)
            #expect(PlateSet.current(in: sets, selected: try me().plateSet?.persistentModelID)?.serverId == 2)
            // Without a selection, the first public set
            #expect(PlateSet.current(in: sets, selected: nil)?.serverId == 1)

            // A set that is gone on the server is removed
            serve([Self.plateSetJSON(id: 1, name: "Olympic Men's Barbell", isPublic: true)])
            serveUser(plateSetId: nil)
            await sync.sync()
            #expect(try store.context.fetchAll(PlateSet.self).map(\.serverId) == [1])
            #expect(try me().plateSet == nil)
        }

        @Test func pushesASetCreatedOfflineAndThenSelectsIt() async throws {
            serve([Self.plateSetJSON(id: 1, name: "Olympic Men's Barbell", isPublic: true)])
            let sync = try await makeSync()
            await sync.sync()

            let garage = PlateSet(name: "Garage", deadweight: 15)
            garage.plates = [Plate(color: "#FF0000", weight: 5, count: 4), Plate(color: "#00FF00", weight: 1.25)]
            store.context.insert(garage)
            let user = try me()
            user.plateSet = garage
            user.syncState = .updated
            try store.context.save()
            #expect(sync.hasUnpushedChanges)

            let clientUUID = garage.clientUUID.uuidString
            backend.on("POST", "/plate-sets") { [self] _ in
                let created = Self.plateSetJSON(id: 30, name: "Garage", deadweight: 15, isPublic: false, clientUUID: clientUUID)
                serve([Self.plateSetJSON(id: 1, name: "Olympic Men's Barbell", isPublic: true), created])
                serveUser(plateSetId: 30)
                return .json(created, status: 201)
            }
            backend.on("PATCH", "/users/me") { _ in .json(#"{"success": true, "message": null}"#) }

            await sync.sync()

            #expect(sync.state == .idle)
            #expect(!sync.hasUnpushedChanges)
            let sent = try #require(backend.requests("POST", "/plate-sets").first?.json)
            #expect(sent["client_uuid"] as? String == clientUUID)
            #expect(sent["name"] as? String == "Garage")
            #expect(sent["deadweight"] as? Double == 15)
            #expect((sent["plates"] as? [[String: Any]])?.compactMap { $0["weight"] as? Double } == [5, 1.25])
            #expect((sent["plates"] as? [[String: Any]])?.compactMap { $0["count"] as? Int } == [4, 2])
            // The selection was sent with the server id of the new set, after it was created
            let patch = try #require(backend.requests("PATCH", "/users/me").first?.json)
            #expect(patch["plate_set_id"] as? Int == 30)
            let paths = backend.paths
            #expect(try #require(paths.firstIndex(of: "POST /plate-sets")) < (try #require(paths.firstIndex(of: "PATCH /users/me"))))
            #expect(garage.serverId == 30 && garage.syncState == .synced)
            #expect(try store.context.fetchAll(PlateSet.self).count == 2)
            #expect(try me().plateSet == garage)
        }

        @Test func pushesChangesAndDeletionsOfTheOwnSets() async throws {
            let own = Self.plateSetJSON(id: 31, name: "Garage", isPublic: false)
            serve([own])
            let sync = try await makeSync()
            await sync.sync()
            let garage = try #require(try store.context.fetchAll(PlateSet.self).first)

            garage.name = "Basement"
            garage.noteChange()
            try store.context.save()
            backend.on("PUT", "/plate-sets/31") { [self] _ in
                let changed = Self.plateSetJSON(id: 31, name: "Basement", isPublic: false)
                serve([changed])
                return .json(changed)
            }
            await sync.sync()
            #expect(backend.requests("PUT", "/plate-sets/31").first?.json?["name"] as? String == "Basement")
            #expect(garage.syncState == .synced && garage.name == "Basement")

            store.context.deleteSynced(garage)
            try store.context.save()
            backend.on("DELETE", "/plate-sets/31") { [self] _ in
                serve([])
                return .json("", status: 204)
            }
            await sync.sync()
            #expect(backend.requests("DELETE", "/plate-sets/31").count == 1)
            #expect(PendingDeletions.all.isEmpty)
            #expect(try store.context.fetchAll(PlateSet.self).isEmpty)
        }

        @Test func keepsTheSetsWhenTheServerHasNone() async throws {
            serve([Self.plateSetJSON(id: 1, name: "Olympic Men's Barbell", isPublic: true)])
            let sync = try await makeSync()
            await sync.sync()

            // e.g. an older server without the route
            backend.on("GET", "/plate-sets") { _ in .json(#"{"detail": "Not Found"}"#, status: 404) }
            await sync.sync()

            #expect(sync.state == .idle)
            #expect(try store.context.fetchAll(PlateSet.self).map(\.name) == ["Olympic Men's Barbell"])
        }

        @Test func aRejectedCreateStaysLocalAndIsReported() async throws {
            let sync = try await makeSync()
            await sync.sync()
            let garage = PlateSet(name: "Garage", deadweight: 15)
            garage.plates = [Plate(color: "#FF0000", weight: 5)]
            store.context.insert(garage)
            try store.context.save()
            backend.on("POST", "/plate-sets") { _ in
                .json(#"{"error": "InvalidUserActionError", "detail": "You can have at most 20 plate sets. Delete one to add another."}"#, status: 400)
            }

            await sync.sync()

            #expect(garage.serverId == nil && !garage.isGone)
            #expect(sync.rejectedChanges == ["The plate set “Garage” could not be saved: You can have at most 20 plate sets. Delete one to add another."])
            #expect(sync.problems.map(\.title) == ["The plate set “Garage” is not saved"])
        }
    }
}
