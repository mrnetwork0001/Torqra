# Devpost submission kit: Torqra (#BuildHybridAI 2026)

Paste each section into the matching Devpost field.

- **Live app:** https://torqra-zmsxc.web.app
- **Repository:** https://github.com/mrnetwork0001/Torqra
- **Video:** https://www.youtube.com/watch?v=hecDZ1R9JFk (2:56, public)

---

## Project name
Torqra

## Tagline
The checklist says it's done. Torqra checks: camera verification of aircraft fasteners, on the device first, the cloud only on a defect or a doubt.

## Platform category
**Web (Chrome)**, the primary platform: the hosted workbench and the Chrome extension both run on Firebase AI Logic hybrid inference with Gemini Nano. The same product is also built for **Android** (Gemini Nano through AICore) and **iOS / iPadOS** (Apple Foundation Models), on the same SDK family.

---

## About the project (paste into Devpost as is)

### Inspiration

On 5 January 2024 a door plug separated from a Boeing 737-9 climbing through about 14,830 ft after takeoff from Portland. The NTSB found that the four bolts meant to hold it in place were missing. They had been removed for rework at the factory, no record said so, and so nobody inspected the job (NTSB report AIR-25-04).

The checklist said the work was done. Nothing made anyone look. That gap between what the paperwork says and what is physically installed is what Torqra checks.

It is a hybrid AI problem by nature. Aircraft bays are radio dead zones, the checking has to happen on every frame, and every frame sits next to badge numbers, tail numbers and export-controlled serials. So the constant work has to run on the device, and the cloud should be asked only the hard questions.

### What it does

A mechanic points a camera at an assembly, or uses the simulated door plug in the web workbench. For every frame:

1. **Redact, on the device.** Badge numbers, Social Security numbers, tail numbers, ITAR serials and keys are removed from the mechanic's note before any model sees it.
2. **Look, on the device.** Through Firebase AI Logic with `PREFER_ON_DEVICE`, Gemini Nano reports for each fastener whether the bolt and the cotter pin are present, whether a crack is visible, and how sure it is. The prompt contains no record data, so the model cannot simply agree with the paperwork.
3. **Second opinion, in the cloud, only on a defect or a doubt.** Any reported defect, low-confidence answer or missing finding sends the same frame to Gemini in the cloud (`ONLY_IN_CLOUD`). Where the two disagree, the cloud is the referee.
4. **Decide with rules, not models.** Deterministic, unit-tested code fuses the camera's findings with the checklist and the torque log, and the worse answer wins. When the checklist says "signed off" and the camera sees an empty hole, Torqra raises a **record mismatch**: the exact failure behind the door-plug incident. With no confident visual check of every fastener, there is no release.
5. **Escalate.** A serious defect wakes the cloud cortex. Google Search grounding finds the directive, then a function-calling loop lets Gemini call the app's own tools: look up the spec, lock the release, highlight the bolt, draw the repair. **A model can lock a release. It can never unlock one.**

Every result shows where it ran (`ON_DEVICE` or `IN_CLOUD`), which model answered, and the measured latency.

Around that pipeline:

- **Two-person release.** As with a Required Inspection Item, passing the rules is not release. Two different Google-signed-in inspectors must sign. Firestore rules refuse anonymous signatures, the same person cannot sign twice, and any change voids both signatures.
- **Tamper-evident record.** Every ledger record stores the SHA-256 of its frame and of the record before it. The app re-verifies every chain and names the exact record that was edited, deleted or reordered.
- **Live policy.** Torque spec, escalation threshold, minimum confidence, inference mode and an ITAR lock come from Remote Config. Raise the torque spec and a bolt re-flags with no new model call. Turn on the ITAR lock and nothing leaves the device.
- **Hangar board.** Every assembly from every device, live. A scan in the bay updates the lead inspector's screen.
- **Hybrid proof panel.** On-device vs cloud latency, cloud calls avoided and frames that never left the device, all measured in the session, never estimated.
- **Inspection report.** A printable record with the frame the model saw, the defect frame beside the release frame, the findings, where each call ran, the chain check and both signatures.
- **Chrome extension.** Select text on an airworthiness directive and get the hardware checklist, through the same hybrid SDK: Nano first, the cloud as fallback, or on-device only for ITAR text.
- **Native apps.** Android and iOS/iPadOS apps run the same release rules, ported to Kotlin and Swift.
- **Hands-free.** Spoken results and voice commands for gloved hands, with no cloud audio under the ITAR lock.
- **Printable test panel.** A true-scale template, so anyone can build a prop and watch a missing bolt get caught.

### How we built it

**Firebase AI Logic is the only AI layer, and each `InferenceMode` has a job:**

- `PREFER_ON_DEVICE` for every frame. Gemini Nano gets a JSON Schema `responseConstraint` and the cloud model the matching `responseSchema`, so both return the same shape.
- `ONLY_ON_DEVICE` under the ITAR lock, offline, or with no Firebase project.
- `ONLY_IN_CLOUD` for the second opinion, for auto-locate (`box_2d` object detection that moves the guide circles onto real bolts), and for Search grounding.
- `PREFER_IN_CLOUD` for the cortex's `functionCalls()` to `functionResponse` loop, falling back to the device when the connection drops.
- Also: multimodal image and text input, `inferenceSource` on every result, the in-app Gemini Nano download, and a cloud model fallback chain (`gemini-3-flash-preview`, `gemini-3.5-flash-lite`, `gemini-flash-lite-latest`) with per-call timeouts.

