package com.torqra.hybrid

import org.json.JSONObject

/**
 * Kotlin port of lib/inspection-core.ts. Same rules on every platform:
 * models observe, rules decide, the worse of camera vs records wins, and nothing is
 * released without a confident visual check of every fastener.
 */

enum class FastenerState(val severity: Int) {
    VERIFIED_NOMINAL(0),
    UNVERIFIED(1),
    MISSING_COTTER_PIN(2),
    UNDER_TORQUED(3),
    MISSING_RETENTION_BOLT(4),
    STRUCTURAL_FRACTURE(5);

    fun worse(other: FastenerState): FastenerState = if (severity >= other.severity) this else other
}

enum class Verification { VISION, VISION_LOW_CONFIDENCE, UNVERIFIED }

enum class AirworthinessStatus { FLIGHT_RELEASE_LOCKED, CAUTION_TORQUE_DRIFT, AWAITING_VISUAL_VERIFICATION, AIRWORTHY_VERIFIED }

data class FastenerNode(
    val code: String,
    val label: String,
    val partNumber: String,
    /** Position in the camera guide, 0..100 */
    val xPct: Float,
    val yPct: Float,
    val targetTorqueFtLbs: Double,
    /** Torque-wrench log. A camera cannot see torque. */
    val loggedTorqueFtLbs: Double,
    /** The checklist claims this fastener is complete. */
    val checklistSignedOff: Boolean = true,
)

data class VisionFinding(
    val code: String,
    val boltPresent: Boolean,
    val cotterPinPresent: Boolean,
    val crackVisible: Boolean,
    val confidence: Double,
    val observation: String,
)

data class VisionFindings(val fasteners: List<VisionFinding>, val hangarCommand: String)

data class FusedResult(
    val code: String,
    val state: FastenerState,
    val verification: Verification,
    val confidence: Double?,
    val observation: String?,
    val recordMismatch: Boolean,
    val checklistSignedOff: Boolean,
    val action: String,
)

data class InterlockDecision(
    val locked: Boolean,
    val status: AirworthinessStatus,
    val reasons: List<String>,
    val verifiedCount: Int,
    val total: Int,
    val mismatchCount: Int,
)

object InspectionCore {
    const val TORQUE_TOLERANCE_FRACTION = 0.92

    /** The 737-9 mid-cabin door plug guide layout. Values are illustrative, not maintenance data. */
    val DOOR_PLUG = listOf(
        FastenerNode("UL-01", "Upper-left arrestor bolt", "BACB30NM6K14", 26f, 25f, 45.0, 46.0),
        FastenerNode("UR-02", "Upper-right guide fitting bolt", "BACB30NM6K14", 74f, 25f, 45.0, 0.0),
        FastenerNode("LL-03", "Lower-left hinge guide bolt", "BACB30NM6K16", 26f, 74f, 45.0, 18.5),
        FastenerNode("LR-04", "Lower-right hinge arrestor bolt", "BACB30NM6K16", 74f, 74f, 45.0, 45.5),
    )

    private val SCRUB_RULES = listOf(
        "A&P license" to (Regex("\\bA&P-\\d{4,9}\\b", RegexOption.IGNORE_CASE) to "[REDACTED_AP_BADGE]"),
        "ITAR serial" to (Regex("\\bITAR-\\d{4,9}\\b", RegexOption.IGNORE_CASE) to "[REDACTED_ITAR_SERIAL]"),
        "SSN" to (Regex("\\b\\d{3}-\\d{2}-\\d{4}\\b") to "[REDACTED_SSN]"),
        "Tail number" to (Regex("#?\\bN[1-9][0-9]{0,4}[A-HJ-NP-Z]{0,2}\\b") to "[REDACTED_TAIL]"),
    )

    data class Scrubbed(val text: String, val count: Int, val types: List<String>)

    /** Stage 0: runs on the device before any model sees the note. */
    fun scrub(raw: String): Scrubbed {
        var text = raw
        var count = 0
        val types = mutableListOf<String>()
        for ((label, rule) in SCRUB_RULES) {
            val (regex, replacement) = rule
            val n = regex.findAll(text).count()
            if (n > 0) {
                count += n
                types += label
                text = regex.replace(text, replacement)
            }
        }
        return Scrubbed(text, count, types)
    }

