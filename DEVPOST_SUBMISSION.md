# 🏆 Devpost Submission Kit — Torqra (#BuildHybridAI 2026)

Use the sections below directly in the Devpost submission form at `https://firebasehybridaihackathon.devpost.com/`.

---

## 1. Project Name
**Torqra**

## 2. Tagline / Elevator Pitch (Max 140 chars)
Vision-Guided Aviation Door-Plug & Bolt AR Inspector: On-Device Gemini Nano 4 / Apple FM Vision Reflex + Cloud Gemini Airworthiness Cortex.

## 3. Platforms Selected
- **Web (Chrome)**: Gemini Nano 4 Multimodal via Firebase AI Logic (`firebase/ai`) + Manifest V3 Chrome Extension
- **Android**: Gemini Nano 4 via Firebase AI Logic (`com.google.firebase:firebase-ai`)
- **iOS**: Apple Foundation Models via Firebase AI Logic (`FirebaseAI`)

---

## 4. Full Project Description (Copy-Paste into Devpost)

### Inspiration
In January 2024, a **Boeing 737 MAX 9 Mid-Cabin Exit Door Plug (MED Plug) blew off in mid-air at 16,000 feet** because **four retaining bolts and split cotter pins were left off during hangar reassembly**—and legacy digital checklists allowed the aircraft to be signed off for flight without visual verification at the point of work.

We asked: *Why couldn't a Cloud-only AI app prevent this?*
1. **0-Bar Aluminum Fuselage Dead Zones:** Inside a shielded aluminum aircraft fuselage, below-deck avionics bay, or concrete engine test bunker, Wi-Fi drops to 0 bars.
2. **Continuous Visual Frame Inspection Costs:** Streaming continuous camera/canvas frames (`ImageBitmapSource`) to the cloud is slow, expensive, and risks leaking **ITAR defense serial numbers** and **FAA A&P mechanic license IDs**.
3. **Need for Cloud FAA Grounding on Anomaly Escalation:** When a mechanic spots an unfamiliar structural micro-fracture or non-standard fastener, they need live **FAA Airworthiness Directive (`AD 2024-02-51`) Google Search Grounding** and autonomous **Function Calling** to synthesize repair overlays.

### What It Does
**Torqra** is a Vision-Guided Aviation Door-Plug, Bolt, Cotter-Pin & Critical Hardware AR Inspection Workbench running across **Web, Chrome Extension, Android, and iOS**:

1. **Stage 0: Zero-Trust ITAR & Mechanic Badge Guard (`InferenceMode.ONLY_ON_DEVICE`)**
   - Scrubs FAA A&P license numbers (`A&P-####`), ITAR defense serials (`ITAR-####`), employee SSNs, and tail numbers 100% locally on the device NPU before any frame metadata can be logged or escalated.
2. **Stage 1: On-Device Multimodal Vision Reflex (`InferenceMode.PREFER_ON_DEVICE`)**
   - Captures the live HTML5 `<canvas>` hardware blueprint or live Webcam AR feed (`ImageBitmapSource` / PNG `inlineData`) and runs on **Gemini Nano 4** (Web/Android) and **Apple Foundation Models** (iOS) in `<280ms` at **$0.00 token cost**.
   - Snaps pulsing **AR Laser Target Reticles** onto missing retaining bolts (`UR-02`), unpinned castellated nuts (`LL-03`), torque deficits (`< 45.0 ft-lbs`), and fatigue cracks—and physically locks the **Flight-Release Interlock Switch** (`DO NOT DISPATCH`).
3. **Stage 2: Cloud Airworthiness & Schematic Cortex (`InferenceMode.PREFER_IN_CLOUD` & `InferenceMode.ONLY_IN_CLOUD`)**
   - Triggered only when the Stage 1 Vision Reflex anomaly score crosses the live **Firebase Remote Config** threshold (`cortex_escalation_threshold = 0.72`).
   - Executes autonomous **Firebase AI Logic Function Calls (`FunctionDeclarationsTool`)** (`lockFlightReleaseInterlock()`, `highlightLaserReticle()`, `synthesizeRepairOverlaySchematic()`), grounds **FAA Emergency Airworthiness Directive AD 2024-02-51** via **Google Search Grounding (`GoogleSearchTool`)**, and automatically **reverse-falls-back to On-Device Gemini Nano 4** when operating inside a 0-bar aluminum fuselage!

