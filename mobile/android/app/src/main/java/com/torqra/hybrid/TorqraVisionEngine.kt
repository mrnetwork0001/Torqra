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
import com.google.firebase.ai.type.content
import com.google.firebase.ai.type.generationConfig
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
    )

    data class Result(val findings: VisionFindings?, val attempts: List<Attempt>)

    private fun build(mode: InferenceMode): GenerativeModel =
        Firebase.ai(backend = GenerativeBackend.googleAI()).generativeModel(
            modelName = cloudModelName,
            generationConfig = generationConfig {
                temperature = 0f
                maxOutputTokens = 1024
            },
            onDeviceConfig = OnDeviceConfig(mode = mode, maxOutputTokens = 256, temperature = 0f),
        )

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

    // Configuration is fixed per instance, so one model per mode.
    private val preferOnDevice by lazy { build(InferenceMode.PREFER_ON_DEVICE) }
    private val onlyOnDevice by lazy { build(InferenceMode.ONLY_ON_DEVICE) }
    private val onlyInCloud by lazy { build(InferenceMode.ONLY_IN_CLOUD) }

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

        val (primaryModel, primaryMode) =
            if (itarLock) onlyOnDevice to "ONLY_ON_DEVICE" else preferOnDevice to "PREFER_ON_DEVICE"
        val (first, firstAttempt) = call(primaryModel, primaryMode, "primary", frame, prompt, codes)
        attempts += firstAttempt
        var findings = first

        val unsure = findings == null ||
            findings.fasteners.size < codes.size ||
            findings.fasteners.any { it.confidence < minConfidence }
        if (allowCloudSecondOpinion && !itarLock && unsure && firstAttempt.source != "IN_CLOUD") {
            val (second, secondAttempt) = call(onlyInCloud, "ONLY_IN_CLOUD", "cloud second opinion", frame, prompt, codes)
            attempts += secondAttempt
            findings = InspectionCore.merge(findings, second)
        }
        return Result(findings, attempts)
    }

    private suspend fun call(
        model: GenerativeModel,
        mode: String,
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
            parsed to Attempt(stage, mode, source, latency, if (parsed == null) "Output was not valid fastener JSON" else null)
        } catch (e: Exception) {
            null to Attempt(stage, mode, null, SystemClock.elapsedRealtime() - start, e.message ?: e.javaClass.simpleName)
        }
    }
}