    private fun describePosition(x: Float, y: Float): String {
        val v = if (y < 40) "upper" else if (y > 60) "lower" else "middle"
        val h = if (x < 40) "left" else if (x > 60) "right" else "center"
        return if (v == "middle" && h == "center") "center" else "$v-$h"
    }

    /** The prompt never contains record or telemetry data, so the model cannot just echo the paperwork. */
    fun buildVisionPrompt(nodes: List<FastenerNode>, scrubbedNote: String): String = buildString {
        appendLine("You inspect aircraft hardware in a camera photo of a test panel aligned to labelled guide circles.")
        appendLine("For each labelled position say if a bolt head or nut is installed, if a split cotter pin is visible,")
        appendLine("and if a crack is visible. If a position is blurry or blocked, use low confidence instead of guessing.")
        appendLine("Positions:")
        nodes.forEach { appendLine("- ${it.code} (${describePosition(it.xPct, it.yPct)})") }
        appendLine("Mechanic note: \"$scrubbedNote\"")
        appendLine("Reply with JSON only, no prose, in exactly this shape:")
        append("{\"fasteners\":[{\"code\":\"UL-01\",\"boltPresent\":true,\"cotterPinPresent\":true,")
        append("\"crackVisible\":false,\"confidence\":0.9,\"observation\":\"max 6 words\"}],\"immediateHangarCommand\":\"one sentence\"}")
    }

    /** Tolerant parser: strips code fences and prose; drops unknown or malformed entries. */
    fun parseVisionResponse(text: String?, validCodes: Collection<String>): VisionFindings? {
        if (text.isNullOrBlank()) return null
        var body = text.trim()
        Regex("```(?:json)?\\s*([\\s\\S]*?)```", RegexOption.IGNORE_CASE).find(body)?.let { body = it.groupValues[1].trim() }
        val start = body.indexOf('{')
        val end = body.lastIndexOf('}')
        if (start < 0 || end <= start) return null
        val obj = try { JSONObject(body.substring(start, end + 1)) } catch (e: Exception) { return null }
        val arr = obj.optJSONArray("fasteners") ?: return null
        val allowed = validCodes.map { it.uppercase() }.toSet()
        val seen = mutableSetOf<String>()
        val out = mutableListOf<VisionFinding>()
        for (i in 0 until arr.length()) {
            val r = arr.optJSONObject(i) ?: continue
            val code = r.optString("code").trim().uppercase()
            if (code !in allowed || !seen.add(code)) continue
            if (!r.has("boltPresent") || !r.has("cotterPinPresent") || !r.has("crackVisible")) continue
            val bolt = r.optBoolean("boltPresent")
            out += VisionFinding(
                code = code,
                boltPresent = bolt,
                cotterPinPresent = bolt && r.optBoolean("cotterPinPresent"),
                crackVisible = r.optBoolean("crackVisible"),
                confidence = r.optDouble("confidence", 0.0).coerceIn(0.0, 1.0),
                observation = r.optString("observation").take(160),
            )
        }
        if (out.isEmpty()) return null
        return VisionFindings(out, obj.optString("immediateHangarCommand").take(300))
    }

    /** Keeps the more confident finding per fastener. */
    fun merge(first: VisionFindings?, second: VisionFindings?): VisionFindings? {
        if (first == null) return second
        if (second == null) return first
        val map = first.fasteners.associateBy { it.code }.toMutableMap()
        for (f in second.fasteners) {
            val prev = map[f.code]
            if (prev == null || f.confidence >= prev.confidence) map[f.code] = f
        }
        return VisionFindings(map.values.toList(), second.hangarCommand.ifBlank { first.hangarCommand })
    }

    private fun visionState(f: VisionFinding): FastenerState = when {
        f.crackVisible -> FastenerState.STRUCTURAL_FRACTURE
        !f.boltPresent -> FastenerState.MISSING_RETENTION_BOLT
        !f.cotterPinPresent -> FastenerState.MISSING_COTTER_PIN
        else -> FastenerState.VERIFIED_NOMINAL
    }

