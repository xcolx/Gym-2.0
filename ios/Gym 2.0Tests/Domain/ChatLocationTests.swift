//
//  ChatLocationTests.swift
//  Gym 2.0Tests
//
//  Created by Colin Rüegg on 06.12.2026.
//
//  Covers the same ground as web/src/lib/domain/location.test.ts
//

import Foundation
import Testing
@testable import Gym_2_0

@Suite struct ChatLocationTests {

    @Test func formatsTheCoordinatesLikeTheServersFallbackText() {
        #expect(ChatLocation(latitude: 47.3769, longitude: 8.5417).formatted == "47.376900, 8.541700")
        #expect(ChatLocation(latitude: -33.8688197, longitude: -151.2092934).formatted == "-33.868820, -151.209293")
    }

    @Test func opensTheMapsAppWithAPin() {
        let url = ChatLocation(latitude: 47.3769, longitude: 8.5417).mapsURL
        #expect(url.absoluteString == "https://maps.apple.com/?ll=47.3769,8.5417&q=Location")
    }
}
