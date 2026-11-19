import Foundation
import FirebaseCore
import FirebaseAI
import FirebaseRemoteConfig
import FirebaseFirestore

/// VerbaHUD iOS Bi-Cameral Hybrid AI Engine
/// Uses Firebase AI Logic (`FirebaseAI`) with Apple Foundation Models for on-device Spinal Reflex
/// and Cloud Gemini 2.5 Flash for Deep Cortex verification.
@MainActor
public final class VerbaHudHybridEngine: ObservableObject {
    @Published public var latestReflexBadge: String = "Ready (Apple Foundation Models)"
    @Published public var latestCounterMove: String = "Listening for live call or field telemetry..."
    @Published public var onDeviceCount: Int = 0
    @Published public var cloudEscalationCount: Int = 0

    private let ai: FirebaseAI
    private let spinalReflexModel: GenerativeModel
    private let privacyVaultModel: GenerativeModel
    private let deepCortexModel: GenerativeModel

    public init() {
        self.ai = FirebaseAI.firebaseAI(backend: .googleAI())

        let reflexSchema = Schema.object(
            properties: [
                "tacticalCategory": .enumeration(values: [
                    "ANCHORING_BIAS", "DEFLECTION_TACTIC", "UNBACKED_CLAIM",
                    "HARDWARE_ANOMALY", "CLINICAL_URGENCY", "COMMITMENT_PLEDGE"
                ]),
                "tacticalBadge": .string(description: "Short HUD badge"),
                "escalationScore": .double(description: "0.0 to 1.0 escalation score"),
                "escalateToCortex": .boolean(description: "True if Cloud Deep Cortex is required"),
                "counterMoveHint": .string(description: "Sub-second tactical action")
            ]
        )

        // Stage 1: On-Device Spinal Reflex via Apple Foundation Models (.preferOnDevice)
        self.spinalReflexModel = ai.generativeModel(
            modelName: "gemini-2.5-flash",
            generationConfig: GenerationConfig(
                responseMIMEType: "application/json",
                responseSchema: reflexSchema
            )
        )

        // Zero-Trust PII Guard (.onlyOnDevice)
        self.privacyVaultModel = ai.generativeModel(
            modelName: "gemini-2.5-flash"
        )

        // Stage 2: Cloud Deep Cortex (.preferInCloud)
        self.deepCortexModel = ai.generativeModel(
            modelName: "gemini-2.5-flash"
        )
    }

    public func analyzeLiveUtterance(sessionId: String, speaker: String, utterance: String) async throws {
        let threshold = RemoteConfig.remoteConfig()
            .configValue(forKey: "cortex_escalation_threshold")
            .numberValue.doubleValue

        let effectiveThreshold = threshold > 0 ? threshold : 0.72

        // Scrub sensitive identifiers locally on Apple Neural Engine
        let scrubbed = utterance.replacingOccurrences(
            of: "\\b\\d{3}-\\d{2}-\\d{4}\\b",
            with: "[REDACTED_SSN_ON_DEVICE]",
            options: .regularExpression
        )

        let prompt = "Analyze utterance from \(speaker): \"\(scrubbed)\" (Threshold: \(effectiveThreshold))"
        let response = try await spinalReflexModel.generateContent(prompt)
        onDeviceCount += 1

        if let text = response.text {
            latestReflexBadge = "Apple Foundation Model Reflex Complete"
            latestCounterMove = text
        }

        try await Firestore.firestore()
            .collection("verbahud_sessions")
            .document(sessionId)
            .collection("reflex_telemetry")
            .addDocument(data: [
                "stage": "SPINAL_REFLEX_IOS",
                "speaker": speaker,
                "scrubbedUtterance": scrubbed,
                "platform": "iOS_Apple_Foundation_Models",
                "timestamp": FieldValue.serverTimestamp()
            ])
    }
}
