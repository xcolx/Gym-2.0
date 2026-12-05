//
//  ProfileCameraZoomTests.swift
//  Gym 2.0Tests
//
//  Created by Colin Rüegg on 05.12.2026.
//
//  The crop view frames a photo taken with the profile camera as its viewfinder did
//

import CoreGraphics
import Testing
@testable import Gym_2_0

@MainActor
@Suite struct ProfileCameraZoomTests {

    @Test func zoomsInAsMuchAsThePreviewFillsItsArea() {
        // A 3:4 photo fills a tall preview by its height: 800 pt high, so 600 pt wide, in a circle of 368 pt
        let zoom = ProfileCameraView.zoom(of: CGSize(width: 3024, height: 4032), previewSize: CGSize(width: 400, height: 800), diameter: 368)
        #expect(abs(zoom - 600.0 / 368) < 0.0001)
    }

    @Test func keepsZoomOneWhenThePhotoFitsTheCircle() {
        let zoom = ProfileCameraView.zoom(of: CGSize(width: 1000, height: 1000), previewSize: CGSize(width: 400, height: 400), diameter: 400)
        #expect(zoom == 1)
    }

    @Test func fallsBackToZoomOneForAnEmptyPhoto() {
        #expect(ProfileCameraView.zoom(of: .zero, previewSize: CGSize(width: 400, height: 800), diameter: 368) == 1)
    }
}