**The rest of Firebase:**

- **App Check:** reCAPTCHA Enterprise on the web, enforced on AI Logic; a debug-token exchange in the extension's service worker; Play Integrity on Android and DeviceCheck on iOS.
- **Remote Config:** six live policy keys.
- **Cloud Firestore:** an offline-first, append-only, hash-chained ledger. Security rules forbid edits and deletes and require the writer's own uid.
- **Authentication:** anonymous to inspect, Google to sign.
- **Hosting:** the static web build.

**Stack:** Next.js 14 and TypeScript for the web, a Manifest V3 extension bundled with esbuild, Kotlin with Compose and CameraX on Android, SwiftUI with XcodeGen on iOS. The release rules are one design ported to TypeScript, Kotlin and Swift. 36 automated tests cover the rules, the parsers, redaction, the tool guard, the model chain and the project configuration. Built with Claude Code.

### Challenges we ran into

- **Keeping the model honest.** Our first canvas coloured missing bolts red, so a model could "see" the answer. We redrew the frame so an empty hole is just an empty hole, and took every record value out of the prompt. A test now fails if any record data leaks into it.
- **A small model that contradicts itself.** In testing, Gemini Nano said "bolt present, 95% sure" while flagging every cotter pin as missing. Escalating only on low confidence never caught that. Now any reported defect also gets a cloud second opinion, and the cloud overrules the device where they disagree.
- **Cloud models that stall or run out.** A preview model timed out under load, and on the free tier a model can hit its daily limit mid-demo. Every cloud call now goes through a fallback chain with per-call timeouts. A model that is out for the day rests until its reset time, and the app says so in one plain sentence instead of an error dump.
- **Deciding who decides.** A model should not release an aircraft. Models observe, rules decide, and a model can only make a decision stricter.

### Accomplishments that we're proud of

- **A real on-device read on the live site.** In Chrome with Gemini Nano, the door-plug scan ran `ON_DEVICE` in 12.5 seconds and caught the missing bolt. The cloud gave its second opinion, and the cortex ran 9 real tool calls and called a ground stop.
- **The record-mismatch check**, which catches the gap between paperwork and hardware: the failure behind the incident that inspired this.
- **One SDK across four surfaces.** The web workbench is live. The Chrome extension extracted a real FAA directive on the device. The Android app on the emulator and the iPad app in the Simulator each completed a real scan through Firebase AI Logic and synced to Firestore.
- **A fail-safe design.** With no model, no network or no project, Torqra still redacts and applies the rules, and it never releases without visual proof.
- **A record you can trust.** Append-only Firestore rules plus a SHA-256 chain: the latest 100 records showed 29 of 29 chains intact.

### What we learned

Hybrid is not "on-device with a cloud fallback". It means giving each mode a job: the device for the constant, private, offline work; the cloud for second opinions, grounding and tool use. It also means knowing when not to trust the small model.

We also learned to measure instead of assume. On our laptop, Gemini Nano was slower than the cloud (a 12.5 s median on device against 2.7 s in the cloud). The case for on-device here is not speed. It is that the check keeps working with no signal and that sensitive frames never leave the hangar. So the app reports measured latency and never claims a speed it didn't see.

### What's next for Torqra: on-device AI inspection for aircraft fasteners

- **Real devices in a real hangar:** Gemini Nano through AICore on Android phones, and Apple's on-device model on Apple Intelligence hardware.
- **Torque from the tool:** Bluetooth torque-wrench integration, so the torque log comes from the wrench instead of typing.
- **Chained mobile records:** bring the SHA-256 chain to the native apps.
- **Fleet view:** dashboards across hangars and assemblies.
- **The path to certification:** today Torqra is a hackathon prototype, not yet certified for use on aircraft. Getting it approved for maintenance use is the step after that.

---

## Demo video script (3:00)

- **0:00 to 0:15. Hook.** The door-plug incident in one sentence. "The checklist said done. Nobody looked. Torqra looks."
- **0:15 to 0:55. Catch.** Open the workbench on the door plug. The progress bar: reading on this device, then the cloud second opinion. The decision is **Do not dispatch**, a record mismatch: UR-02 has no bolt and is signed off. Point at `ON_DEVICE` / `IN_CLOUD` and the measured latency on the findings.
- **0:55 to 1:25. Cortex.** The cloud cortex transcript: real tool calls sent back to the model, and the refused unlock request.
- **1:25 to 1:45. Live policy.** Raise the torque spec in Routing & policy; a bolt re-flags with no new model call. Flip the ITAR lock: everything is forced on device.
- **1:45 to 2:20. Release.** Install & torque all, rescan, Awaiting signatures. The first inspector signs with Google. The same account is refused as the second signer, and a second account signs. Open the report: the defect frame beside the release frame, chain verified.
- **2:20 to 2:45. Everywhere.** The Hangar board in a second window turning red when a bolt is pulled. The phone layout. The Chrome extension extracting the hardware checklist from a directive page, showing which route it took.
- **2:45 to 3:00. Close.** "Models observe. Rules decide. The checklist says it's done. Torqra checks."
