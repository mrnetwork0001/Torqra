# 🎯 VerbaHUD — Bi-Cameral Hybrid AI Live Call, Negotiation & Field Inspection HUD

**Built for the Google Firebase #BuildHybridAI 2026 Hackathon**  
**Targets:** $10,000 Grand Prize (Multi-Platform) • $3,000 Best Web/Chrome App • $3,000 Best Android App • $3,000 Best iOS App

---

## 1. Executive Summary & Value Proposition

Every existing "AI meeting assistant" or "field inspection copilot" operates **post-mortem** (summarizing after the call ends) or relies **100% on cloud streaming** (which breaks in offline dead zones, leaks confidential PII/HIPAA/trade-secret audio to external servers, costs $4–$10/hour in continuous API tokens, and adds 1.5–3s network roundtrip latency).

**VerbaHUD** introduces a **Bi-Cameral Hybrid AI Engine** built on the **Firebase AI Logic Hybrid Inference SDK (`firebase/ai`, Android `com.google.firebase:firebase-ai`, and iOS `FirebaseAI` with Apple Foundation Models)**:

1. **The Spinal Reflex (`InferenceMode.PREFER_ON_DEVICE` & `InferenceMode.ONLY_ON_DEVICE`) — Gemini Nano 4 & Apple Foundation Models**
   - Runs a continuous, delta-triggered sequential inference loop directly on the user's NPU/GPU at **$0.00 marginal token cost** and **0ms network overhead**.
   - Emits sub-350ms structured JSON tactical HUD pills (`Schema.object`) on every spoken utterance or field sensor window:
     - **Cognitive Biases & Negotiation Fallacies**: Detects anchoring traps, sunk-cost fallacies, evasive deflections, unbacked guarantees, and emotional shifts while the counterpart is still speaking.
     - **Offline Field Inspection Checklists**: Converts raw technician observations into structured JSON hazard cards in complete dead zones (offshore rigs, sub-basements, flights, disaster zones).
     - **Zero-Trust Privacy Guard (`InferenceMode.ONLY_ON_DEVICE`)**: Scrubs SSNs, credit cards, API keys, patient identifiers, and confidential pricing locally before any telemetry leaves the device.
2. **The Deep Cortex (`InferenceMode.PREFER_IN_CLOUD` & `InferenceMode.ONLY_IN_CLOUD`) — Cloud Gemini 2.5 Flash / 3.1 Flash Lite**
   - Triggered **only** when the On-Device Spinal Reflex outputs an `escalationScore` exceeding the live **Firebase Remote Config** threshold (`cortex_escalation_threshold`, default `0.72`).
   - Executes heavy multi-clause contract cross-referencing, regulatory statute verification, live Google Search-grounded claim fact-checking, and multimodal schematic inspection (`PREFER_IN_CLOUD` with automatic reverse fallback to on-device if Wi-Fi drops mid-call).

---

## 2. Full Firebase Stack Architecture

| Firebase Product | Role in VerbaHUD | Runtime Implementation |
| :--- | :--- | :--- |
| **Firebase AI Logic (`firebase/ai`)** | Unified Hybrid Inference SDK routing across `PREFER_ON_DEVICE`, `ONLY_ON_DEVICE`, `PREFER_IN_CLOUD`, and `ONLY_IN_CLOUD` with `Schema.object()` structured outputs and `generateContentStream`. | `lib/firebase-ai.ts`, `chrome-extension/background.js`, `mobile/android/.../VerbaHudEngine.kt`, `mobile/ios/.../VerbaHudHybridEngine.swift` |
| **Firebase App Check (`firebase/app-check`)** | Protects Cloud Gemini endpoints against quota abuse via `ReCaptchaEnterpriseProvider` with built-in Judge Debug Token support (`self.FIREBASE_APPCHECK_DEBUG_TOKEN`). | `lib/firebase.ts` |
| **Firebase Remote Config (`firebase/remote-config`)** | Dynamically tunes `cortex_escalation_threshold` (`0.72`), `reflex_window_tokens` (`256`), `strict_privacy_lock`, and `default_inference_mode` without redeploying. | `lib/firebase.ts` |
| **Cloud Firestore (`firebase/firestore`)** | Multi-platform real-time sync (`verbahud_sessions`, `reflex_telemetry`, `cortex_verifications`) with IndexedDB offline persistence across Web, Chrome Extension, Android, and iOS. | `lib/firebase.ts` |
| **Firebase Authentication (`firebase/auth`)** | Zero-friction Anonymous Auth + Google OAuth upgrade for judges and cross-device session linking. | `lib/firebase.ts` |

---

## 3. Multi-Platform Targets Included in This Repository

1. **Web Fighter-Jet HUD Studio (`/app`, `/components`, `/lib`)**: Next.js 14 application featuring live Web Speech microphone ingestion, real-time WebAudio FFT acoustic oscilloscope, interactive Bi-Cameral Telemetry Router, and 3 one-click live simulation scenarios for instant judge verification.
2. **Chrome Extension Overlay (`/chrome-extension`)**: Manifest V3 extension injecting the translucent VerbaHUD Bi-Cameral overlay onto Google Meet, Zoom Web, YouTube Live, and web portals with on-device Gemini Nano 4 + Firebase AI Logic integration.
3. **Android Native Companion (`/mobile/android`)**: Kotlin + Jetpack Compose implementation using `Firebase.ai(backend = GenerativeBackend.googleAI())` with `OnDeviceConfig(mode = InferenceMode.PREFER_ON_DEVICE)` for Gemini Nano 4 via Android AICore.
4. **iOS Native Companion (`/mobile/ios`)**: Swift + SwiftUI implementation using `FirebaseAI` with Apple Foundation Models on-device execution and Cloud Firestore real-time HUD synchronization.