    fun fuse(nodes: List<FastenerNode>, vision: VisionFindings?, torqueSpec: Double, minConfidence: Double): List<FusedResult> {
        val byCode = vision?.fasteners?.associateBy { it.code } ?: emptyMap()
        return nodes.map { node ->
            val ruleState =
                if (node.loggedTorqueFtLbs < torqueSpec * TORQUE_TOLERANCE_FRACTION) FastenerState.UNDER_TORQUED
                else FastenerState.VERIFIED_NOMINAL
            val finding = byCode[node.code]
            val vState = finding?.let { visionState(it) }
            val (verification, state) = when {
                finding != null && finding.confidence >= minConfidence ->
                    Verification.VISION to vState!!.worse(ruleState)
                finding != null -> {
                    val seenDefect = if (vState!!.severity > FastenerState.UNVERIFIED.severity) vState else FastenerState.UNVERIFIED
                    Verification.VISION_LOW_CONFIDENCE to ruleState.worse(FastenerState.UNVERIFIED).worse(seenDefect)
                }
                else -> Verification.UNVERIFIED to ruleState.worse(FastenerState.UNVERIFIED)
            }
            val mismatch = node.checklistSignedOff &&
                (vState == FastenerState.MISSING_RETENTION_BOLT || vState == FastenerState.MISSING_COTTER_PIN)
            val action = when (state) {
                FastenerState.STRUCTURAL_FRACTURE -> "Crack indication: stop, NDT inspection required"
                FastenerState.MISSING_RETENTION_BOLT -> "Install ${node.partNumber}, torque to $torqueSpec ft-lbs, pin it"
                FastenerState.UNDER_TORQUED -> "Re-torque from ${node.loggedTorqueFtLbs} to $torqueSpec ft-lbs"
                FastenerState.MISSING_COTTER_PIN -> "Install split cotter pin"
                FastenerState.UNVERIFIED ->
                    if (verification == Verification.VISION_LOW_CONFIDENCE) "Model unsure: re-aim or inspect by hand"
                    else "Not visually verified yet"
                FastenerState.VERIFIED_NOMINAL -> "Visually verified"
            }
            FusedResult(node.code, state, verification, finding?.confidence, finding?.observation, mismatch, node.checklistSignedOff, action)
        }
    }

    fun decide(fused: List<FusedResult>): InterlockDecision {
        val reasons = mutableListOf<String>()
        fused.filter { it.recordMismatch }.forEach { reasons += "${it.code}: checklist signed off, camera sees missing hardware" }
        fused.forEach {
            if (it.state == FastenerState.STRUCTURAL_FRACTURE) reasons += "${it.code}: crack indication"
            if (it.state == FastenerState.MISSING_RETENTION_BOLT && !it.recordMismatch) reasons += "${it.code}: bolt missing"
            if (it.state == FastenerState.UNDER_TORQUED) reasons += "${it.code}: below torque spec"
            if (it.state == FastenerState.MISSING_COTTER_PIN && !it.recordMismatch) reasons += "${it.code}: cotter pin missing"
            if (!it.checklistSignedOff) reasons += "${it.code}: checklist item open"
        }
        val unseen = fused.filter { it.verification != Verification.VISION }
        if (unseen.isNotEmpty()) reasons += "${unseen.size} fastener(s) not visually verified"

        val mismatches = fused.count { it.recordMismatch }
        val status = when {
            fused.any { it.state == FastenerState.STRUCTURAL_FRACTURE || it.state == FastenerState.MISSING_RETENTION_BOLT } || mismatches > 0 ->
                AirworthinessStatus.FLIGHT_RELEASE_LOCKED
            fused.any { it.state == FastenerState.UNDER_TORQUED || it.state == FastenerState.MISSING_COTTER_PIN } ->
                AirworthinessStatus.CAUTION_TORQUE_DRIFT
            unseen.isNotEmpty() || fused.any { it.state == FastenerState.UNVERIFIED || !it.checklistSignedOff } ->
                AirworthinessStatus.AWAITING_VISUAL_VERIFICATION
            else -> AirworthinessStatus.AIRWORTHY_VERIFIED
        }
        return InterlockDecision(
            locked = status != AirworthinessStatus.AIRWORTHY_VERIFIED,
            status = status,
            reasons = reasons,
            verifiedCount = fused.count { it.state == FastenerState.VERIFIED_NOMINAL && it.verification == Verification.VISION },
            total = fused.size,
            mismatchCount = mismatches,
        )
    }
}
