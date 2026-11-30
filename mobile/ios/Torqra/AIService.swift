import Foundation
import UIKit
import FirebaseAILogic

/// The iOS split, per Firebase's iOS hybrid docs:
/// - Apple's on-device Foundation Models do NOT accept images, so camera vision runs on the
///   cloud Gemini model. Offline there is no vision result, and the interlock stays locked.
/// - Text work (explaining findings, rework steps) runs on-device first with a HybridModel
///   (primary: Apple system model, secondary: Gemini), so it still works with no signal.
@MainActor
final class AIService {
    struct Attempt {
        let stage: String
        let source: String?
        let latencyMs: Int
        let error: String?
    }

    private let ai = FirebaseAI.firebaseAI(backend: .googleAI())

    /// Cloud vision (images are cloud-only on iOS).
    func look(image: UIImage, nodes: [FastenerNode], scrubbedNote: String, cloudModel: String) async -> (VisionFindings?, Attempt) {
        let start = Date()
        do {
            let model = ai.generativeModel(
                modelName: cloudModel,
                generationConfig: GenerationConfig(temperature: 0, responseMIMEType: "application/json")
            )
            let response = try await model.generateContent(
                image,
                InspectionCore.visionPrompt(nodes: nodes, scrubbedNote: scrubbedNote)
            )
            let parsed = InspectionCore.parseVision(response.text, validCodes: nodes.map(\.code))
            return (parsed, Attempt(stage: "Cloud vision", source: "IN_CLOUD", latencyMs: ms(since: start),
                                    error: parsed == nil ? "Output was not valid fastener JSON" : nil))
        } catch {
            return (nil, Attempt(stage: "Cloud vision", source: nil, latencyMs: ms(since: start), error: error.localizedDescription))
        }
    }

    /// Whether Apple Intelligence's on-device model can run right now.
    var onDeviceAvailable: Bool {
        if #available(iOS 26.0, *) {
            return FirebaseAI.SystemLanguageModel.default.isAvailable
        }
        return false
    }

    /// On-device-first explanation of the findings (HybridModel: Apple system model, Gemini fallback).
    func explain(_ fused: [FusedResult], cloudModel: String) async -> (String, Attempt) {
        let start = Date()
        let summary = fused.map { "\($0.code): \($0.state.label)\($0.recordMismatch ? " (record mismatch)" : "")" }
            .joined(separator: "; ")
        let prompt = "Aircraft fastener inspection findings: \(summary). In 3 short sentences, tell the mechanic what is wrong and what to do first. Do not state torque values."
        do {
            // Not gated on iOS 26: below iOS 26 (or without Apple Intelligence) the SDK's
            // SystemLanguageModel is unavailable, so the HybridModel falls back to Gemini.
            let session = ai.generativeModelSession(
                model: .hybridModel(primary: FirebaseAI.SystemLanguageModel.default, secondary: ai.geminiModel(name: cloudModel))
            )
            let response = try await session.respond(to: prompt)
            let source = response.rawResponse.modelVersion == "apple-foundation-models-system-language-model" ? "ON_DEVICE" : "IN_CLOUD"
            return (response.content, Attempt(stage: "Explanation", source: source, latencyMs: ms(since: start), error: nil))
        } catch {
            return ("", Attempt(stage: "Explanation", source: nil, latencyMs: ms(since: start), error: error.localizedDescription))
        }
    }

    private func ms(since start: Date) -> Int { Int(Date().timeIntervalSince(start) * 1000) }
}
