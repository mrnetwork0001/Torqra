# 🎯 VerbaHUD — Bi-Cameral Hybrid AI Live Call, Negotiation & Field Inspection HUD

[![License: Apache 2.0](https://img.shields.io/badge/License-Apache_2.0-emerald.svg)](./LICENSE)
[![Firebase AI Logic](https://img.shields.io/badge/Firebase_AI_Logic-firebase%2Fai_Hybrid_SDK-sky.svg)](https://firebase.google.com/docs/ai-logic/hybrid)
[![Platforms](https://img.shields.io/badge/Platforms-Web_%7C_Chrome_Ext_%7C_Android_Nano_4_%7C_iOS_Apple_FM-purple.svg)](#multi-platform-architecture)

**Built for the Google Firebase [#BuildHybridAI 2026](https://firebasehybridaihackathon.devpost.com/) Hackathon**  
*A Bi-Cameral Hybrid AI Heads-Up Display combining a sub-350ms, $0-cost **On-Device Spinal Reflex** (`Gemini Nano 4` & `Apple Foundation Models`) with an escalated **Cloud Deep Cortex** (`Cloud Gemini 2.5 Flash` + `Google Search Grounding`), governed live by **Firebase Remote Config**, protected by **Firebase App Check**, and synchronized across **Web, Chrome Extension, Android, and iOS** via **Cloud Firestore**.*

---

## 💡 The Problem & Why Hybrid AI Is Required

Every existing AI meeting assistant or field inspection copilot suffers from a fatal flaw:
1. **Cloud-Only AI Breaks on Continuous Live Streams:** Streaming every 2-second speech phrase, acoustic sensor window, or confidential patient/contract utterance to a cloud LLM costs **$4–$10/hour in API tokens**, hits rate limits, adds **1.5–3s network latency**, fails completely in **dead zones** (offshore rigs, sub-basements, ambulances), and leaks raw **PII / HIPAA / trade-secret** data before redaction.
2. **On-Device-Only AI Lacks Web Grounding & Massive Context:** Local ~3B-parameter models (`Gemini Nano 4` and `Apple Foundation Models`) are blazingly fast, private, and free, but cannot fact-check live vendor uptime claims against Google Search or cross-reference 500-page ISO/AHA standards.

### 🧠 The VerbaHUD Solution: *"Spinal Reflex (On-Device) vs. Deep Cortex (Cloud)"*

```
Live Speech / Acoustic Stream / Meet & Zoom Captions
                       │
                       ▼
┌──────────────────────────────────────────────────────────────────────┐
│ STAGE 0: ZERO-TRUST PRIVACY VAULT (InferenceMode.ONLY_ON_DEVICE)     │
│ • Scrubs SSNs, MRNs, Credit Cards, Wire Routing & API Secrets 100%   │
│   locally on NPU/CPU. Cloud fallback is strictly prohibited.         │
└──────────────────────────────────────────────────────────────────────┘
                       │ Scrubbed Delta Window (256 tokens)
                       ▼
┌──────────────────────────────────────────────────────────────────────┐
│ STAGE 1: ON-DEVICE SPINAL REFLEX (InferenceMode.PREFER_ON_DEVICE)    │
│ • Runs on Gemini Nano 4 (Web/Android) & Apple Foundation Models (iOS)│
│ • Sub-350ms Schema.object() JSON HUD pills at $0.00 token cost:      │
│   - Cognitive Biases, Anchoring Traps, Deflections, Acoustic Spikes  │
│   - Outputs escalationScore (0.00 - 1.00) & immediate counter-move   │
└──────────────────────────────────────────────────────────────────────┘
                       │
      Is escalationScore >= Firebase Remote Config
         `cortex_escalation_threshold` (0.72)?
            ├── NO  ──► Resolved 100% On-Device ($0.00 Cloud Cost)
            │
            └── YES ──► Wake Cloud Deep Cortex!
                       │
                       ▼
┌──────────────────────────────────────────────────────────────────────┐
│ STAGE 2: CLOUD DEEP CORTEX (InferenceMode.PREFER_IN_CLOUD /          │
│                             InferenceMode.ONLY_IN_CLOUD)             │
│ • Cloud Gemini 2.5 Flash + Google Search Grounding + Multimodal      │
│ • Fact-checks vendor SLAs, pricing benchmarks, ISO-10816 bearing     │
│   harmonics, and AHA clinical protocols with live citations.         │
│ • Reverse Offline Fallback: If Wi-Fi drops mid-call, PREFER_IN_CLOUD │
│   automatically falls back to on-device Gemini Nano 4!               │
└──────────────────────────────────────────────────────────────────────┘
                       │
                       ▼
┌──────────────────────────────────────────────────────────────────────┐
│ CLOUD FIRESTORE (IndexedDB Offline Persistence) + FIREBASE AUTH      │
│ • Syncs scrubbed HUD pills & Cortex checklists across Web, Chrome    │
│   Extension, Android, and iOS in real time.                          │
└──────────────────────────────────────────────────────────────────────┘
```

---

## 🔥 How We Use Firebase AI Logic & Supported Firebase Products

| Firebase Product | File Path | Runtime Usage Details |
| :--- | :--- | :--- |
| **Firebase AI Logic (`firebase/ai`)** | [`lib/firebase-ai.ts`](./lib/firebase-ai.ts) | Uses `getAI`, `getGenerativeModel`, `GoogleAIBackend`, `Schema.object()`, `model.initializeDeviceModel()`, `result.response.inferenceSource` (`ON_DEVICE` vs `IN_CLOUD`), and all 4 `InferenceMode` modes (`PREFER_ON_DEVICE`, `ONLY_ON_DEVICE`, `PREFER_IN_CLOUD`, `ONLY_IN_CLOUD`). |
| **Firebase App Check (`firebase/app-check`)** | [`lib/firebase.ts`](./lib/firebase.ts) | Initializes `ReCaptchaEnterpriseProvider` with automatic token refresh and built-in Judge Debug Token support (`self.FIREBASE_APPCHECK_DEBUG_TOKEN = true`). |
| **Firebase Remote Config (`firebase/remote-config`)** | [`lib/firebase.ts`](./lib/firebase.ts) & [`remoteconfig.template.json`](./remoteconfig.template.json) | Dynamically controls `cortex_escalation_threshold` (`0.72`), `reflex_window_tokens` (`256`), `strict_privacy_lock`, and `default_inference_mode` at runtime. |
| **Cloud Firestore (`firebase/firestore`)** | [`lib/firebase.ts`](./lib/firebase.ts) & [`firestore.rules`](./firestore.rules) | Real-time cross-device session synchronization (`verbahud_sessions/{id}/reflex_telemetry`) with `enableIndexedDbPersistence` for dead-zone field operations. |
| **Firebase Authentication (`firebase/auth`)** | [`lib/firebase.ts`](./lib/firebase.ts) | Zero-friction `signInAnonymously` for immediate judge testing + `GoogleAuthProvider` upgrade. |

---

## 🌐 Multi-Platform Architecture

VerbaHUD is built across all three eligible hackathon platform ecosystems from a single unified repository:

1. **Web Fighter-Jet HUD Studio (`/app`, `/lib`)**: Next.js 14 + TypeScript application using `firebase/ai` with Chrome's on-device **Gemini Nano 4** + Cloud Gemini 2.5 Flash fallback, real-time WebAudio FFT oscilloscope, Web Speech API live microphone ingestion, and 3 built-in simulation streams.
2. **Chrome Extension Overlay (`/chrome-extension`)**: Manifest V3 extension that injects a translucent Bi-Cameral HUD overlay directly into **Google Meet, Zoom Web, and YouTube Live**.
3. **Android Native Companion (`/mobile/android`)**: Kotlin + Jetpack Compose implementation using `com.google.firebase:firebase-ai` (`Firebase.ai(backend = GenerativeBackend.googleAI())`) with `OnDeviceConfig(mode = InferenceMode.PREFER_ON_DEVICE)` for **Gemini Nano 4** via Android AICore.
4. **iOS Native Companion (`/mobile/ios`)**: Swift + SwiftUI implementation using `FirebaseAI` with **Apple Foundation Models** on-device execution and Cloud Firestore synchronization.

---

## 🚀 Quick Start & Judge Testing Guide

### 1. Run the Web HUD Studio
```bash
git clone https://github.com/mrnetwork/VerbaHUD.git
cd VerbaHUD
npm install
npm run dev
```
Open `http://localhost:3000`:
- **Instant Zero-Setup Demo**: Click **"Auto-Stream"** or **"Step Next"** on any of the 3 live scenarios (*Enterprise Cloud MSA Negotiation*, *Dead-Zone Offshore Turbine Inspection*, or *Zero-Leakage Paramedic HIPAA Triage*), or click **"Live Mic"** to speak into your microphone.
- **Test All 4 `InferenceMode` Modes**: Switch live between `PREFER_ON_DEVICE`, `ONLY_ON_DEVICE`, `PREFER_IN_CLOUD`, and `ONLY_IN_CLOUD` in the top avionics bar.
- **Test Reverse Offline Fallback**: Toggle **"Network: Online (Simulate Offline)"** to watch `PREFER_IN_CLOUD` automatically reverse-fallback to On-Device execution.
- **Test Live Remote Config Tuning**: Drag the `cortex_escalation_threshold` slider from `0.72` down to `0.35` or up to `0.95` to dynamically control when the On-Device Spinal Reflex wakes the Cloud Deep Cortex.
- **Connect Your Own Firebase Project (Optional)**: Click **"Firebase Config"** in the top-right header to paste your own Firebase API key, Project ID, App ID, and App Check Debug Token.

### 2. Load the Chrome Extension (Manifest V3)
1. Open Chrome and navigate to `chrome://extensions`.
2. Enable **Developer mode** (top right) and click **Load unpacked**.
3. Select the `chrome-extension/` folder inside this repository.
4. Open Google Meet, Zoom Web, YouTube, or `http://localhost:3000` to see the floating VerbaHUD overlay and click **Sim Utterance**.

### 3. Run the Verification Test Suite
```bash
npm test
npm run build
```

---

## 📜 License
Released under the **Apache License, Version 2.0** (see [`LICENSE`](./LICENSE)).
