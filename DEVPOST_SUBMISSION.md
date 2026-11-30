# Devpost submission kit: Torqra (#BuildHybridAI 2026)

Paste each section into the matching Devpost field.

- **Live app:** https://torqra-zmsxc.web.app
- **Repository:** https://github.com/mrnetwork0001/Torqra
- **Video:** YouTube, public, at most 3 minutes, in English

---

## Project name
Torqra

## Tagline
The checklist says it's done. Torqra checks: camera verification of aircraft fasteners, on the device first, the cloud only on a defect or a doubt.

## Platform category
**Web (Chrome)**, the primary platform: the hosted workbench and the Chrome extension both run on Firebase AI Logic hybrid inference with Gemini Nano. The same product is also built for **Android** (Gemini Nano through AICore) and **iOS / iPadOS** (Apple Foundation Models), on the same SDK family.

---

## Description

### Inspiration
On 5 January 2024 a door plug separated from a Boeing 737-9 climbing through about 14,830 ft. Investigators found that the four bolts meant to hold it in place were missing. The paperwork said the job was done, and nothing forced anyone to look.

Torqra checks the hardware itself, where this work happens: inside fuselages and avionics bays with no signal, with badge numbers and export-controlled serials everywhere. That makes it a hybrid problem. The constant checking has to run on the device; only the hard questions should go to the cloud.

### What it does
A mechanic points a camera at an assembly, or uses a simulated one in the web workbench. For every frame:

1. **Redact (on device).** Badge numbers, SSNs, tail numbers and ITAR serials are removed from the mechanic's note before any model sees it.
2. **Look (on device).** Through Firebase AI Logic `PREFER_ON_DEVICE`, Gemini Nano reports for each fastener whether the bolt and cotter pin are present, whether a crack is visible, and how confident it is. The prompt contains no record data, so the model can't just agree with the paperwork.
3. **Second opinion (cloud, only on a defect or a doubt).** Any defect, a low-confidence answer or a missing fastener sends the same frame to Gemini in the cloud (`ONLY_IN_CLOUD`). Where the two disagree, the cloud is the referee. A small on-device model can contradict itself, and a grounding decision shouldn't rest on that.
4. **Decide (rules, not models).** Deterministic, unit-tested code fuses the camera's findings with the checklist and the torque log, and the worse answer wins. If the checklist says "done" but the camera sees an empty hole, Torqra raises a **record mismatch**, the exact failure in the door-plug incident. With no confident visual check of every fastener, there is no release.
5. **Escalate.** A defect past the Remote Config threshold starts the cloud cortex: Google Search grounding for the directive, then a function-calling loop that looks up specs, locks the release interlock, highlights fasteners and draws repair overlays. The app refuses any model request to *unlock*.

Every scan shows where inference ran (`inferenceSource`), the model and the measured latency, and a staged progress bar shows each step as it happens.

Around that pipeline:
- **Two-person release.** As with a Required Inspection Item, passing the rules isn't release. Two different Google-signed-in inspectors must sign. Firestore rules refuse anonymous signatures, and any change voids both.
- **Tamper-evident record.** Every ledger record stores the SHA-256 of its frame and of the previous record. The app re-verifies the chain and points at the exact record that was edited, deleted or reordered.
- **Hangar board.** Every assembly from every device, live. A scan in the bay turns the lead's board red within a second, with an alert.
- **Hybrid proof panel.** On-device vs cloud latency, cloud calls avoided and frames that never left the device, all measured in the session, never estimated.
- **Inspection report.** A printable record: the frame the model saw, the defect frame beside the release frame, the findings, where each call ran, the chain check and both signatures.
- **Chrome extension.** Select text on an airworthiness directive page and get the hardware checklist, through the same hybrid SDK: Nano first, the cloud as fallback, or on-device only for ITAR text.
- **Phones.** A five-tab layout (Today, Inspect, Board, Records, More). Native Android and iOS apps run the same rules.
- **Hands-free.** Spoken results and voice commands for gloved hands, with no cloud audio under the ITAR lock.
- **Printable test panel.** A true-scale template, so anyone can build a demo prop and watch a missing bolt get caught.

### How we built it
- **Firebase AI Logic** is the only AI layer, and each `InferenceMode` has a job:
  - `PREFER_ON_DEVICE` for every frame. Gemini Nano gets a JSON Schema `responseConstraint`, and the cloud model gets the matching `responseSchema`, so both return the same shape.
  - `ONLY_ON_DEVICE` under the ITAR lock, offline, or with no Firebase project.
  - `ONLY_IN_CLOUD` for the second opinion, for auto-locate (`box_2d` object detection that moves the guides onto real bolts) and for Search grounding.
  - `PREFER_IN_CLOUD` for the cortex's `functionCalls()` to `functionResponse` loop.
  - Also: multimodal image and text input, `initializeDeviceModel()` for the Nano download, and a cloud model fallback chain that rests a model for ten minutes when it times out or is overloaded.
