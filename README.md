# Torqra: the checklist says it's done. Torqra checks.

[![License: Apache 2.0](https://img.shields.io/badge/License-Apache_2.0-blue.svg)](./LICENSE)

Torqra uses a camera to confirm that critical aircraft fasteners (bolts, castellated nuts, cotter pins) are physically installed before a release is signed. It runs on the device first with **Firebase AI Logic hybrid inference** and calls the cloud only on a defect or a doubt.

Built for the Google Firebase **#BuildHybridAI 2026** hackathon.

- **Live app:** https://torqra-zmsxc.web.app (workbench: https://torqra-zmsxc.web.app/workbench)
- **Demo video:** _link added at submission_
- **Platforms:** Web (Chrome), Chrome extension, Android, iOS / iPadOS

> **Demo software.** Part numbers, torque values and directive paragraph references in the app are illustrative, and two of the three assemblies use clearly fictional directive numbers. Do not use Torqra on a real aircraft.

---

## For judges: test it in five minutes

The hosted app is connected to a live Firebase project with App Check (reCAPTCHA Enterprise) enforced on Firebase AI Logic. Use desktop Chrome.

1. Open https://torqra-zmsxc.web.app/workbench. The door-plug assembly scans straight away. The decision strip shows **Do not dispatch**: UR-02 has no bolt and LL-03 no cotter pin, while the checklist says both are signed off. That gap between paperwork and hardware is a **record mismatch**.
2. Watch the progress bar. With Gemini Nano in your Chrome, step 1 reads on this device. A defect then sends the same frame to the cloud for a second opinion, and the cloud overrules Nano where they disagree. Without Nano, the read runs in the cloud. Each finding shows where it ran (`inferenceSource`), the model and the measured latency.
3. The **cortex** panel opens for the defect: real function calls (spec lookup, interlock lock, reticle highlight, repair overlay) sent back to the model, and a refused request to unlock.
4. Click **Install & torque all**. The next scan clears every fastener and the decision becomes **Awaiting signatures**.
5. Click **Sign release** and sign in with Google. A second, different Google account must sign too; the same account is refused. Then open **Report** for the printable record with both frames, the findings, where each call ran and the SHA-256 chain check.
6. Optional: open **Board** in a second tab, then on the workbench select a fastener, press **Bolt in (pull it)**, and watch the board turn red within a second. On a phone, the app switches to a five-tab layout (Today, Inspect, Board, Records, More).

To see on-device inference, enable Chrome's built-in model (Prompt API with multimodal input, see [Firebase's hybrid setup](https://firebase.google.com/docs/ai-logic/hybrid)) and click **Download Gemini Nano** in the workbench.

## Why

On 5 January 2024 a door plug separated from a Boeing 737-9 climbing through about 14,830 ft. Investigators found that the four bolts meant to hold it in place were missing (NTSB investigation DCA24MA063).

Paperwork records what someone said was done; only looking confirms the hardware. A cloud-only checker fails here for three reasons:

1. **No signal where the work happens.** Fuselages, avionics bays and engine cells are radio dead zones.
2. **Continuous checking is expensive in the cloud.** Checking every frame should cost nothing and add no network latency.
3. **Frames and notes are sensitive.** Badge numbers, tail numbers and export-controlled serials sit next to the hardware.

## How Firebase AI Logic is used

Everything AI goes through `firebase/ai` (web, extension), `firebase-ai` + `firebase-ai-ondevice` (Android) or `FirebaseAILogic` (iOS). Each `InferenceMode` has a job:

| `InferenceMode` | Used for | Where |
| --- | --- | --- |
| `PREFER_ON_DEVICE` | Every frame: Gemini Nano with a JSON Schema `responseConstraint`; the cloud model with the matching `responseSchema` when Nano is missing | `lib/firebase-ai.ts` `callVision` |
| `ONLY_ON_DEVICE` | ITAR lock (Remote Config), offline, or no Firebase project. Nothing leaves the device | `lib/firebase-ai.ts`, extension's On-device only switch |
| `ONLY_IN_CLOUD` | Second opinion on a defect or a doubt (the cloud is referee), auto-locate (`box_2d` detection), Google Search grounding | `runOnDeviceVisionReflex`, `locateFasteners`, `runCloudAirworthinessCortex` |
| `PREFER_IN_CLOUD` | The cortex: a `functionCalls()` to `functionResponse` chat loop, falling back to the device when the connection drops | `runCloudAirworthinessCortex` |

Also used: `initializeDeviceModel()` for the Nano download, multimodal image and text input, `inferenceSource` on every result, and a cloud model fallback chain (`withCloudModelFallback`) that rests a model for ten minutes when it times out or is overloaded.

**Other Firebase products**

- **App Check:** reCAPTCHA Enterprise on the web (enforced for AI Logic), a debug-token exchange in the extension, Play Integrity on Android, DeviceCheck on iOS, and debug providers in development builds.
- **Remote Config:** torque tolerance, escalation threshold, minimum vision confidence, ITAR lock, inference mode and cloud model, all changeable live.
- **Cloud Firestore:** an offline-first, append-only, hash-chained audit ledger. Rules forbid edits and deletes, require the writer's uid, and refuse anonymous release signatures.
- **Authentication:** anonymous to inspect, Google to sign a release.
- **Hosting:** the static web build. Optional: Cloud Messaging through a Cloud Function for lead-inspector push (needs the Blaze plan).

## How a scan works

```
 camera frame / simulated frame + mechanic note
            │
 Stage 0  REDACT     on device, deterministic regex (badges, SSNs, tail numbers, ITAR serials, keys)
            │
 Stage 1  LOOK       Gemini Nano on device (PREFER_ON_DEVICE): per-fastener JSON
            │        { boltPresent, cotterPinPresent, crackVisible, confidence, observation }
            │        The prompt contains NO record data, so the model can't echo the paperwork.
            │        A defect or a doubt → ONLY_IN_CLOUD second opinion on the same frame;
            │        the cloud overrules the device where they disagree.
            │
 RULES    DECIDE     deterministic, unit-tested (lib/inspection-core.ts)
            │        • worse of {camera, records} wins; torque comes from the wrench log
            │        • checklist signed off + camera sees no bolt  →  RECORD MISMATCH
            │        • no confident visual check of every fastener →  no release
            │
 Stage 2  ESCALATE   only if escalation score ≥ Remote Config threshold
                     • Google Search grounding for the directive (cloud-only tool)
                     • PREFER_IN_CLOUD function-calling loop: lookupFastenerSpec,
                       lockFlightReleaseInterlock, highlightLaserReticle, synthesizeRepairOverlaySchematic;
                       the app runs each and sends the result back
                     • the app refuses any model request to UNLOCK while rules find a defect
                     • offline → the SDK falls back to the on-device model; no model → rule-based steps
```

Changing a record (torque log, checklist sign-off, the Remote Config torque spec) re-applies the rules to the last findings instantly, without a new model call.

### Around the pipeline

- **Scan progress.** A staged bar shows reading on this device, then the cloud second opinion, with seconds elapsed against this session's median latency, and says when a change is queued for the next read.
- **Auto-locate (camera).** One `ONLY_IN_CLOUD` object-detection call finds each fastener and moves the guides onto the real hardware. Every frame after that is checked on device.
- **Two-person release.** As with a Required Inspection Item, passing the rules isn't release: two *different* named inspectors must sign. With a Firebase project, only Google-signed-in inspectors can sign, and Firestore rules enforce it. Any change to hardware or records voids both signatures.
- **Tamper-evident record chain.** Every ledger record stores the SHA-256 of the frame and of the previous record. The workbench, the report and the Hangar board re-verify the chain; an edited, deleted or reordered record is pinpointed. (Web records only; mobile clients write unchained records.)
- **Hybrid proof panel.** This session's measured numbers only: share of on-device answers, median and p90 on-device vs cloud latency, cloud calls avoided, and frames that never left the device.
- **Hangar board** (`/board`). Every assembly from every device, live, through a Firestore collection-group query, with in-browser alerts for lead inspectors on any record mismatch.
- **Inspection report.** A printable record: the frame the model saw with its SHA-256, the defect frame beside the release frame, per-fastener findings, where each call ran, cortex tool calls and sources, the chain check, and both signatures.
- **Hands-free.** Spoken results and voice commands ("scan", "status", "locate", "stop listening"), using on-device speech recognition when Chrome offers it; never cloud audio under the ITAR lock.
- **Phone layout.** Below 900px: a bottom bar (Today, Inspect, Board, Records, More), a Today screen that leads with the one thing to do, and dialogs as bottom sheets.
- **Printable test panel** (`/panel-template`): a true-scale drilling template for a demo prop.

### Safety design

- **Models observe, rules decide.** The release decision is code with tests, not a model output.
- **No visual proof, no release.** No model, or low confidence, and the interlock stays locked.
- **AI can lock, never unlock.** Unlock tool calls are refused while any rule still finds a defect.
- **Append-only, tamper-evident ledger.** Firestore rules forbid edits and deletes.
- **Two people release, not one.** The same person can't sign twice.

## Platforms

| Platform | What it does | Status |
| --- | --- | --- |
| **Web (Chrome)** `app/`, `lib/` | The full workbench: simulated assemblies or a webcam on real hardware, board, records, report | Live at https://torqra-zmsxc.web.app; tested end to end against the real Firebase project |
| **Chrome extension** `chrome-extension/` | Select text on an airworthiness directive page and get the hardware checklist. Firebase AI Logic `PREFER_ON_DEVICE` (or `ONLY_ON_DEVICE` with the switch), identifiers redacted first | Built and tested in Chrome: on-device path, and cloud fallback through App Check |
| **Android** `mobile/android/` | Compose + CameraX, Gemini Nano through AICore with cloud fallback, the same rules in Kotlin | Runs on the Android emulator (API 35, Pixel Tablet). A real scan of the bundled sample frame through Firebase AI Logic (`PREFER_ON_DEVICE`, App Check debug token) answered `IN_CLOUD` with `gemini-3.5-flash-lite` in 4.7 s and synced to Firestore. On-device Gemini Nano needs an AICore phone and is untested. Not yet run on a physical phone |
| **iOS / iPadOS** `mobile/ios/` | SwiftUI + AVFoundation. Apple Foundation Models on device for text, Gemini in the cloud for vision (Apple's on-device model can't read images), the same rules in Swift | Runs in the iOS 27.2 Simulator (iPad Pro 11-inch). A real scan of the bundled sample frame: vision answered `IN_CLOUD` (`gemini-3-flash-preview` on the first run, `gemini-3.5-flash-lite` on the second, 2.8 s). The explanation tried Apple's on-device model first; the simulator has no model assets, so the `HybridModel` fell back to Gemini (`IN_CLOUD`). On-device Foundation Models need an Apple Intelligence device and are untested. Not yet run on a physical device |

## What's in the repo

| Path | Contents |
| --- | --- |
| `app/page.tsx` | Landing page |
| `app/(app)/workbench/` | Inspect: simulated assemblies and live camera inspection |
| `app/(app)/board/`, `records/`, `setup/` | Hangar board, the audit trail with chain verification, routing & policy |
| `app/(app)/today/`, `more/` | Phone-only screens |
| `components/` | App shell, workbench cards, dialogs, report, landing sections, design primitives |
| `lib/inspection-core.ts` | Pure rules: fusion, interlock, escalation, parsers, redaction, tool guard, model chain |
| `lib/firebase-ai.ts` | Hybrid vision, cloud second opinion, auto-locate, grounding, function-calling cortex |
| `lib/firebase.ts` | App Check, Remote Config, offline-first Firestore ledger, Auth |
| `chrome-extension/` | MV3 extension; source in `src/`, bundled by `scripts/build-extension.mjs` |
| `mobile/android/`, `mobile/ios/` | Native apps, each with its own README |
| `functions/` | Optional Cloud Function for lead-inspector push (Blaze plan) |
| `tests/` | Node tests for the rules, parsers, model chain and project config |

## Run it

```bash
npm install
npm run dev        # http://localhost:3000 (landing), then /workbench
npm test           # all tests (Node 23+)
```

**Without any setup**, the workbench runs, redacts and applies the rules, but nothing can *see* the fasteners, so the interlock stays locked. That is the intended fail-safe. For real vision, use either or both:

### A. On device: Chrome with Gemini Nano
Follow Firebase's [hybrid inference for web](https://firebase.google.com/docs/ai-logic/hybrid) setup for Chrome's built-in model, then click **Download Gemini Nano** in the workbench. With no Firebase project, Torqra runs on device only.

### B. Cloud: a Firebase project
1. Create a Firebase project and enable **Firebase AI Logic** with the Gemini Developer API.
2. Add a web app and copy its config into `.env.local` (see `.env.local.example`) or into **Connect Firebase** in the app.
3. Enable **Authentication**: Anonymous and Google.
4. Create a **Firestore** database, then deploy rules and Remote Config: `npx firebase deploy --only firestore,remoteconfig`
5. **App Check:** register the web app with reCAPTCHA Enterprise and set `NEXT_PUBLIC_RECAPTCHA_ENTERPRISE_KEY`. For local development, put a registered debug token in `.env.development.local` as `NEXT_PUBLIC_APPCHECK_DEBUG_TOKEN`. Production builds never include it.

### Deploy to Firebase Hosting
```bash
npx firebase login
cp .firebaserc.example .firebaserc      # put your project id in it
npm run deploy                          # build + Hosting + Firestore rules + Remote Config
```

### Chrome extension
```bash
npm run build:extension                 # bundles chrome-extension/src into chrome-extension/dist
```
Then open `chrome://extensions`, turn on Developer mode, **Load unpacked**, and pick `chrome-extension/`. The build reads the same `.env.local`; with a debug token in `.env.development.local` the cloud fallback works (a service worker can't run reCAPTCHA). Without a Firebase config the extension runs on device only. `dist/` is git-ignored because a local build can contain the debug token.

### Android and iOS
See [mobile/android/README.md](mobile/android/README.md) and [mobile/ios/README.md](mobile/ios/README.md). Both need your own Firebase app config file and an App Check debug token registered for the device.

### Inspect real hardware
Print the template at `/panel-template`, mount it on board and fit bolts (some with cotter pins). Open the workbench, switch the source to **Camera**, press **Auto-locate** (or line each bolt up with a dashed circle), and scan. Pull a bolt while the checklist still says "signed off" to see the record-mismatch lock.

## How it was built

Built with [Claude Code](https://claude.com/claude-code), using the Firebase CLI and the Firebase JS, Android and Apple SDKs. Every AI call in the product runs on Firebase AI Logic.

## License

Apache 2.0, see [LICENSE](./LICENSE).
