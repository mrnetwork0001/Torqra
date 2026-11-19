# 🏆 Devpost Submission Kit — VerbaHUD (#BuildHybridAI 2026)

Use the sections below directly in the Devpost submission form at `https://firebasehybridaihackathon.devpost.com/`.

---

## 1. Project Name
**VerbaHUD**

## 2. Tagline / Elevator Pitch (Max 140 chars)
Bi-Cameral Hybrid AI HUD for live calls & field inspections: On-Device Spinal Reflex (Gemini Nano 4 / Apple FM) + Cloud Gemini Deep Cortex.

## 3. Platforms Selected
- **Web (Chrome)**: Gemini Nano 4 via Firebase AI Logic (`firebase/ai`) + Manifest V3 Chrome Extension
- **Android**: Gemini Nano 4 via Firebase AI Logic (`com.google.firebase:firebase-ai`)
- **iOS**: Apple Foundation Models via Firebase AI Logic (`FirebaseAI`)

---

## 4. Full Project Description (Copy-Paste into Devpost)

### Inspiration
Every existing AI meeting assistant or field inspection copilot operates **post-mortem** (summarizing after the call ends) or relies **100% on cloud streaming**. Streaming every 2-second speech phrase, acoustic telemetry window, or confidential patient/contract utterance to a cloud LLM costs **$4–$10/hour in API tokens**, hits rate limits, adds **1.5–3s network latency**, fails completely in **dead zones** (offshore rigs, sub-basements, ambulances), and leaks raw **PII / HIPAA / trade-secret** data before redaction.

Conversely, on-device ~3B models (**Gemini Nano 4** and **Apple Foundation Models**) are sub-second, private, and $0 to run, but cannot fact-check live vendor uptime claims against Google Search or cross-reference 500-page engineering and medical standards.

We realized that **Hybrid AI isn't just a passive offline fallback—it enables a Bi-Cameral AI Brain ("Spinal Reflex vs. Deep Cortex")** that is physically and economically impossible with cloud-only or local-only AI.

### What It Does
**VerbaHUD** is a real-time Fighter-Jet Heads-Up Display for high-stakes enterprise negotiations, dead-zone industrial field inspections, and zero-leakage paramedic clinical triage across **Web, Chrome Extension, Android, and iOS**:

1. **Stage 0: Zero-Trust Privacy Guard (`InferenceMode.ONLY_ON_DEVICE`)**
   - Scrubs SSNs, patient MRNs, credit cards, wire routing numbers, and API secrets 100% locally on the device NPU/CPU before any telemetry can be logged or escalated. Cloud fallback is strictly prohibited in this mode.
2. **Stage 1: The On-Device Spinal Reflex (`InferenceMode.PREFER_ON_DEVICE`)**
   - Runs a delta-triggered sequential inference loop on **Gemini Nano 4** (Web & Android) and **Apple Foundation Models** (iOS) at **$0.00 marginal cost** and **<350ms latency**.
   - Outputs strongly typed `Schema.object()` JSON HUD pills classifying price anchoring traps, post-signature deflections, 4.2kHz bearing harmonic faults, acute clinical red flags, and an `escalationScore` (`0.00–1.00`).
3. **Stage 2: The Cloud Deep Cortex (`InferenceMode.PREFER_IN_CLOUD` & `InferenceMode.ONLY_IN_CLOUD`)**
   - Wakes **only** when the Spinal Reflex `escalationScore` crosses the live **Firebase Remote Config** threshold (`cortex_escalation_threshold = 0.72`).
   - Uses **Cloud Gemini 2.5 Flash** with **Google Search Grounding** to verify vendor SLA claims, benchmark enterprise seat pricing, cross-reference ISO-10816 bearing failure protocols, and generate word-for-word operator counter-scripts.
   - **Reverse Offline Fallback**: Because Stage 2 uses `InferenceMode.PREFER_IN_CLOUD`, if Wi-Fi drops mid-call or in an offshore dead zone, Firebase AI Logic automatically reverse-falls-back to On-Device execution without crashing!

