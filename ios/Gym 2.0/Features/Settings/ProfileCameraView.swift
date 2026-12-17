//
//  ProfileCameraView.swift
//  Gym 2.0
//
//  Created by Colin Rüegg on 05.12.2026.
//

@preconcurrency import AVFoundation
import SwiftUI
import UIKit

/// Takes a profile photo with the camera. The viewfinder already shows the circle of the profile image and grays out
/// the rest, the taken photo then opens in the crop view framed the same way.
struct ProfileCameraView: View {

    let onCancel: () -> Void
    let onChoose: (UIImage) -> Void

    @State private var camera = CameraModel(position: .front)
    @State private var taken: TakenPhoto?
    @State private var previewSize: CGSize = .zero

    var body: some View {
        if let taken {
            ProfileImageCropView(image: taken.image, initialZoom: taken.zoom, cancelTitle: "Retake") {
                self.taken = nil
            } onChoose: { cropped in
                onChoose(cropped)
            }
        } else {
            viewfinder
        }
    }

    // MARK: - Viewfinder

    private var viewfinder: some View {
        VStack(spacing: 0) {
            HStack {
                Button("Cancel", action: onCancel)
                Spacer()
            }
            .padding(.horizontal)
            .frame(height: 44)

            GeometryReader { geometry in
                let diameter = min(geometry.size.width, geometry.size.height) - 32
                ZStack {
                    switch camera.status {
                    case .starting, .running:
                        CameraPreview(camera: camera)
                    case .denied:
                        message("Gym 2.0 has no access to the camera. You can allow it in the Settings app.", showsSettings: true)
                    case .unavailable:
                        message("The camera is not available.", showsSettings: false)
                    }

                    if camera.status == .running {
                        CircleCutout(diameter: diameter)
                            .fill(Color.black.opacity(0.6), style: FillStyle(eoFill: true))
                            .allowsHitTesting(false)
                        Circle()
                            .stroke(Color.white.opacity(0.8), lineWidth: 1)
                            .frame(width: diameter, height: diameter)
                            .allowsHitTesting(false)
                    }
                }
                .frame(width: geometry.size.width, height: geometry.size.height)
                .clipped()
                .onAppear { previewSize = geometry.size }
                .onChange(of: geometry.size) { previewSize = geometry.size }
            }

            controls
        }
        .foregroundStyle(.white)
        .background(Color.black)
        .statusBarHidden()
        .task {
            await camera.start()
        }
        .onDisappear {
            camera.stop()
        }
    }

    private var controls: some View {
        HStack {
            Color.clear
                .frame(width: 44, height: 44)
            Spacer()
            Button {
                Task {
                    guard let image = await camera.capture() else { return }
                    let diameter = min(previewSize.width, previewSize.height) - 32
                    taken = TakenPhoto(image: image, zoom: Self.zoom(of: image.size, previewSize: previewSize, diameter: diameter))
                }
            } label: {
                ZStack {
                    Circle()
                        .fill(.white)
                        .frame(width: 62, height: 62)
                    Circle()
                        .stroke(.white, lineWidth: 4)
                        .frame(width: 74, height: 74)
                }
            }
            .buttonStyle(.plain)
            .disabled(camera.status != .running || camera.isCapturing)
            .accessibilityLabel("Take photo")
            Spacer()
            Button {
                Task { await camera.switchCamera() }
            } label: {
                Image(systemName: "arrow.triangle.2.circlepath.camera")
                    .font(.title2)
                    .frame(width: 44, height: 44)
                    .background(.black.opacity(0.35), in: Circle())
            }
            .buttonStyle(.plain)
            .disabled(camera.status != .running || camera.isCapturing || !camera.canSwitchCamera)
            .opacity(camera.canSwitchCamera ? 1 : 0)
            .accessibilityLabel("Switch camera")
        }
        .padding(.horizontal, 32)
        .padding(.vertical, 20)
    }

    private func message(_ text: LocalizedStringKey, showsSettings: Bool) -> some View {
        VStack(spacing: 16) {
            Text(text)
                .multilineTextAlignment(.center)
            if showsSettings, let url = URL(string: UIApplication.openSettingsURLString) {
                Button("Open Settings") {
                    UIApplication.shared.open(url)
                }
                .fontWeight(.semibold)
            }
        }
        .padding(32)
    }

    /// The zoom of the crop view that frames the photo as the viewfinder did: the preview fills its area (aspect fill)
    /// with the circle in the middle, the crop view's zoom 1 fits the shorter side of the photo into the circle.
    static func zoom(of imageSize: CGSize, previewSize: CGSize, diameter: CGFloat) -> CGFloat {
        guard imageSize.width > 0, imageSize.height > 0, diameter > 0 else { return 1 }
        let scale = max(previewSize.width / imageSize.width, previewSize.height / imageSize.height)
        return min(imageSize.width, imageSize.height) * scale / diameter
    }
}