- **App Check:** reCAPTCHA Enterprise, enforced on AI Logic for the hosted app; a debug-token exchange in the extension's service worker; Play Integrity on Android; DeviceCheck on iOS.
- **Remote Config:** torque tolerance, escalation threshold, minimum vision confidence, ITAR lock, inference mode and cloud model, all live.
- **Cloud Firestore:** an offline-first, append-only, hash-chained ledger. Security rules forbid edits and deletes.
- **Authentication:** anonymous to inspect, Google to sign. **Hosting** for the web app.
- **Stack:** Next.js and TypeScript (web), a Manifest V3 extension bundled with esbuild, Kotlin with Compose and CameraX (Android), SwiftUI with AVFoundation (iOS). The release rules are one design ported to TypeScript, Kotlin and Swift.
- Built with Claude Code.

### Challenges
- **Keeping the model honest.** Our first canvas coloured missing bolts red, so a model could "see" the answer. We redrew the frame so an empty hole is just an empty hole, and took every record value out of the prompt.
- **A small model that contradicts itself.** In testing, Gemini Nano said "bolt present, 95% sure" while flagging every pin as missing. Escalating only on low confidence never caught it. Now any reported defect also gets a cloud second opinion, and the cloud overrules the device where they disagree.
- **Cloud models that stall.** A preview model timed out under load. Every cloud call now goes through a fallback chain with per-call timeouts, and a slow grounding call can't bench the model that vision uses.
- **Deciding who decides.** A model shouldn't release an aircraft. Models observe, rules decide, and a model can only make things stricter.

### Accomplishments
- A fail-safe pipeline that still works offline and with no project configured.
- The record-mismatch check, which catches the gap between paperwork and hardware.
- One hybrid SDK across four surfaces: the web workbench, the Chrome extension, Android and iOS.
- Tests for the release rules, parsers, redaction, the tool guard, the model fallback chain, the cloud-referee merge and project configuration. End-to-end browser runs against the real Firebase project, with App Check enforced.

### What we learned
Hybrid isn't "on-device with a cloud fallback". It means giving each mode a job: on-device for the constant, cheap, private work; the cloud for second opinions, grounding and tool use. And knowing when not to trust the small model.

### What's next
Torque-wrench Bluetooth integration, so the torque log comes from the tool instead of typing. Running the native apps on AICore and Apple Intelligence devices in a real hangar. Fleet dashboards across hangars.

### Status, honestly
The web app is live and tested end to end. The Chrome extension is built and tested on both routes. The Android app runs on the Android emulator (API 35): a real scan of a bundled sample frame went through Firebase AI Logic with App Check, answered `IN_CLOUD` on `gemini-3.5-flash-lite` in 4.7 s, and synced to Firestore. On-device Gemini Nano needs an AICore phone and is untested. The iOS app runs in the iOS 27.2 Simulator: the same kind of scan read the frame `IN_CLOUD` (`gemini-3-flash-preview`, then `gemini-3.5-flash-lite` once that model's free-tier daily quota ran out); the explanation tried Apple's on-device model first and fell back to Gemini, because the simulator has no model assets. Neither app has run on a physical phone or tablet yet, and the simulators have no real camera, so the scans used a clearly labelled sample frame, not live camera input.

---

## Demo video script (3:00)

- **0:00 to 0:15. Hook.** The door-plug incident in one sentence. "The checklist said done. Nobody looked. Torqra looks."
- **0:15 to 0:55. Catch.** Open the workbench on the door plug. The progress bar: reading on this device, then the cloud second opinion. The decision is **Do not dispatch**, a record mismatch: UR-02 has no bolt and is signed off. Point at `ON_DEVICE` / `IN_CLOUD` and the measured latency on the findings.
- **0:55 to 1:25. Cortex.** The cloud cortex transcript: real tool calls sent back to the model, and the refused unlock request.
- **1:25 to 1:45. Live policy.** Raise the torque spec in Routing & policy; a bolt re-flags with no new model call. Flip the ITAR lock: everything is forced on device.
- **1:45 to 2:20. Release.** Install & torque all, rescan, Awaiting signatures. The first inspector signs with Google. The same account is refused as the second signer, and a second account signs. Open the report: the defect frame beside the release frame, chain verified.
- **2:20 to 2:45. Everywhere.** The Hangar board in a second window turning red when a bolt is pulled. The phone layout. The Chrome extension extracting the hardware checklist from a directive page, showing which route it took.
- **2:45 to 3:00. Close.** "Models observe. Rules decide. The checklist says it's done. Torqra checks."
