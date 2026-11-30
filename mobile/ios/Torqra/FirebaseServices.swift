import Foundation
import FirebaseAuth
import FirebaseFirestore
import FirebaseRemoteConfig

struct Policy {
    var torqueSpec = 45.0
    var minVisionConfidence = 0.6
    var itarLock = false
    var cloudModel = "gemini-3-flash-preview"
}

/// Same keys as remoteconfig.template.json and the web app.
enum RemotePolicy {
    static func load() async -> Policy {
        let rc = RemoteConfig.remoteConfig()
        rc.setDefaults([
            "torque_tolerance_ft_lbs": 45.0 as NSNumber,
            "min_vision_confidence": 0.6 as NSNumber,
            "strict_itar_privacy_lock": false as NSNumber,
            "cloud_cortex_model": "gemini-3-flash-preview" as NSString,
        ])
        _ = try? await rc.fetchAndActivate()
        return Policy(
            torqueSpec: rc.configValue(forKey: "torque_tolerance_ft_lbs").numberValue.doubleValue,
            minVisionConfidence: rc.configValue(forKey: "min_vision_confidence").numberValue.doubleValue,
            itarLock: rc.configValue(forKey: "strict_itar_privacy_lock").boolValue,
            cloudModel: rc.configValue(forKey: "cloud_cortex_model").stringValue
        )
    }
}

/// Append-only audit ledger (rules forbid edits/deletes). Firestore queues writes offline.
enum AuditLedger {
    static func signIn() async -> String? {
        if let uid = Auth.auth().currentUser?.uid { return uid }
        return try? await Auth.auth().signInAnonymously().user.uid
    }

    static func append(_ record: [String: Any]) async -> String {
        guard let uid = await signIn() else { return "Not signed in: record not saved" }
        var data = record
        data["stage"] = "VISION_REFLEX"
        data["platform"] = "ios"
        data["inspectorUid"] = uid
        data["createdAt"] = FieldValue.serverTimestamp()
        let ref = Firestore.firestore()
            .collection("torqra_inspections").document("b737-med-door-plug")
            .collection("frame_audits")
        // addDocument completes on server ack; offline it stays queued and syncs later.
        return await withCheckedContinuation { cont in
            var resumed = false
            let lock = NSLock()
            func finish(_ s: String) {
                lock.lock(); defer { lock.unlock() }
                if !resumed { resumed = true; cont.resume(returning: s) }
            }
            ref.addDocument(data: data) { error in
                finish(error.map { "Ledger write failed: \($0.localizedDescription)" } ?? "Synced to Firestore")
            }
            DispatchQueue.main.asyncAfter(deadline: .now() + 2.5) {
                finish("Queued offline; will sync when signal returns")
            }
        }
    }
}
