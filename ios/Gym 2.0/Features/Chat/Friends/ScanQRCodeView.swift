//
//  ScanQRCodeView.swift
//  Gym 2.0
//
//  Created by Colin Rüegg on 06.12.2026.
//

@preconcurrency import AVFoundation
import SwiftUI
import UIKit

/// The camera, which looks for the QR code of a friend link (MyQRCodeView) and passes its username on. Other codes
/// show a hint.
struct ScanQRCodeView: View {

    let onScan: (String) -> Void

    @Environment(\.dismiss) private var dismiss
    @State private var scanner = QRCodeScanner()
    @State private var showsWrongCode = false

    var body: some View {
        NavigationStack {
            VStack(spacing: 20) {
                ZStack {
                    switch scanner.status {
                    case .starting, .running:
                        ScannerPreview(scanner: scanner)
                        Viewfinder()
                            .padding(64)
                            .allowsHitTesting(false)
                    case .denied:
                        unavailable("No access to the camera", systemImage: "camera", message: "Gym 2.0 has no access to the camera. You can allow it in the Settings app.", showsSettings: true)
                    case .unavailable:
                        unavailable("Camera unavailable", systemImage: "camera", message: "The camera is not available.", showsSettings: false)
                    }

                    if showsWrongCode {
                        VStack {
                            Spacer()
                            Text("Not a Gym 2.0 friend code")
                                .font(.subheadline.weight(.medium))
                                .foregroundStyle(.white)
                                .padding(.horizontal, 14)
                                .padding(.vertical, 6)
                                .background(.black.opacity(0.7), in: Capsule())
                                .padding(.bottom, 16)
                        }
                        .transition(.opacity)
                    }
                }
                .aspectRatio(1, contentMode: .fit)
                .frame(maxWidth: 420)
                .background(Color.black)
                .clipShape(RoundedRectangle(cornerRadius: 24, style: .continuous))

                Text("Point the camera at the QR code of another user to find them and send a friend request. Everyone finds their own code with the QR code button in the friends.")
                    .font(.subheadline)
                    .foregroundStyle(.secondary)
                    .multilineTextAlignment(.center)
                    .frame(maxWidth: 380)

                Spacer(minLength: 0)
            }
            .padding()
            .navigationTitle("Scan QR code")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Cancel") { dismiss() }
                }
            }
        }
        .task {
            scanner.onCode = { code in
                if let username = FriendLink.username(ofScanned: code) {
                    scanner.stop()
                    onScan(username)
                } else {
                    withAnimation { showsWrongCode = true }
                }
            }
            await scanner.start()
        }
        .task(id: showsWrongCode) {
            guard showsWrongCode else { return }
            try? await Task.sleep(for: .seconds(2))
            withAnimation { showsWrongCode = false }
        }
        .onDisappear {
            scanner.stop()
        }
    }

    private func unavailable(_ title: LocalizedStringKey, systemImage: String, message: LocalizedStringKey, showsSettings: Bool) -> some View {
        ContentUnavailableView {
            Label(title, systemImage: systemImage)
        } description: {
            Text(message)
        } actions: {
            if showsSettings, let url = URL(string: UIApplication.openSettingsURLString) {
                Button("Open Settings") {
                    UIApplication.shared.open(url)
                }
                .fontWeight(.semibold)
            }
        }
        .foregroundStyle(.white)
    }
}

/// Four rounded corners in the middle of the camera
private struct Viewfinder: View {

    var body: some View {
        GeometryReader { geometry in
            let side = min(geometry.size.width, geometry.size.height)
            let length = side * 0.22
            let radius: CGFloat = 22
            Path { path in
                // top left, top right, bottom right, bottom left
                path.move(to: CGPoint(x: 0, y: length))
                path.addLine(to: CGPoint(x: 0, y: radius))
                path.addQuadCurve(to: CGPoint(x: radius, y: 0), control: .zero)
                path.addLine(to: CGPoint(x: length, y: 0))

                path.move(to: CGPoint(x: side - length, y: 0))
                path.addLine(to: CGPoint(x: side - radius, y: 0))
                path.addQuadCurve(to: CGPoint(x: side, y: radius), control: CGPoint(x: side, y: 0))
                path.addLine(to: CGPoint(x: side, y: length))

                path.move(to: CGPoint(x: side, y: side - length))
                path.addLine(to: CGPoint(x: side, y: side - radius))
                path.addQuadCurve(to: CGPoint(x: side - radius, y: side), control: CGPoint(x: side, y: side))
                path.addLine(to: CGPoint(x: side - length, y: side))

                path.move(to: CGPoint(x: length, y: side))
                path.addLine(to: CGPoint(x: radius, y: side))
                path.addQuadCurve(to: CGPoint(x: 0, y: side - radius), control: CGPoint(x: 0, y: side))
                path.addLine(to: CGPoint(x: 0, y: side - length))
            }
            .stroke(.white, style: StrokeStyle(lineWidth: 4, lineCap: .round))
            .frame(width: side, height: side)
            .position(x: geometry.size.width / 2, y: geometry.size.height / 2)
        }
    }
}

// MARK: - Preview

private struct ScannerPreview: UIViewRepresentable {

