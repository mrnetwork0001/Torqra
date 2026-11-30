/**
 * Optional Cloud Function: push-alert every registered lead inspector when an inspection
 * record shows a record mismatch or a locked interlock. Cloud Functions need the Blaze plan,
 * so this is NOT part of `npm run deploy`; use `npm run deploy:push` after upgrading.
 * Without it, the Hangar board still alerts in the browser while it is open.
 */
const { onDocumentCreated } = require("firebase-functions/v2/firestore");
const { initializeApp } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");
const { getMessaging } = require("firebase-admin/messaging");

initializeApp();

exports.alertLeadInspectors = onDocumentCreated(
  "torqra_inspections/{sessionId}/frame_audits/{auditId}",
  async (event) => {
    const d = event.data && event.data.data();
    if (!d || d.stage !== "VISION_REFLEX") return;
    const mismatch = Number(d.mismatchCount) > 0;
    if (!mismatch && d.status !== "FLIGHT_RELEASE_LOCKED") return;

    const db = getFirestore();
    const leads = await db.collection("lead_inspectors").get();
    const tokens = leads.docs.map((doc) => doc.get("token")).filter(Boolean);
    if (tokens.length === 0) return;

    const result = await getMessaging().sendEachForMulticast({
      tokens,
      notification: {
        title: mismatch ? "Torqra: RECORD MISMATCH" : "Torqra: interlock locked",
        body: `${d.assemblyTitle || d.blueprintId} (${d.platform || "device"}): ${
          mismatch ? "checklist says done, camera says no" : "do not dispatch"
        }`,
      },
      webpush: { fcmOptions: { link: "/board" } },
    });

    // Remove tokens FCM says are dead, so the list stays clean.
    const stale = [];
    result.responses.forEach((r, i) => {
      const code = r.error && r.error.code;
      if (code === "messaging/registration-token-not-registered" || code === "messaging/invalid-registration-token") {
        stale.push(leads.docs[i].ref.delete());
      }
    });
    await Promise.all(stale);
  }
);
