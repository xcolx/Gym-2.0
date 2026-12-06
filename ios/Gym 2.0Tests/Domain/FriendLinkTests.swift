//
//  FriendLinkTests.swift
//  Gym 2.0Tests
//
//  Created by Colin Rüegg on 06.12.2026.
//
//  The link of a user's QR code and the modules of the code, like friend-link.ts and qr-code.ts of the web app
//

import Foundation
import SwiftUI
import Testing
import CoreImage
@testable import Gym_2_0

@MainActor
@Suite struct FriendLinkTests {

    @Test func linksToTheFriendsWithTheSearchForTheUsername() {
        #expect(FriendLink.url(username: "colin").absoluteString == "https://gym2.app/chat/friends?search=colin")
    }

    @Test func readsTheUsernameOfALink() throws {
        #expect(FriendLink.username(of: try #require(URL(string: "https://gym2.app/chat/friends?search=colin"))) == "colin")
        #expect(FriendLink.username(of: try #require(URL(string: "https://gym2.app/chat/friends/?search=a.b-c_1&x=1"))) == "a.b-c_1")
        #expect(FriendLink.username(ofScanned: " https://gym2.app/chat/friends?search=colin\n") == "colin")
        #expect(FriendLink.username(of: FriendLink.url(username: "anna_99")) == "anna_99")
    }

    @Test(arguments: [
        "colin",
        "https://example.com/chat/friends?search=colin",
        "http://gym2.app/chat/friends?search=colin",
        "https://gym2.app/chat?search=colin",
        "https://gym2.app/chat/friends",
        "https://gym2.app/chat/friends?search=%20",
        "https://gym2.app/verify-email?user_id=1&token=abc",
    ])
    func ignoresOtherTexts(text: String) {
        #expect(FriendLink.username(ofScanned: text) == nil)
    }

    @Test func invitesWithTheLink() {
        #expect(FriendLink.inviteText(username: "colin") == "colin wants to add you as a friend on Gym 2.0. Open this link to find them and send a friend request: https://gym2.app/chat/friends?search=colin")
    }

    @Test func readsTheModulesOfTheQRCode() throws {
        // The longest link (a username has at most 20 characters) fits into version 6 at the highest error correction
        let modules = try #require(QRCodeModules(text: FriendLink.url(username: String(repeating: "x", count: 20)).absoluteString))
        #expect(modules.size == 41)

        // The finder patterns in the top left, top right and bottom left corners: not flipped and without quiet zone
        for (left, top) in [(0, 0), (modules.size - 7, 0), (0, modules.size - 7)] {
            for y in 0..<7 {
                for x in 0..<7 {
                    let ring = max(abs(x - 3), abs(y - 3))
                    #expect(modules[left + x, top + y] == (ring != 2))
                }
            }
        }
        #expect(!modules.isFinder(x: modules.size - 1, y: modules.size - 1))
        #expect(modules.isFinder(x: 0, y: modules.size - 1))
    }

    @Test(arguments: ["#FF0000", "#FFD60A"])
    func drawsACodeThatScansDespiteTheLogo(color: String) throws {
        let link = FriendLink.url(username: "a_rather_long_name").absoluteString
        let renderer = ImageRenderer(content: QRCodeImage(text: link, color: Color(hex: color)!).frame(width: 300, height: 300))
        renderer.scale = 2
        let image = try #require(renderer.cgImage)

        // CoreImage's detector, since Vision can't detect barcodes in the simulator
        let detector = try #require(CIDetector(ofType: CIDetectorTypeQRCode, context: nil, options: [CIDetectorAccuracy: CIDetectorAccuracyHigh]))
        let features = detector.features(in: CIImage(cgImage: image)).compactMap { $0 as? CIQRCodeFeature }

        #expect(features.first?.messageString == link)
    }
}