private struct TakenPhoto {
    let image: UIImage
    let zoom: CGFloat
}

// MARK: - Preview

private struct CameraPreview: UIViewRepresentable {

    let camera: CameraModel

    func makeUIView(context: Context) -> PreviewView {
        let view = PreviewView()
        view.previewLayer.session = camera.session
        view.previewLayer.videoGravity = .resizeAspectFill
        camera.previewLayer = view.previewLayer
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

// MARK: - Camera

/// The capture session of the camera. The session is configured and started on its own queue, as AVFoundation
/// recommends, since starting it blocks for a moment.
@MainActor
@Observable
final class CameraModel: NSObject {

    enum Status {
        case starting, running, denied, unavailable
    }

    private(set) var status: Status = .starting
    private(set) var isCapturing = false
    private(set) var position: AVCaptureDevice.Position

    @ObservationIgnored nonisolated let session = AVCaptureSession()
    @ObservationIgnored nonisolated private let output = AVCapturePhotoOutput()
    @ObservationIgnored nonisolated private let queue = DispatchQueue(label: "app.gym2.camera")

    @ObservationIgnored private var device: AVCaptureDevice?
    @ObservationIgnored private var rotationCoordinator: AVCaptureDevice.RotationCoordinator?
    @ObservationIgnored private var rotationObservation: NSKeyValueObservation?
    @ObservationIgnored private var photoContinuation: CheckedContinuation<UIImage?, Never>?

    /// Set by the preview, it turns the preview upright
    @ObservationIgnored weak var previewLayer: AVCaptureVideoPreviewLayer? {
        didSet { updateRotationCoordinator() }
    }

    init(position: AVCaptureDevice.Position) {
        self.position = position
    }

    var canSwitchCamera: Bool {
        Self.device(at: .front) != nil && Self.device(at: .back) != nil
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

        if device != nil {
            // Configured before, e.g. back from the crop view to take another photo
            await onQueue { [session] in
                if !session.isRunning { session.startRunning() }
            }
            status = .running
            return
        }
        await use(position)
    }

    func stop() {
        queue.async { [session] in
            if session.isRunning { session.stopRunning() }
        }
    }

    func switchCamera() async {
        await use(position == .front ? .back : .front)
    }

    private func use(_ position: AVCaptureDevice.Position) async {
        guard let device = Self.device(at: position) ?? Self.device(at: position == .front ? .back : .front) else {
            status = .unavailable
            return
        }
        let configured = await onQueue { [session, output] in
            session.beginConfiguration()
            defer { session.commitConfiguration() }
            session.sessionPreset = .photo
            for input in session.inputs {
                session.removeInput(input)
            }
            guard let input = try? AVCaptureDeviceInput(device: device), session.canAddInput(input) else { return false }
            session.addInput(input)
            if !session.outputs.contains(output) {
                guard session.canAddOutput(output) else { return false }
                session.addOutput(output)
            }
            return true
        }
        guard configured else {
            status = .unavailable
            return
        }
        await onQueue { [session] in
            if !session.isRunning { session.startRunning() }
        }
        self.device = device
        self.position = device.position
        updateRotationCoordinator()
        status = .running
    }

    /// The photo as shown in the preview: upright and, of the front camera, mirrored
    func capture() async -> UIImage? {
        guard status == .running, !isCapturing else { return nil }
        isCapturing = true
        defer { isCapturing = false }
        let angle = rotationCoordinator?.videoRotationAngleForHorizonLevelCapture ?? 90
        let mirrored = position == .front
        return await withCheckedContinuation { continuation in
            photoContinuation = continuation
            queue.async { [output] in
                if let connection = output.connection(with: .video) {
                    if connection.isVideoRotationAngleSupported(angle) {
                        connection.videoRotationAngle = angle
                    }
                    if connection.isVideoMirroringSupported {
                        connection.automaticallyAdjustsVideoMirroring = false
                        connection.isVideoMirrored = mirrored
                    }
                }
                output.capturePhoto(with: AVCapturePhotoSettings(), delegate: self)
            }
        }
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

    private static func device(at position: AVCaptureDevice.Position) -> AVCaptureDevice? {
        AVCaptureDevice.default(.builtInWideAngleCamera, for: .video, position: position)
    }

    private nonisolated func onQueue<T>(_ work: @escaping () -> T) async -> T {
        await withCheckedContinuation { continuation in
            queue.async {
                continuation.resume(returning: work())
            }
        }
    }
}

extension CameraModel: AVCapturePhotoCaptureDelegate {

    nonisolated func photoOutput(_ output: AVCapturePhotoOutput, didFinishProcessingPhoto photo: AVCapturePhoto, error: Error?) {
        let image = photo.fileDataRepresentation().flatMap { UIImage(data: $0) }
        Task { @MainActor in
            photoContinuation?.resume(returning: image)
            photoContinuation = nil
        }
    }
}
