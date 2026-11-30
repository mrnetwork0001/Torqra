@file:OptIn(PublicPreviewAPI::class)

package com.torqra.hybrid

import android.graphics.Bitmap
import android.os.SystemClock
import com.google.firebase.Firebase
import com.google.firebase.ai.DownloadStatus
import com.google.firebase.ai.GenerativeModel
import com.google.firebase.ai.InferenceMode
import com.google.firebase.ai.InferenceSource
import com.google.firebase.ai.OnDeviceConfig
import com.google.firebase.ai.OnDeviceModelStatus
import com.google.firebase.ai.ai
import com.google.firebase.ai.type.GenerativeBackend
import com.google.firebase.ai.type.PublicPreviewAPI
import com.google.firebase.ai.type.ThinkingLevel
import com.google.firebase.ai.type.content
import com.google.firebase.ai.type.generationConfig
import com.google.firebase.ai.type.thinkingConfig
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.withTimeout

/**
 * Stage 1 on Android: Firebase AI Logic hybrid inference.
 * PREFER_ON_DEVICE runs Gemini Nano through AICore when the device supports it and falls back
 * to the cloud model otherwise. ONLY_ON_DEVICE is used under the ITAR lock. When the on-device
 * answer is unsure, ONLY_IN_CLOUD gets a second look at the same frame.
 *
 * On-device limits respected here (per Firebase docs): one Bitmap + text, single turn,
 * short output (maxOutputTokens 256), no tools.
 */
class TorqraVisionEngine(private val cloudModelName: String = "gemini-3-flash-preview") {

    data class Attempt(
        val stage: String,
        val mode: String,
        val source: String?,
        val latencyMs: Long,
        val error: String?,
        /** modelVersion reported by the response (cloud model id, or the on-device model). */
        val model: String? = null,
    )

    data class Result(val findings: VisionFindings?, val attempts: List<Attempt>)

    private fun build(mode: InferenceMode, modelName: String): GenerativeModel =
        Firebase.ai(backend = GenerativeBackend.googleAI()).generativeModel(
            modelName = modelName,
            generationConfig = generationConfig {
                temperature = 0f
                // Room for the model's thinking tokens as well as the JSON (1024 hit MAX_TOKENS).
                maxOutputTokens = 4096
                fastThinking(modelName)?.let { level -> thinkingConfig = thinkingConfig { thinkingLevel = level } }
            },
            onDeviceConfig = OnDeviceConfig(mode = mode, maxOutputTokens = 256, temperature = 0f),
        )

    /** Same choice as fastThinking() in lib/inspection-core.ts, for the levels this SDK exposes. */
    private fun fastThinking(model: String): ThinkingLevel? {
        val m = model.lowercase()
        return when {
            m.startsWith("gemini-2.5") -> null
            Regex("^gemini-3\\.\\d+-flash-lite").containsMatchIn(m) -> ThinkingLevel.MINIMAL
            m.startsWith("gemini-3") -> ThinkingLevel.LOW
            else -> null
        }
    }

    /**
     * Cloud models in order, as on the web (CLOUD_FALLBACK_MODELS): the Remote Config model first.
     * A model that answers with a quota or overload error rests for the rest of this session.
     */
    private val cloudChain = listOf(cloudModelName) + CLOUD_FALLBACK_MODELS.filter { it != cloudModelName }
    private val restingModels = mutableSetOf<String>()
    private val models = mutableMapOf<Pair<InferenceMode, String>, GenerativeModel>()
    private fun model(mode: InferenceMode, name: String) = models.getOrPut(mode to name) { build(mode, name) }

    private fun isRetryableCloudError(message: String): Boolean {
        if (Regex("app check|permission|unauthenticated|api key|network", RegexOption.IGNORE_CASE).containsMatchIn(message)) return false
        return Regex("quota|resource.?exhausted|high demand|overloaded|unavailable|no longer available|not found", RegexOption.IGNORE_CASE)
            .containsMatchIn(message)
    }

    private fun modeName(mode: InferenceMode) = when (mode) {
        InferenceMode.ONLY_ON_DEVICE -> "ONLY_ON_DEVICE"
        InferenceMode.ONLY_IN_CLOUD -> "ONLY_IN_CLOUD"
        else -> "PREFER_ON_DEVICE"
    }

    companion object {
        val CLOUD_FALLBACK_MODELS = listOf("gemini-3-flash-preview", "gemini-3.5-flash-lite", "gemini-flash-lite-latest")
    }