    let scanner: QRCodeScanner

    func makeUIView(context: Context) -> PreviewView {
        let view = PreviewView()
        view.previewLayer.session = scanner.session
        view.previewLayer.videoGravity = .resizeAspectFill
        scanner.previewLayer = view.previewLayer
        return view
    }

    func updateUIView(_ view: PreviewView, context: Context) {}

    final class PreviewView: UIView {
        override class var layerClass: AnyClass {
            AVCaptureVideoPreviewLayer.self
        }

        var previewLayer: AVCaptureVideoPreviewLayer {
            layer as! AVCaptureVideoPreviewLayer
        }
    }
}

// MARK: - Scanner

/// The capture session of the back camera with a QR code detector. Like CameraModel of ProfileCameraView, the session
/// is configured and started on its own queue, since starting it blocks for a moment.
@MainActor
@Observable
final class QRCodeScanner: NSObject {

    enum Status {
        case starting, running, denied, unavailable
    }

    private(set) var status: Status = .starting

    /// Called with the text of every QR code found, at most once a second for the same text
    @ObservationIgnored var onCode: ((String) -> Void)?

    @ObservationIgnored nonisolated let session = AVCaptureSession()
    @ObservationIgnored nonisolated private let output = AVCaptureMetadataOutput()
    @ObservationIgnored nonisolated private let queue = DispatchQueue(label: "app.gym2.qr-scanner")

    @ObservationIgnored private var device: AVCaptureDevice?
    @ObservationIgnored private var rotationCoordinator: AVCaptureDevice.RotationCoordinator?
    @ObservationIgnored private var rotationObservation: NSKeyValueObservation?
    @ObservationIgnored private var lastCode: (text: String, date: Date)?

    /// Set by the preview, it turns the preview upright
    @ObservationIgnored weak var previewLayer: AVCaptureVideoPreviewLayer? {
        didSet { updateRotationCoordinator() }
    }

    func start() async {
        switch AVCaptureDevice.authorizationStatus(for: .video) {
        case .authorized:
            break
        case .notDetermined:
            guard await AVCaptureDevice.requestAccess(for: .video) else {
                status = .denied
                return
            }
        default:
            status = .denied
            return
        }

        guard let device = AVCaptureDevice.default(.builtInWideAngleCamera, for: .video, position: .back)
            ?? AVCaptureDevice.default(for: .video)
        else {
            status = .unavailable
            return
        }
        let configured = await onQueue { [session, output] in
            session.beginConfiguration()
            defer { session.commitConfiguration() }
            guard let input = try? AVCaptureDeviceInput(device: device), session.canAddInput(input),
                  session.canAddOutput(output)
            else { return false }
            session.addInput(input)
            session.addOutput(output)
            // Only available once the output is in the session
            guard output.availableMetadataObjectTypes.contains(.qr) else { return false }
            output.metadataObjectTypes = [.qr]
            return true
        }
        guard configured else {
            status = .unavailable
            return
        }
        output.setMetadataObjectsDelegate(self, queue: .main)
        await onQueue { [session] in
            if !session.isRunning { session.startRunning() }
        }
        self.device = device
        updateRotationCoordinator()
        status = .running
    }

    func stop() {
        onCode = nil
        queue.async { [session] in
            if session.isRunning { session.stopRunning() }
        }
    }

    private func found(_ text: String) {
        if let lastCode, lastCode.text == text, Date.now.timeIntervalSince(lastCode.date) < 1 { return }
        lastCode = (text, .now)
        onCode?(text)
    }

    private func updateRotationCoordinator() {
        guard let device, let previewLayer else { return }
        let coordinator = AVCaptureDevice.RotationCoordinator(device: device, previewLayer: previewLayer)
        rotationCoordinator = coordinator
        Self.rotate(previewLayer, to: coordinator.videoRotationAngleForHorizonLevelPreview)
        rotationObservation = coordinator.observe(\.videoRotationAngleForHorizonLevelPreview, options: .new) { [weak self] _, change in
            guard let angle = change.newValue else { return }
            Task { @MainActor in
                guard let previewLayer = self?.previewLayer else { return }
                Self.rotate(previewLayer, to: angle)
            }
        }
    }

    private static func rotate(_ previewLayer: AVCaptureVideoPreviewLayer, to angle: CGFloat) {
        guard let connection = previewLayer.connection, connection.isVideoRotationAngleSupported(angle) else { return }
        connection.videoRotationAngle = angle
    }

    private nonisolated func onQueue<T>(_ work: @escaping () -> T) async -> T {
        await withCheckedContinuation { continuation in
            queue.async {
                continuation.resume(returning: work())
            }
        }
    }
}

extension QRCodeScanner: AVCaptureMetadataOutputObjectsDelegate {

    // Delivered on the main queue (setMetadataObjectsDelegate)
    nonisolated func metadataOutput(_ output: AVCaptureMetadataOutput, didOutput metadataObjects: [AVMetadataObject], from connection: AVCaptureConnection) {
        let texts = metadataObjects.compactMap { ($0 as? AVMetadataMachineReadableCodeObject)?.stringValue }
        MainActor.assumeIsolated {
            for text in texts {
                found(text)
            }
        }
    }
}
