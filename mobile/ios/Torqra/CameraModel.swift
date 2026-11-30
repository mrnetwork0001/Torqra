import AVFoundation
import CoreImage
import SwiftUI
import UIKit

/// Back camera, landscape. Keeps the latest frame so a scan can grab exactly what is on screen.
final class CameraModel: NSObject, ObservableObject, AVCaptureVideoDataOutputSampleBufferDelegate {
    let session = AVCaptureSession()
    @Published var authorized = false
    private let queue = DispatchQueue(label: "torqra.camera")
    private let ciContext = CIContext()
    private var latest: CIImage?
    private let lock = NSLock()

    func start() {
        AVCaptureDevice.requestAccess(for: .video) { granted in
            DispatchQueue.main.async { self.authorized = granted }
            guard granted else { return }
            self.queue.async { self.configure() }
        }
    }

    private func configure() {
        guard session.inputs.isEmpty,
              let device = AVCaptureDevice.default(.builtInWideAngleCamera, for: .video, position: .back),
              let input = try? AVCaptureDeviceInput(device: device) else { return }
        session.beginConfiguration()
        session.sessionPreset = .hd1280x720
        if session.canAddInput(input) { session.addInput(input) }
        let output = AVCaptureVideoDataOutput()
        output.setSampleBufferDelegate(self, queue: queue)
        output.alwaysDiscardsLateVideoFrames = true
        if session.canAddOutput(output) { session.addOutput(output) }
        // Sensor-native orientation is landscape, matching the landscape-right UI.
        if let c = output.connection(with: .video), c.isVideoRotationAngleSupported(0) { c.videoRotationAngle = 0 }
        session.commitConfiguration()
        session.startRunning()
    }

    func captureOutput(_ output: AVCaptureOutput, didOutput sampleBuffer: CMSampleBuffer, from connection: AVCaptureConnection) {
        guard let px = CMSampleBufferGetImageBuffer(sampleBuffer) else { return }
        lock.lock(); latest = CIImage(cvPixelBuffer: px); lock.unlock()
    }

    /// Latest frame, centre-cropped to 2:1 (the on-screen guide area), with guides and codes
    /// drawn in so the model can name each position.
    func snapshot(nodes: [FastenerNode]) -> UIImage? {
        lock.lock(); let frame = latest; lock.unlock()
        guard let frame else { return nil }
        let e = frame.extent
        let h = min(e.height, e.width / 2)
        let crop = CGRect(x: e.midX - h, y: e.midY - h / 2, width: h * 2, height: h)
        guard let cg = ciContext.createCGImage(frame, from: crop) else { return nil }
        return Self.labelled(UIImage(cgImage: cg), nodes: nodes)
    }

    /// Draws the guide circles and fastener codes onto a 2:1 frame (live camera crop or the
    /// bundled sample frame) so the model can name each position.
    static func labelled(_ image: UIImage, nodes: [FastenerNode]) -> UIImage {
        let size = image.size
        let format = UIGraphicsImageRendererFormat()
        format.scale = 1
        return UIGraphicsImageRenderer(size: size, format: format).image { ctx in
            image.draw(in: CGRect(origin: .zero, size: size))
            let r = size.height * 0.18
            for n in nodes {
                let c = CGPoint(x: n.xPct / 100 * size.width, y: n.yPct / 100 * size.height)
                let path = UIBezierPath(ovalIn: CGRect(x: c.x - r, y: c.y - r, width: r * 2, height: r * 2))
                path.lineWidth = 2
                path.setLineDash([8, 6], count: 2, phase: 0)
                UIColor.white.setStroke()
                path.stroke()
                let attrs: [NSAttributedString.Key: Any] = [
                    .font: UIFont.monospacedSystemFont(ofSize: size.height * 0.045, weight: .bold),
                    .foregroundColor: UIColor.white,
                    .backgroundColor: UIColor(white: 0.05, alpha: 0.85),
                ]
                let label = NSAttributedString(string: " \(n.code) ", attributes: attrs)
                label.draw(at: CGPoint(x: c.x - label.size().width / 2, y: c.y + r + 4))
            }
            _ = ctx
        }
    }
}

struct CameraPreview: UIViewRepresentable {
    let session: AVCaptureSession

    final class PreviewView: UIView {
        override class var layerClass: AnyClass { AVCaptureVideoPreviewLayer.self }
        var previewLayer: AVCaptureVideoPreviewLayer { layer as! AVCaptureVideoPreviewLayer }
    }

    func makeUIView(context: Context) -> PreviewView {
        let v = PreviewView()
        v.previewLayer.session = session
        v.previewLayer.videoGravity = .resizeAspectFill
        if let c = v.previewLayer.connection, c.isVideoRotationAngleSupported(0) { c.videoRotationAngle = 0 }
        return v
    }

    func updateUIView(_ uiView: PreviewView, context: Context) {}
}
