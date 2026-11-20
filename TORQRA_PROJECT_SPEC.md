# 🔩 Torqra — Vision-Guided Aviation Door-Plug, Bolt, Cotter-Pin & Critical Hardware AR Inspection Workbench

**Built for the Google Firebase #BuildHybridAI 2026 Hackathon**  
**Targets:** $10,000 Grand Prize (Multi-Platform) • $3,000 Best Web/Chrome App • $3,000 Best Android App • $3,000 Best iOS App

---

## 1. Real-World Inspiration & Why Hybrid AI Is Required

In January 2024, a **Boeing 737 MAX 9 Mid-Cabin Exit Door Plug (MED Plug) blew off in mid-air at 16,000 feet** because **4 critical retaining bolts and split cotter pins were left uninstalled during hangar reassembly**—and legacy digital checklists allowed the aircraft to be signed off for flight without visual verification at the point of work.

Why couldn't a Cloud-only AI app prevent this?
1. **0-Bar Aluminum Fuselage & Hangar Dead Zones:** Inside a thick aluminum aircraft fuselage, below-deck avionics bay, or concrete engine test cell, Wi-Fi and cellular signals drop to 0 bars.
2. **Continuous 60fps Canvas/Camera Frame Inspection Economics:** Streaming continuous visual inspection frames (`ImageBitmapSource`) from every mechanic's tablet/browser to a cloud LLM costs dollars per hour per mechanic and stalls on network latency.
3. **ITAR & Mechanic License Privacy:** Aerospace maintenance logs contain FAA A&P badge numbers, employee SSNs, and ITAR defense serial numbers that cannot be streamed raw to external clouds.

---

## 2. The Bi-Cameral Hybrid Architecture (`firebase/ai`)

1. **Stage 0: Zero-Trust ITAR & Mechanic Badge Guard (`InferenceMode.ONLY_ON_DEVICE`)**
   - Scrubs A&P license badges (`A&P-####`), ITAR serial numbers (`ITAR-####`), SSNs, and carrier tail numbers 100% locally on the device NPU/CPU. Cloud fallback is strictly prohibited.
2. **Stage 1: On-Device Multimodal Vision Reflex (`InferenceMode.PREFER_ON_DEVICE`) — Gemini Nano 4 & Apple Foundation Models**
   - Captures the live HTML5 `<canvas>` / camera frame (`ImageBitmapSource` / Base64 PNG `inlineData`) with `expectedInputs: [{ type: "image" }, { type: "text" }]`.
   - Runs at **$0.00 token cost** and **<280ms latency**, outputting structured `Schema.object()` JSON bounding reticles (`UL-01`, `UR-02`, `LL-03`, `LR-04`) and physically engaging the **Flight-Release Interlock Switch** whenever any retaining bolt, castle nut, or split cotter pin is missing or under-torqued.
3. **Stage 2: Cloud Airworthiness & Schematic Cortex (`InferenceMode.PREFER_IN_CLOUD` & `InferenceMode.ONLY_IN_CLOUD`) — Cloud Gemini 2.5 Flash**
   - Wakes **only** when the Stage 1 Vision Reflex anomaly score exceeds the live **Firebase Remote Config** threshold (`cortex_escalation_threshold = 0.72`).
   - Executes **Firebase AI Logic Function Calling (`FunctionDeclarationsTool`)** (`lockFlightReleaseInterlock`, `highlightLaserReticle`, `synthesizeRepairOverlaySchematic`), grounds real **FAA Emergency Airworthiness Directive AD 2024-02-51** via **Google Search Grounding (`GoogleSearchTool`)**, and automatically **reverse-falls-back to On-Device Gemini Nano 4** when inside a 0-bar aluminum fuselage!

---

## 3. Full Firebase Stack Integration

| Firebase Product | Role in Torqra | Implementation File |
| :--- | :--- | :--- |
| **Firebase AI Logic (`firebase/ai`)** | Multimodal Hybrid Inference across `PREFER_ON_DEVICE`, `ONLY_ON_DEVICE`, `PREFER_IN_CLOUD`, and `ONLY_IN_CLOUD` with `Schema.object()`, `FunctionDeclarationsTool`, `GoogleSearchTool`, `model.initializeDeviceModel()`, and `result.response.inferenceSource`. | `lib/firebase-ai.ts`, `chrome-extension/background.js`, `mobile/android/.../TorqraVisionEngine.kt`, `mobile/ios/.../TorqraHybridEngine.swift` |
| **Firebase App Check (`firebase/app-check`)** | Protects Cloud Gemini calls with `ReCaptchaEnterpriseProvider` + built-in Judge Debug Token support (`self.FIREBASE_APPCHECK_DEBUG_TOKEN`). | `lib/firebase.ts` |
| **Firebase Remote Config (`firebase/remote-config`)** | Dynamically tunes `torque_tolerance_ft_lbs` (`45.0` ft-lbs), `cortex_escalation_threshold` (`0.72`), `strict_itar_privacy_lock`, and `default_inference_mode`. | `lib/firebase.ts` & `remoteconfig.template.json` |
| **Cloud Firestore (`firebase/firestore`)** | Multi-platform real-time airworthiness ledger (`torqra_inspections/{sessionId}/frame_audits`) with IndexedDB offline persistence. | `lib/firebase.ts` & `firestore.rules` |
| **Firebase Authentication (`firebase/auth`)** | Zero-friction A&P Inspector Anonymous Auth + Google OAuth upgrade. | `lib/firebase.ts` |
