//
//  LocationPicker.swift
//  Gym 2.0
//
//  Created by Colin Rüegg on 06.12.2026.
//

import CoreLocation
import MapKit
import SwiftUI
import UIKit

/// Why the current position can't be sent
enum LocationProblem: Error, Equatable {
    /// Denied, or only the approximate location allowed ("Precise Location" off): a position kilometers away is no
    /// use in a chat, so it's treated like no access
    case noAccess
    /// Location services are restricted on the device, e.g. by parental controls
    case restricted
    /// No (precise enough) position could be determined
    case unavailable

    var title: String {
        switch self {
        case .noAccess: String(localized: "No access to your location")
        case .restricted: String(localized: "Location unavailable")
        case .unavailable: String(localized: "Location unavailable")
        }
    }

    var message: String {
        switch self {
        case .noAccess: String(localized: "Gym 2.0 needs access to your precise location to send it. You can allow it in the Settings app.")
        case .restricted: String(localized: "Access to the location is restricted on this device.")
        case .unavailable: String(localized: "Your position could not be determined. Try again in a moment.")
        }
    }
}

protocol CurrentLocationProviding {
    /// The current position of the device. Asks for access the first time, throws a `LocationProblem`.
    @MainActor func currentLocation() async throws -> ChatLocation
}

/// The current position of the device for a location message (web/src/lib/current-position.ts)
@MainActor
final class CurrentLocationProvider: NSObject, CurrentLocationProviding, CLLocationManagerDelegate {

    /// A position at least this precise is taken right away, otherwise the best one after `wait`
    static let goodAccuracy: CLLocationAccuracy = 50
    /// A less precise position isn't sent, like on the web
    static let maxAccuracy: CLLocationAccuracy = 1000
    /// How long to wait for a precise position: the first ones often come from Wi-Fi or cell towers
    static let wait: Duration = .seconds(10)
    /// Older positions are cached ones, the user is sending where they are now
    static let maxAge: TimeInterval = 15

    /// Created on the first request: ChatView creates a view model (and a provider) for every update of its parent
    private lazy var manager: CLLocationManager = {
        let manager = CLLocationManager()
        manager.delegate = self
        manager.desiredAccuracy = kCLLocationAccuracyBest
        return manager
    }()
    private var authorizationContinuation: CheckedContinuation<Void, Never>?
    private var locationContinuation: CheckedContinuation<ChatLocation, Error>?
    private var best: CLLocation?
    private var timeout: Task<Void, Never>?

    func currentLocation() async throws -> ChatLocation {
        if manager.authorizationStatus == .notDetermined {
            await withCheckedContinuation { continuation in
                authorizationContinuation = continuation
                manager.requestWhenInUseAuthorization()
            }
        }
        switch manager.authorizationStatus {
        case .authorizedWhenInUse, .authorizedAlways:
            break
        case .restricted:
            throw LocationProblem.restricted
        default:
            throw LocationProblem.noAccess
        }
        guard manager.accuracyAuthorization == .fullAccuracy else { throw LocationProblem.noAccess }

        // One request at a time, the + menu is disabled while locating
        finish(with: .failure(LocationProblem.unavailable))
        return try await withCheckedThrowingContinuation { continuation in
            locationContinuation = continuation
            best = nil
            manager.startUpdatingLocation()
            timeout = Task { [weak self] in
                try? await Task.sleep(for: Self.wait)
                guard !Task.isCancelled else { return }
                self?.finishWithBest()
            }
        }
    }

    private func finishWithBest() {
        guard let best, best.horizontalAccuracy <= Self.maxAccuracy else {
            finish(with: .failure(LocationProblem.unavailable))
            return
        }
        finish(with: .success(ChatLocation(latitude: best.coordinate.latitude, longitude: best.coordinate.longitude)))
    }

    private func finish(with result: Result<ChatLocation, Error>) {
        guard let continuation = locationContinuation else { return }
        locationContinuation = nil
        timeout?.cancel()
        timeout = nil
        manager.stopUpdatingLocation()
        continuation.resume(with: result)
    }

    // MARK: - CLLocationManagerDelegate (called on the main thread, where the manager was created)

    nonisolated func locationManagerDidChangeAuthorization(_ manager: CLLocationManager) {
        MainActor.assumeIsolated {
            // Also called right after the manager was created, before the user answered
            guard manager.authorizationStatus != .notDetermined else { return }
            authorizationContinuation?.resume()
            authorizationContinuation = nil
        }
    }