### How We Built It
We built Torqra using **Google Antigravity** with **Firebase Agent Skills**:
- **Firebase AI Logic (`firebase/ai`, Android `com.google.firebase:firebase-ai`, iOS `FirebaseAI`)**: Implements all 4 `InferenceMode` modes (`PREFER_ON_DEVICE`, `ONLY_ON_DEVICE`, `PREFER_IN_CLOUD`, `ONLY_IN_CLOUD`), multimodal image+text input (`expectedInputs: [{ type: "image" }, { type: "text" }]`), `Schema.object()` structured outputs, `FunctionDeclarationsTool`, `GoogleSearchTool`, `model.initializeDeviceModel()`, and `result.response.inferenceSource`.
- **Firebase App Check (`firebase/app-check`)**: Protects Cloud Gemini endpoints via `ReCaptchaEnterpriseProvider` with built-in Judge Debug Token support (`self.FIREBASE_APPCHECK_DEBUG_TOKEN`).
- **Firebase Remote Config (`firebase/remote-config`)**: Dynamically tunes `torque_tolerance_ft_lbs` (`45.0` ft-lbs), `cortex_escalation_threshold` (`0.72`), and `strict_itar_privacy_lock`.
- **Cloud Firestore (`firebase/firestore`)**: Syncs tamper-proof visual bolt audits across Web, Chrome Extension, Android, and iOS with `enableIndexedDbPersistence` for 0-bar hangar dead zones.
- **Firebase Authentication (`firebase/auth`)**: Seamless `signInAnonymously()` for zero-friction judge testing + Google OAuth upgrade.

---

## 5. 🎬 3-Minute YouTube Demo Video Script

- **0:00 – 0:25 | The Boeing 737 Door-Plug Hook:** *"In January 2024, a Boeing 737 door plug blew off at 16,000 feet because four retaining bolts were left off during hangar reassembly—and a digital checklist let the plane take off without visually verifying the physical bolts. Inside an aluminum aircraft fuselage, Wi-Fi drops to 0 bars. Meet Torqra: built on Firebase AI Logic Hybrid Inference."*
- **0:25 – 1:20 | Live Interactive Door-Plug Canvas Inspection (`PREFER_ON_DEVICE` & `ONLY_ON_DEVICE`):** Point to the interactive Boeing 737-9 MED Door Plug canvas. Show how `UR-02` is missing its retaining bolt and `LL-03` is under-torqued at `18.5 ft-lbs` without a split cotter pin. Highlight Stage 0 (`ONLY_ON_DEVICE`) scrubbing mechanic badge `A&P-449182` and `ITAR-994810` locally, while Stage 1 (`PREFER_ON_DEVICE` on Gemini Nano 4) inspects the `<canvas>` bitmap in `134ms` at `$0.00` cost, snaps pulsing red AR laser reticles onto `UR-02`, and locks the **Flight-Release Interlock**.
- **1:20 – 2:10 | Cloud Airworthiness Function Calling, Search Grounding & 0-Bar Fuselage Reverse Fallback:** Show Stage 2 (`PREFER_IN_CLOUD`) executing autonomous `firebase/ai` Function Calls (`lockFlightReleaseInterlock()`, `synthesizeRepairOverlaySchematic()`) and grounding **FAA AD 2024-02-51** via Google Search. Then toggle **"Simulate 0-Bar Aluminum Fuselage (Offline)"** and click **"Install & Torque All Fasteners (45 ft-lbs + Pins)"**—watching the bolts, castle nuts, and green split cotter pins render on the canvas, verified 100% on-device to unlock the emerald **AIRWORTHY VERIFIED** flight release!
- **2:10 – 2:55 | Live Remote Config Torque Slider & Multi-Platform Proof (Web + Chrome Ext + Android + iOS):** Drag the Firebase Remote Config `torque_tolerance_ft_lbs` slider to `55 ft-lbs` to watch the bolts dynamically re-flag, then show the Chrome Extension MV3 overlay, Android Kotlin (`com.google.firebase:firebase-ai`), and iOS Swift (`FirebaseAI` + Apple Foundation Models) code tabs and Cloud Firestore ledger.