### How We Built It (Firebase AI Logic & Ecosystem Integration)
We built VerbaHUD using **Google Antigravity** with **Firebase Agent Skills**:
- **Firebase AI Logic (`firebase/ai`, Android `com.google.firebase:firebase-ai`, iOS `FirebaseAI`)**:
  - Uses `getAI(app, { backend: new GoogleAIBackend() })` and `getGenerativeModel()` across all 4 `InferenceMode` modes (`PREFER_ON_DEVICE`, `ONLY_ON_DEVICE`, `PREFER_IN_CLOUD`, `ONLY_IN_CLOUD`).
  - Invokes `model.initializeDeviceModel(onProgress)` for one-click Chrome Gemini Nano 4 provisioning and reads `result.response.inferenceSource` (`ON_DEVICE` vs `IN_CLOUD`) on every call to drive real-time cost-savings and latency meters.
- **Firebase App Check (`firebase/app-check`)**: Protects Cloud Gemini calls with `ReCaptchaEnterpriseProvider` and built-in Judge Debug Token support (`self.FIREBASE_APPCHECK_DEBUG_TOKEN`).
- **Firebase Remote Config (`firebase/remote-config`)**: Dynamically tunes `cortex_escalation_threshold`, `reflex_window_tokens`, `strict_privacy_lock`, and `default_inference_mode` live without redeploying.
- **Cloud Firestore (`firebase/firestore`)**: Synchronizes scrubbed Spinal Reflex pills and Deep Cortex checklists across Web, Chrome Extension, Android, and iOS with `enableIndexedDbPersistence` for dead-zone field operations.
- **Firebase Authentication (`firebase/auth`)**: Seamless `signInAnonymously()` for zero-friction judge testing + Google OAuth session linking.

---

## 5. 🎬 3-Minute YouTube Demo Video Script

- **0:00 – 0:25 | The Hook & Why Cloud-Only AI Fails Live Calls:** Show the VerbaHUD Fighter-Jet UI. Explain why streaming continuous 2-second call/sensor loops to the cloud burns quota, leaks PII, and breaks offline—and introduce the **Bi-Cameral "Spinal Reflex (On-Device) vs. Deep Cortex (Cloud)"** engine powered by **Firebase AI Logic**.
- **0:25 – 1:15 | Live Demo 1: Enterprise Cloud MSA Negotiation & Zero-Trust PII Scrubbing:** Click **Auto-Stream** on the Enterprise Negotiation scenario. Point out how `InferenceMode.ONLY_ON_DEVICE` scrubs account numbers, routing numbers, and API keys locally before Stage 1 (`InferenceMode.PREFER_ON_DEVICE` on Gemini Nano 4) flags the *Post-Signature Deflection Trap* in `142ms` at `$0.00` cost without waking the cloud. Then watch the vendor's *"99.999% uptime"* claim score `0.91 >= 0.72` (Firebase Remote Config threshold) and automatically wake the **Cloud Deep Cortex** (`InferenceMode.PREFER_IN_CLOUD` + Google Search Grounding) to expose the vendor's actual `99.84%` trailing uptime and provide a word-for-word counter-script.
- **1:15 – 2:05 | Live Demo 2: Dead-Zone Offshore Turbine Acoustic Inspection & Reverse Offline Fallback:** Switch to the *Offshore Turbine Inspection* scenario. Show the 4.2kHz harmonic spike on the live Acoustic FFT Oscilloscope. Toggle **"Simulate Dead-Zone Offline"** in the header and step the next utterance—demonstrating how `InferenceMode.PREFER_IN_CLOUD` automatically reverse-falls-back to On-Device Gemini Nano 4 to deliver the ISO-10816 bearing isolation checklist while queuing telemetry in **Cloud Firestore's IndexedDB offline cache**.
- **2:05 – 2:55 | Multi-Platform Proof (Web + Chrome Extension MV3 + Android Kotlin + iOS Swift) & Code Walkthrough:** Open the Multi-Platform Inspector at the bottom of the HUD and show the Chrome Extension overlay, Android `com.google.firebase:firebase-ai` (`OnDeviceConfig(mode = InferenceMode.PREFER_ON_DEVICE)`), and iOS `FirebaseAI` (`Apple Foundation Models`) syncing via Cloud Firestore.
