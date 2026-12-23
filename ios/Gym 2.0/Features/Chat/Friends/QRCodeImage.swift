//
//  QRCodeImage.swift
//  Gym 2.0
//
//  Created by Colin Rüegg on 06.12.2026.
//

import CoreImage
import CoreImage.CIFilterBuiltins
import SwiftUI

/// The QR code of a text with round dots, rounded finder patterns in the app color and the app icon in a circle in
/// the middle. The highest error correction (H, 30 %) makes up for the covered modules. Always dark on white, also in
/// dark mode, since not every scanner reads inverted codes.
struct QRCodeImage: View {

    let text: String
    /// The app color of the user, drawn black if it is too light for scanners
    let color: Color

    /// The modules of light around the code, so that scanners find its edge
    private static let quietZone = 3
    /// The diameter of the logo in the middle, relative to the side of the code
    private static let logoDiameter = 0.24
    private static let dark = Color(white: 0.067)

    var body: some View {
        if let modules = QRCodeModules(text: text) {
            let side = CGFloat(modules.size + Self.quietZone * 2)
            Canvas { context, canvasSize in
                let unit = canvasSize.width / side
                draw(modules, in: &context, unit: unit, side: side)
            }
            .aspectRatio(1, contentMode: .fit)
            .overlay {
                GeometryReader { geometry in
                    let unit = geometry.size.width / side
                    let diameter = CGFloat(modules.size) * Self.logoDiameter * unit
                    logo(diameter: diameter, ring: 0.6 * unit)
                        .position(x: geometry.size.width / 2, y: geometry.size.height / 2)
                }
            }
            // a mirrored code can't be scanned
            .environment(\.layoutDirection, .leftToRight)
            .accessibilityElement()
            .accessibilityAddTraits(.isImage)
        }
    }

    private var eyeColor: Color {
        var red: CGFloat = 0, green: CGFloat = 0, blue: CGFloat = 0, alpha: CGFloat = 0
        UIColor(color).getRed(&red, green: &green, blue: &blue, alpha: &alpha)
        // Scanners tell the modules apart by their brightness
        return 0.299 * red + 0.587 * green + 0.114 * blue <= 0.45 ? color : Self.dark
    }

    private func draw(_ modules: QRCodeModules, in context: inout GraphicsContext, unit: CGFloat, side: CGFloat) {
        let quiet = CGFloat(Self.quietZone)
        context.fill(Path(roundedRect: CGRect(x: 0, y: 0, width: side * unit, height: side * unit), cornerRadius: side * 0.06 * unit), with: .color(.white))

        let center = side / 2
        let logoRadius = CGFloat(modules.size) * Self.logoDiameter / 2
        var dots = Path()
        for y in 0..<modules.size {
            for x in 0..<modules.size where modules[x, y] && !modules.isFinder(x: x, y: y) {
                let cx = CGFloat(x) + quiet + 0.5
                let cy = CGFloat(y) + quiet + 0.5
                // The modules below the logo are left out, so it doesn't sit on cut dots
                guard hypot(cx - center, cy - center) >= logoRadius + 0.7 else { continue }
                dots.addEllipse(in: CGRect(x: (cx - 0.45) * unit, y: (cy - 0.45) * unit, width: 0.9 * unit, height: 0.9 * unit))
            }
        }
        context.fill(dots, with: .color(Self.dark))

        for (x, y) in [(0, 0), (modules.size - 7, 0), (0, modules.size - 7)] {
            let left = CGFloat(x) + quiet
            let top = CGFloat(y) + quiet
            let outer = Path(roundedRect: CGRect(x: (left + 0.5) * unit, y: (top + 0.5) * unit, width: 6 * unit, height: 6 * unit), cornerRadius: 2 * unit)
            context.stroke(outer, with: .color(eyeColor), lineWidth: unit)
            let inner = Path(roundedRect: CGRect(x: (left + 2) * unit, y: (top + 2) * unit, width: 3 * unit, height: 3 * unit), cornerRadius: unit)
            context.fill(inner, with: .color(eyeColor))
        }
    }

    /// The round app icon with a white ring and a thin ring in the app color around it
    private func logo(diameter: CGFloat, ring: CGFloat) -> some View {
        Circle()
            .fill(.black)
            .overlay {
                Image("Icon_image")
                    .resizable()
                    .scaledToFit()
                    .scaleEffect(0.92)
            }
            .clipShape(Circle())
            .overlay {
                Circle().stroke(eyeColor, lineWidth: ring * 0.42)
            }
            .padding(ring)
            .background(.white, in: Circle())
            .frame(width: diameter, height: diameter)
            .accessibilityHidden(true)
    }
}

/// The modules of a QR code from CoreImage, without its quiet zone
struct QRCodeModules {

    let size: Int
    private let modules: [Bool]

    init?(text: String, correctionLevel: String = "H") {
        let filter = CIFilter.qrCodeGenerator()
        filter.message = Data(text.utf8)
        filter.correctionLevel = correctionLevel
        guard let output = filter.outputImage,
              let image = CIContext().createCGImage(output, from: output.extent)
        else { return nil }

        // One pixel per module, gray
        let width = image.width
        let height = image.height
        var pixels = [UInt8](repeating: 255, count: width * height)
        guard let context = CGContext(data: &pixels, width: width, height: height, bitsPerComponent: 8, bytesPerRow: width, space: CGColorSpaceCreateDeviceGray(), bitmapInfo: CGImageAlphaInfo.none.rawValue) else { return nil }
        context.interpolationQuality = .none
        context.draw(image, in: CGRect(x: 0, y: 0, width: width, height: height))

        // CoreImage adds a quiet zone: the code starts at the first row and column with a dark pixel
        let dark = pixels.map { $0 < 128 }
        guard let first = (0..<width).first(where: { x in (0..<height).contains { dark[$0 * width + x] } }),
              let last = (0..<width).last(where: { x in (0..<height).contains { dark[$0 * width + x] } })
        else { return nil }
        let size = last - first + 1
        // The quiet zone is the same on every side, the first row of the buffer is the top of the image
        self.size = size
        self.modules = (0..<size).flatMap { y in (0..<size).map { x in dark[(y + first) * width + x + first] } }
    }

    subscript(x: Int, y: Int) -> Bool {
        modules[y * size + x]
    }

    /// Whether the module belongs to one of the three finder patterns (the big squares in the corners)
    func isFinder(x: Int, y: Int) -> Bool {
        (x < 7 && y < 7) || (x >= size - 7 && y < 7) || (x < 7 && y >= size - 7)
    }
}