    nonisolated func locationManager(_ manager: CLLocationManager, didUpdateLocations locations: [CLLocation]) {
        MainActor.assumeIsolated {
            for location in locations where location.horizontalAccuracy >= 0 && -location.timestamp.timeIntervalSinceNow < Self.maxAge {
                if best.map({ location.horizontalAccuracy < $0.horizontalAccuracy }) ?? true {
                    best = location
                }
            }
            if let best, best.horizontalAccuracy <= Self.goodAccuracy {
                finishWithBest()
            }
        }
    }

    nonisolated func locationManager(_ manager: CLLocationManager, didFailWithError error: Error) {
        MainActor.assumeIsolated {
            // Denied in the meantime. Other errors (e.g. no position yet) wait for the next update until the timeout.
            if (error as? CLError)?.code == .denied {
                finish(with: .failure(LocationProblem.noAccess))
            }
        }
    }
}

// MARK: - Views

/// The current position before it's sent: a map with a pin, "Send Position" and "Cancel"
struct LocationComposeView: View {

    let location: ChatLocation
    let onSend: () -> Void

    @Environment(\.dismiss) private var dismiss

    var body: some View {
        NavigationStack {
            VStack(spacing: 16) {
                Map(initialPosition: .region(MKCoordinateRegion(center: location.coordinate, latitudinalMeters: 500, longitudinalMeters: 500))) {
                    Marker("Location", coordinate: location.coordinate)
                }
                .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))

                Text(location.formatted)
                    .font(.subheadline)
                    .monospacedDigit()
                    .foregroundStyle(.secondary)

                Button("Send Position", action: onSend)
                    .buttonStyle(PrimaryButtonStyle())
            }
            .padding()
            .background(Color(.systemGroupedBackground))
            .navigationTitle("Current Position")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Cancel") { dismiss() }
                }
            }
        }
    }
}

/// The map of a location message, which opens the position in the Maps app. A snapshot instead of a live map, so that
/// a chat with many locations scrolls smoothly and the long press still opens the menu of the message.
struct LocationMessageView: View {

    static let size = CGSize(width: 240, height: 160)

    let location: ChatLocation

    @Environment(\.colorScheme) private var colorScheme
    @Environment(\.displayScale) private var displayScale
    @Environment(\.openURL) private var openURL
    @State private var snapshot: UIImage?

    var body: some View {
        Button {
            openURL(location.mapsURL)
        } label: {
            ZStack {
                if let snapshot {
                    Image(uiImage: snapshot)
                        .resizable()
                } else {
                    Rectangle()
                        .fill(.gray.opacity(0.3))
                        .overlay { ProgressView() }
                }
                // The pin in the middle, drawn over the snapshot (the snapshotter draws none)
                Image(systemName: "mappin.circle.fill")
                    .font(.title)
                    .symbolRenderingMode(.palette)
                    .foregroundStyle(.white, .red)
                    .shadow(radius: 2)
            }
            .frame(width: Self.size.width, height: Self.size.height)
            .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
        }
        .buttonStyle(.plain)
        .accessibilityLabel("Location")
        .accessibilityHint("Opens the position in Maps")
        .task(id: "\(location.formatted) \(colorScheme)") {
            snapshot = await MapSnapshotCache.shared.snapshot(of: location, size: Self.size, scale: displayScale, colorScheme: colorScheme)
        }
    }
}

/// The snapshots of the location messages, so that scrolling doesn't render them again
@MainActor
private final class MapSnapshotCache {

    static let shared = MapSnapshotCache()

    private let cache = NSCache<NSString, UIImage>()

    func snapshot(of location: ChatLocation, size: CGSize, scale: CGFloat, colorScheme: ColorScheme) async -> UIImage? {
        let key = "\(location.formatted) \(size.width)x\(size.height)@\(scale) \(colorScheme)" as NSString
        if let cached = cache.object(forKey: key) { return cached }

        let options = MKMapSnapshotter.Options()
        options.region = MKCoordinateRegion(center: location.coordinate, latitudinalMeters: 600, longitudinalMeters: 600)
        options.size = size
        options.scale = scale
        options.traitCollection = UITraitCollection(userInterfaceStyle: colorScheme == .dark ? .dark : .light)
        guard let image = try? await MKMapSnapshotter(options: options).start().image else { return nil }
        cache.setObject(image, forKey: key)
        return image
    }
}

extension ChatLocation {
    var coordinate: CLLocationCoordinate2D {
        CLLocationCoordinate2D(latitude: latitude, longitude: longitude)
    }
}
