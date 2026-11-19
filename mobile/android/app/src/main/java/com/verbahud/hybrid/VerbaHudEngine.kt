package com.verbahud.hybrid

import com.google.firebase.Firebase
import com.google.firebase.ai.ai
import com.google.firebase.ai.type.GenerativeBackend
import com.google.firebase.ai.type.InferenceMode
import com.google.firebase.ai.type.OnDeviceConfig
import com.google.firebase.ai.type.Schema
import com.google.firebase.ai.type.generationConfig
import com.google.firebase.firestore.firestore
import com.google.firebase.remoteconfig.remoteConfig
import kotlinx.coroutines.tasks.await

/**
 * VerbaHUD Android Bi-Cameral Hybrid Engine
 * Powered by Firebase AI Logic (`com.google.firebase:firebase-ai`) with Gemini Nano 4 via Android AICore.
 */
class VerbaHudEngine {

    private val spinalReflexSchema = Schema.obj(
        mapOf(
            "tacticalCategory" to Schema.str("Classification of utterance or field anomaly"),
            "tacticalBadge" to Schema.str("Short 2-4 word HUD pill title"),
            "confidence" to Schema.num("Confidence score 0.0 to 1.0"),
            "escalationScore" to Schema.num("Urgency score 0.0 to 1.0 for Cloud Deep Cortex"),
            "escalateToCortex" to Schema.bool("Whether to trigger Cloud Deep Cortex"),
            "counterMoveHint" to Schema.str("Immediate 1-sentence tactical response")
        )
    )

    // Stage 1: On-Device Spinal Reflex (Gemini Nano 4 via AICore, $0 cost, 0ms network latency)
    private val spinalReflexModel = Firebase.ai(backend = GenerativeBackend.googleAI())
        .generativeModel(
            modelName = "gemini-2.5-flash",
            onDeviceConfig = OnDeviceConfig(
                mode = InferenceMode.PREFER_ON_DEVICE
            ),
            generationConfig = generationConfig {
                responseMimeType = "application/json"
                responseSchema = spinalReflexSchema
                maxOutputTokens = 220
            }
        )

    // Zero-Trust PII & HIPAA Guard strictly locked to On-Device NPU (no cloud fallback allowed)
    private val privacyVaultModel = Firebase.ai(backend = GenerativeBackend.googleAI())
        .generativeModel(
            modelName = "gemini-2.5-flash",
            onDeviceConfig = OnDeviceConfig(
                mode = InferenceMode.ONLY_ON_DEVICE
            )
        )

    // Stage 2: Cloud Deep Cortex with Reverse Offline Fallback to Gemini Nano 4
    private val deepCortexModel = Firebase.ai(backend = GenerativeBackend.googleAI())
        .generativeModel(
            modelName = "gemini-2.5-flash",
            onDeviceConfig = OnDeviceConfig(
                mode = InferenceMode.PREFER_IN_CLOUD
            )
        )

    suspend fun processFieldUtterance(
        sessionId: String,
        speaker: String,
        rawUtterance: String
    ): Map<String, Any> {
        val threshold = Firebase.remoteConfig.getDouble("cortex_escalation_threshold")
            .takeIf { it > 0.0 } ?: 0.72

        // 1. Scrub PII strictly on-device
        val scrubbed = rawUtterance
            .replace(Regex("\\b\\d{3}-\\d{2}-\\d{4}\\b"), "[REDACTED_SSN_ON_DEVICE]")
            .replace(Regex("\\b(MRN|ACCT)-\\d{4,9}\\b"), "[REDACTED_ID_ON_DEVICE]")

        // 2. Run Stage 1 Spinal Reflex on Gemini Nano 4 (PREFER_ON_DEVICE)
        val reflexResponse = spinalReflexModel.generateContent(
            "Analyze utterance from $speaker: \"$scrubbed\" against threshold $threshold"
        )
        val reflexJson = reflexResponse.text ?: "{}"

        val payload = mapOf(
            "stage" to "SPINAL_REFLEX_ANDROID",
            "speaker" to speaker,
            "scrubbedUtterance" to scrubbed,
            "reflexJson" to reflexJson,
            "platform" to "Android_Gemini_Nano_4"
        )

        // 3. Persist to Cloud Firestore (offline cache enabled automatically)
        Firebase.firestore
            .collection("verbahud_sessions")
            .document(sessionId)
            .collection("reflex_telemetry")
            .add(payload)
            .await()

        return payload
    }
}
