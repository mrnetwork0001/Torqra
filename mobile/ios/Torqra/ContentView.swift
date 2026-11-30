import SwiftUI

// Torqra palette: graphite, card stock, one zinc-chromate accent; tag colours only for verdicts.
private let red = Color(red: 0.886, green: 0.333, blue: 0.294)
private let amber = Color(red: 0.878, green: 0.663, blue: 0.231)
private let green = Color(red: 0.435, green: 0.710, blue: 0.522)
private let slate = Color(red: 0.549, green: 0.584, blue: 0.616)
private let panel = Color(red: 0.075, green: 0.090, blue: 0.106)
private let chromate = Color(red: 0.784, green: 0.824, blue: 0.357)
private let onChromate = Color(red: 0.078, green: 0.090, blue: 0.039)

private func color(_ s: FastenerState) -> Color {
    switch s {
    case .verifiedNominal: return green
    case .unverified: return slate
    case .underTorqued, .missingCotterPin: return amber
    default: return red
    }
}

@MainActor
final class InspectionModel: ObservableObject {
    @Published var nodes = InspectionCore.doorPlug
    @Published var policy = Policy()
    @Published var findings: VisionFindings?
    @Published var attempts: [AIService.Attempt] = []
    @Published var explanation = ""
    @Published var ledgerStatus = "No records yet"
    @Published var scanning = false
    @Published var note = "Inspector A&P-449182 checking tail N7379A door plug before closing"

    private let ai = AIService()

    var fused: [FusedResult] {
        InspectionCore.fuse(nodes, vision: findings, torqueSpec: policy.torqueSpec, minConfidence: policy.minVisionConfidence)
    }
    var decision: InterlockDecision { InspectionCore.decide(fused) }
    var onDeviceAvailable: Bool { ai.onDeviceAvailable }

    func boot() async {
        policy = await RemotePolicy.load()
        _ = await AuditLedger.signIn()
    }

    /// `sample` is the bundled simulated door-plug frame (for simulators with no camera); it goes
    /// through the same real model call as a camera frame.
    func scan(camera: CameraModel, sample: UIImage? = nil) async {
        guard !scanning else { return }
        scanning = true
        defer { scanning = false }
        let scrubbed = InspectionCore.scrub(note)
        var log: [AIService.Attempt] = []
        if policy.itarLock {
            // Images cannot be processed on-device on iOS, and ITAR forbids the cloud: no vision.
            findings = nil
            log.append(.init(stage: "Vision", source: nil, latencyMs: 0,
                             error: "ITAR lock: frames may not leave the device, and iOS on-device models can't read images"))
        } else if let image = sample.map({ CameraModel.labelled($0, nodes: nodes) }) ?? camera.snapshot(nodes: nodes) {
            let (f, attempt) = await ai.look(image: image, nodes: nodes, scrubbedNote: scrubbed.text, cloudModel: policy.cloudModel)
            findings = f
            log.append(attempt)
        }
        let (text, explainAttempt) = await ai.explain(fused, cloudModel: policy.cloudModel)
        explanation = text
        log.append(explainAttempt)
        attempts = log
        let d = decision
        ledgerStatus = await AuditLedger.append([
            "blueprintId": "b737-med-door-plug",
            "source": sample == nil ? "camera" : "sample_frame",
            "status": d.status,
            "locked": d.locked,
            "mismatchCount": d.mismatchCount,
            "visuallyVerified": d.verifiedCount,
            "totalFasteners": d.total,
            "inferenceSource": log.first?.source ?? NSNull(),
            "redactedCount": scrubbed.count,
        ])
    }
}

struct ContentView: View {
    @StateObject private var camera = CameraModel()
    @StateObject private var model = InspectionModel()
    @State private var sampleFrame: UIImage?

