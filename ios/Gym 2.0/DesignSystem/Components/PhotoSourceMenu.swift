//
//  PhotoSourceMenu.swift
//  Gym 2.0
//
//  Created by Colin Rüegg on 05.12.2026.
//

import AVFoundation
import SwiftUI
import UIKit

/// A menu that asks whether to take a new photo with the camera or to choose one from the photo library.
/// Without a camera (e.g. in the simulator) it only offers the library.
struct PhotoSourceMenu<Label: View>: View {

    let onTakePhoto: () -> Void
    let onChooseFromLibrary: () -> Void
    @ViewBuilder let label: () -> Label

    var body: some View {
        Menu {
            if CameraPicker.isAvailable {
                Button("Take Photo", systemImage: "camera", action: onTakePhoto)
            }
            Button("Choose from Library", systemImage: "photo.on.rectangle", action: onChooseFromLibrary)
        } label: {
            label()
        }
    }
}

// MARK: - Camera

/// The system camera, which returns the taken photo or nil when cancelled
struct CameraPicker: UIViewControllerRepresentable {

    static var isAvailable: Bool {
        UIImagePickerController.isSourceTypeAvailable(.camera)
    }

    let onFinish: (UIImage?) -> Void

    func makeCoordinator() -> Coordinator {
        Coordinator(onFinish: onFinish)
    }

    func makeUIViewController(context: Context) -> UIImagePickerController {
        let picker = UIImagePickerController()
        picker.sourceType = .camera
        picker.delegate = context.coordinator
        return picker
    }

    func updateUIViewController(_ picker: UIImagePickerController, context: Context) {
        context.coordinator.onFinish = onFinish
    }

    @MainActor
    final class Coordinator: NSObject, UIImagePickerControllerDelegate, UINavigationControllerDelegate {

        var onFinish: (UIImage?) -> Void

        init(onFinish: @escaping (UIImage?) -> Void) {
            self.onFinish = onFinish
        }

        func imagePickerController(_ picker: UIImagePickerController, didFinishPickingMediaWithInfo info: [UIImagePickerController.InfoKey: Any]) {
            onFinish(info[.originalImage] as? UIImage)
        }

        func imagePickerControllerDidCancel(_ picker: UIImagePickerController) {
            onFinish(nil)
        }
    }
}

private struct CameraPickerModifier: ViewModifier {

    @Binding var isPresented: Bool
    let onCapture: (UIImage) -> Void

    /// Only once access to the camera is granted. Without it the system camera would stay black.
    @State private var showsCamera = false
    /// Why the camera can't be opened, shown as an alert
    @State private var noAccess: AVAuthorizationStatus?
    /// Handed over once the camera is closed, so that e.g. a sheet opened by onCapture isn't refused while the
    /// camera is still being dismissed
    @State private var captured: UIImage?

    func body(content: Content) -> some View {
        content
            .onChange(of: isPresented, initial: true) { _, isPresented in
                if isPresented {
                    Task { await open() }
                } else {
                    showsCamera = false
                }
            }
            .fullScreenCover(isPresented: $showsCamera, onDismiss: {
                isPresented = false
                guard let captured else { return }
                self.captured = nil
                onCapture(captured)
            }) {
                CameraPicker { image in
                    captured = image
                    showsCamera = false
                }
                .ignoresSafeArea()
            }
            .alert(
                noAccess == .restricted ? "Camera unavailable" : "No access to the camera",
                isPresented: Binding(get: { noAccess != nil }, set: { if !$0 { noAccess = nil } })
            ) {
                if noAccess == .denied, let url = URL(string: UIApplication.openSettingsURLString) {
                    Button("Open Settings") {
                        UIApplication.shared.open(url)
                    }
                    Button("Cancel", role: .cancel) {}
                } else {
                    Button("OK", role: .cancel) {}
                }
            } message: {
                if noAccess == .restricted {
                    Text("Access to the camera is restricted on this device.")
                } else {
                    Text("Gym 2.0 has no access to the camera. You can allow it in the Settings app.")
                }
            }
    }

    /// Opens the camera once access is granted: asks for it the first time, otherwise explains why it stays closed
    private func open() async {
        let status = AVCaptureDevice.authorizationStatus(for: .video)
        switch status {
        case .authorized:
            showsCamera = true
        case .notDetermined:
            // Declined just now: no alert, the user knows
            if await AVCaptureDevice.requestAccess(for: .video), isPresented {
                showsCamera = true
            } else {
                isPresented = false
            }
        default:
            isPresented = false
            noAccess = status
        }
    }
}

extension View {

    /// Opens the system camera and passes the taken photo once the camera is closed. Without access to the camera it
    /// asks for it or, if it was denied, shows an alert that leads to the Settings app.
    func cameraPicker(isPresented: Binding<Bool>, onCapture: @escaping (UIImage) -> Void) -> some View {
        modifier(CameraPickerModifier(isPresented: isPresented, onCapture: onCapture))
    }
}
