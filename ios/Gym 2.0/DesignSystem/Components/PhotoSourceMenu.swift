//
//  PhotoSourceMenu.swift
//  Gym 2.0
//
//  Created by Colin Rüegg on 05.12.2026.
//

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

    /// Handed over once the camera is closed, so that e.g. a sheet opened by onCapture isn't refused while the
    /// camera is still being dismissed
    @State private var captured: UIImage?

    func body(content: Content) -> some View {
        content.fullScreenCover(isPresented: $isPresented, onDismiss: {
            guard let captured else { return }
            self.captured = nil
            onCapture(captured)
        }) {
            CameraPicker { image in
                captured = image
                isPresented = false
            }
            .ignoresSafeArea()
        }
    }
}

extension View {

    /// Opens the system camera and passes the taken photo once the camera is closed
    func cameraPicker(isPresented: Binding<Bool>, onCapture: @escaping (UIImage) -> Void) -> some View {
        modifier(CameraPickerModifier(isPresented: isPresented, onCapture: onCapture))
    }
}