    /**
     * Best effort: if AICore reports the Gemini Nano model as downloadable, start the download so
     * PREFER_ON_DEVICE can actually run on device. Until it is available, calls fall back to cloud.
     * Returns the model status as a string for diagnostics; never throws.
     */
    suspend fun prepareOnDeviceModel(): String = try {
        // onDeviceExtension is nullable in the SDK; treat null as no on-device support.
        val onDevice = preferOnDevice.onDeviceExtension ?: return "NO_ON_DEVICE_SDK"
        when (val status = onDevice.checkStatus()) {
            OnDeviceModelStatus.DOWNLOADABLE -> {
                val end = onDevice.download().first {
                    it is DownloadStatus.DownloadCompleted || it is DownloadStatus.DownloadFailed
                }
                if (end is DownloadStatus.DownloadFailed) "DOWNLOAD_FAILED" else "AVAILABLE"
            }
            else -> status.toString()
        }
    } catch (e: Exception) {
        "UNKNOWN: ${e.message ?: e.javaClass.simpleName}"
    }

    // Configuration is fixed per instance; the on-device side does not depend on the cloud model name.
    private val preferOnDevice get() = model(InferenceMode.PREFER_ON_DEVICE, cloudChain.first())

    suspend fun look(
        frame: Bitmap,
        nodes: List<FastenerNode>,
        scrubbedNote: String,
        itarLock: Boolean,
        minConfidence: Double,
        allowCloudSecondOpinion: Boolean,
    ): Result {
        val prompt = InspectionCore.buildVisionPrompt(nodes, scrubbedNote)
        val codes = nodes.map { it.code }
        val attempts = mutableListOf<Attempt>()

        val primaryMode = if (itarLock) InferenceMode.ONLY_ON_DEVICE else InferenceMode.PREFER_ON_DEVICE
        val (first, firstAttempt) = call(primaryMode, "primary", frame, prompt, codes)
        attempts += firstAttempt
        var findings = first

        val unsure = findings == null ||
            findings.fasteners.size < codes.size ||
            findings.fasteners.any { it.confidence < minConfidence }
        if (allowCloudSecondOpinion && !itarLock && unsure && firstAttempt.source != "IN_CLOUD") {
            val (second, secondAttempt) = call(InferenceMode.ONLY_IN_CLOUD, "cloud second opinion", frame, prompt, codes)
            attempts += secondAttempt
            findings = InspectionCore.merge(findings, second)
        }
        return Result(findings, attempts)
    }

    /**
     * Tries the cloud chain in order. ONLY_ON_DEVICE never reaches the cloud, so it uses one model.
     * Moves on only for quota or overload errors; anything else is reported as is.
     */
    private suspend fun call(
        mode: InferenceMode,
        stage: String,
        frame: Bitmap,
        prompt: String,
        codes: List<String>,
    ): Pair<VisionFindings?, Attempt> {
        val chain = if (mode == InferenceMode.ONLY_ON_DEVICE) cloudChain.take(1)
            else cloudChain.filter { it !in restingModels }.ifEmpty { cloudChain }
        var last: Pair<VisionFindings?, Attempt>? = null
        for (name in chain) {
            val result = callOnce(model(mode, name), modeName(mode), name, stage, frame, prompt, codes)
            last = result
            val error = result.second.error
            if (result.second.source != null || error == null || !isRetryableCloudError(error)) return result
            restingModels += name
        }
        return last!!
    }

    private suspend fun callOnce(
        model: GenerativeModel,
        mode: String,
        modelName: String,
        stage: String,
        frame: Bitmap,
        prompt: String,
        codes: List<String>,
    ): Pair<VisionFindings?, Attempt> {
        val start = SystemClock.elapsedRealtime()
        return try {
            val response = withTimeout(45_000) {
                model.generateContent(content {
                    image(frame)
                    text(prompt)
                })
            }
            val latency = SystemClock.elapsedRealtime() - start
            val source = when (response.inferenceSource) {
                InferenceSource.ON_DEVICE -> "ON_DEVICE"
                InferenceSource.IN_CLOUD -> "IN_CLOUD"
                else -> null
            }
            val parsed = InspectionCore.parseVisionResponse(response.text, codes)
            parsed to Attempt(
                stage, mode, source, latency,
                if (parsed == null) "Output was not valid fastener JSON" else null,
                model = response.modelVersion,
            )
        } catch (e: Exception) {
            null to Attempt(
                stage, mode, null, SystemClock.elapsedRealtime() - start,
                (e.message ?: e.javaClass.simpleName).take(160), model = modelName,
            )
        }
    }
}