    var body: some View {
        let fused = model.fused
        let decision = model.decision
        HStack(alignment: .top, spacing: 12) {
            VStack(alignment: .leading, spacing: 8) {
                Text("TORQRA").font(.system(size: 20, weight: .bold)).kerning(3).foregroundStyle(.white)
                Text("The checklist says it's done. Torqra checks.").font(.caption).foregroundStyle(slate)
                ZStack {
                    if let sampleFrame {
                        Image(uiImage: sampleFrame).resizable()
                    } else if camera.authorized {
                        CameraPreview(session: camera.session)
                    } else {
                        Color.black
                        Text("Camera access needed").foregroundStyle(slate)
                    }
                    GeometryReader { geo in
                        ForEach(model.nodes) { n in
                            let f = fused.first { $0.code == n.code }
                            Circle()
                                .stroke(color(f?.state ?? .unverified),
                                        style: StrokeStyle(lineWidth: 3, dash: f?.verification == .vision ? [] : [8, 6]))
                                .frame(width: geo.size.height * 0.36, height: geo.size.height * 0.36)
                                .position(x: n.xPct / 100 * geo.size.width, y: n.yPct / 100 * geo.size.height)
                        }
                    }
                }
                .aspectRatio(2, contentMode: .fit)
                .overlay(alignment: .topLeading) {
                    if sampleFrame != nil {
                        Text("SAMPLE FRAME · simulated panel, read by a real model")
                            .font(.caption2.monospaced()).foregroundStyle(.white)
                            .padding(4).background(Color.black.opacity(0.8))
                    }
                }
                .clipShape(RoundedRectangle(cornerRadius: 4))

                HStack {
                    Button(model.scanning ? "SCANNING…" : "SCAN FRAME") {
                        Task { await model.scan(camera: camera, sample: sampleFrame) }
                    }
                    .buttonStyle(.borderedProminent).tint(chromate).foregroundStyle(onChromate)
                    .disabled(model.scanning || (!camera.authorized && sampleFrame == nil))
                    Button(sampleFrame == nil ? "Use sample frame" : "Use live camera") {
                        sampleFrame = sampleFrame == nil ? UIImage(named: "sample_frame_door_plug") : nil
                    }
                    .buttonStyle(.bordered).disabled(model.scanning)
                    Toggle("ITAR lock", isOn: $model.policy.itarLock).toggleStyle(.switch).fixedSize()
                    Text(model.onDeviceAvailable ? "Apple on-device model: ready" : "Apple on-device model: unavailable")
                        .font(.caption2).foregroundStyle(slate)
                }
                TextField("Mechanic note (redacted on device)", text: $model.note).textFieldStyle(.roundedBorder)
                ForEach(Array(model.attempts.enumerated()), id: \.offset) { _, a in
                    Text("\(a.stage) · ran \(a.source ?? "no result")\(a.model.map { " · model \($0)" } ?? "") · \(a.latencyMs) ms\(a.error.map { " · \($0)" } ?? "")")
                        .font(.caption2.monospaced()).foregroundStyle(a.error == nil ? green : amber)
                }
                Text(model.ledgerStatus).font(.caption2.monospaced()).foregroundStyle(slate)
            }
            .frame(maxWidth: .infinity)

            VStack(alignment: .leading, spacing: 8) {
                VStack(alignment: .leading, spacing: 4) {
                    Text("INTERLOCK: \(decision.status)").font(.subheadline.bold())
                        .foregroundStyle(decision.locked ? red : green)
                    Text("\(decision.verifiedCount)/\(decision.total) visually verified").font(.caption).foregroundStyle(slate)
                    ForEach(decision.reasons.prefix(3), id: \.self) { Text("— \($0)").font(.caption2).foregroundStyle(.white) }
                }
                .padding(10).frame(maxWidth: .infinity, alignment: .leading)
                .overlay(RoundedRectangle(cornerRadius: 4).stroke(decision.locked ? red : green, lineWidth: 2))

                if !model.explanation.isEmpty {
                    Text(model.explanation).font(.caption).foregroundStyle(.white)
                        .padding(8).background(panel).clipShape(RoundedRectangle(cornerRadius: 4))
                }

                ScrollView {
                    VStack(spacing: 6) {
                        ForEach($model.nodes) { $node in
                            let f = fused.first { $0.code == node.code }
                            VStack(alignment: .leading, spacing: 4) {
                                HStack {
                                    Rectangle().fill(color(f?.state ?? .unverified)).frame(width: 8, height: 8)
                                    Text(node.code).font(.body.monospaced().bold()).foregroundStyle(.white)
                                    if f?.recordMismatch == true {
                                        Text("RECORD MISMATCH").font(.caption.bold()).foregroundStyle(red)
                                    }
                                    Spacer()
                                    Text(f?.state.label ?? "").font(.caption).foregroundStyle(slate)
                                }
                                Text(f?.action ?? "").font(.caption).foregroundStyle(.white)
                                if let o = f?.observation, !o.isEmpty {
                                    Text("Model saw: \(o)").font(.caption2).foregroundStyle(slate)
                                }
                                HStack {
                                    Toggle("Checklist signed off", isOn: $node.checklistSignedOff).font(.caption2)
                                    Stepper("Torque \(node.loggedTorque, specifier: "%.1f")", value: $node.loggedTorque, in: 0...80, step: 0.5)
                                        .font(.caption2)
                                }
                            }
                            .padding(8)
                            .background(f?.recordMismatch == true ? red.opacity(0.15) : panel)
                            .clipShape(RoundedRectangle(cornerRadius: 4))
                        }
                    }
                }
            }
            .frame(maxWidth: .infinity)
        }
        .padding(12)
        .background(Color(red: 0.051, green: 0.063, blue: 0.075).ignoresSafeArea())
        .preferredColorScheme(.dark)
        .task {
            camera.start()
            await model.boot()
            #if DEBUG
            // Simulator demo hook (simctl cannot tap): `-torqraSampleScan` loads the sample frame
            // and presses SCAN FRAME once. The scan itself is the normal, real model call.
            if ProcessInfo.processInfo.arguments.contains("-torqraSampleScan") {
                sampleFrame = UIImage(named: "sample_frame_door_plug")
                try? await Task.sleep(for: .seconds(3))
                await model.scan(camera: camera, sample: sampleFrame)
            }
            #endif
        }
    }
}
