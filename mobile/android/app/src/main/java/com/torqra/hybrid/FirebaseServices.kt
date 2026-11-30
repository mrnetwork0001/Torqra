package com.torqra.hybrid

import com.google.firebase.Firebase
import com.google.firebase.auth.auth
import com.google.firebase.firestore.FieldValue
import com.google.firebase.firestore.firestore
import com.google.firebase.remoteconfig.remoteConfig
import kotlinx.coroutines.tasks.await
import kotlinx.coroutines.withTimeoutOrNull

data class Policy(
    val torqueSpecFtLbs: Double = 45.0,
    val minVisionConfidence: Double = 0.6,
    val itarLock: Boolean = false,
    val cloudModel: String = "gemini-3-flash-preview",
    val fromRemote: Boolean = false,
)

/** Same keys as remoteconfig.template.json and the web app. */
object RemotePolicy {
    suspend fun load(): Policy {
        val rc = Firebase.remoteConfig
        return try {
            rc.setDefaultsAsync(
                mapOf(
                    "torque_tolerance_ft_lbs" to 45.0,
                    "min_vision_confidence" to 0.6,
                    "strict_itar_privacy_lock" to false,
                    "cloud_cortex_model" to "gemini-3-flash-preview",
                )
            ).await()
            withTimeoutOrNull(5_000) { rc.fetchAndActivate().await() }
            Policy(
                torqueSpecFtLbs = rc.getDouble("torque_tolerance_ft_lbs"),
                minVisionConfidence = rc.getDouble("min_vision_confidence"),
                itarLock = rc.getBoolean("strict_itar_privacy_lock"),
                cloudModel = rc.getString("cloud_cortex_model"),
                fromRemote = rc.info.lastFetchStatus == com.google.firebase.remoteconfig.FirebaseRemoteConfig.LAST_FETCH_STATUS_SUCCESS,
            )
        } catch (e: Exception) {
            Policy()
        }
    }
}

/** Append-only audit ledger. Firestore caches writes offline and syncs when signal returns. */
object AuditLedger {
    private const val SESSION = "b737-med-door-plug"

    suspend fun signIn(): String? = try {
        Firebase.auth.currentUser?.uid ?: Firebase.auth.signInAnonymously().await().user?.uid
    } catch (e: Exception) {
        null
    }

    /** Returns a human-readable sync status. */
    suspend fun append(record: Map<String, Any?>): String {
        val uid = signIn() ?: return "Not signed in: record not saved"
        val data = record + mapOf(
            "stage" to "VISION_REFLEX",
            "platform" to "android",
            "inspectorUid" to uid,
            "createdAt" to FieldValue.serverTimestamp(),
        )
        val task = Firebase.firestore
            .collection("torqra_inspections").document(SESSION)
            .collection("frame_audits")
            .add(data)
        return try {
            val ref = withTimeoutOrNull(2_500) { task.await() }
            if (ref != null) "Synced to Firestore" else "Queued offline; will sync when signal returns"
        } catch (e: Exception) {
            "Ledger write failed: ${e.message}"
        }
    }
}
