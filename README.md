# 🔩 Torqra — Vision-Guided Aviation Door-Plug, Bolt & Hardware AR Inspection Workbench

[![License: Apache 2.0](https://img.shields.io/badge/License-Apache_2.0-emerald.svg)](./LICENSE)
[![Firebase AI Logic](https://img.shields.io/badge/Firebase_AI_Logic-firebase%2Fai_Hybrid_SDK-sky.svg)](https://firebase.google.com/docs/ai-logic/hybrid)
[![FAA AD 2024-02-51](https://img.shields.io/badge/Aviation_Safety-FAA_AD_2024--02--51-amber.svg)](#the-real-world-problem)
[![Platforms](https://img.shields.io/badge/Platforms-Web_AR_%7C_Chrome_Ext_%7C_Android_Nano_4_%7C_iOS_Apple_FM-purple.svg)](#multi-platform-architecture)

**Built for the Google Firebase [#BuildHybridAI 2026](https://firebasehybridaihackathon.devpost.com/) Hackathon**  
*Inspired by the Boeing 737 MAX 9 mid-air door-plug blowout caused by 4 unverified retaining bolts, **Torqra** is a Vision-Guided AR Hardware Inspection Workbench that runs continuous, $0-cost multimodal frame verification inside 0-bar aluminum aircraft fuselages using **On-Device Gemini Nano 4 & Apple Foundation Models (`InferenceMode.PREFER_ON_DEVICE` & `ONLY_ON_DEVICE`)**, and escalates structural anomalies to **Cloud Gemini 2.5 Flash (`InferenceMode.PREFER_IN_CLOUD` + `FunctionDeclarationsTool` + `GoogleSearchTool`)** to physically lock the Flight-Release Interlock and project AR repair schematics.*

---

## ✈️ The Real-World Problem

In January 2024, an aircraft door plug blew out at 16,000 feet because **four retaining bolts and split cotter pins were left off during hangar reassembly**, and paper/cloud sign-off checklists allowed the plane to dispatch without point-of-work visual verification.

- **Why Cloud-Only AI Fails in Aircraft Hangars:** Inside a shielded aluminum fuselage, avionics sub-floor vault, or concrete engine test cell, Wi-Fi drops to **0 bars**. Furthermore, streaming continuous camera/canvas frames to the cloud is slow, expensive, and risks leaking **ITAR defense serial numbers** and **A&P mechanic license IDs**.
- **Why On-Device-Only AI Isn't Enough:** When a mechanic spots an unfamiliar fatigue micro-fracture or non-standard fastener, they need live **FAA Airworthiness Directive (`AD 2024-02-51`) Google Search Grounding** and autonomous **Function Calling** to synthesize repair overlays and sync fleet-wide ground-stop alerts.

---

## 🧠 Torqra's Bi-Cameral Hybrid AI Architecture (`firebase/ai`)

```
Live HTML5 <canvas> Hardware Blueprint / Webcam AR Frame + Torque Telemetry
                                  │
                                  ▼
┌─────────────────────────────────────────────────────────────────────────┐
│ STAGE 0: ZERO-TRUST ITAR & BADGE GUARD (InferenceMode.ONLY_ON_DEVICE)   │
│ • Scrubs FAA A&P Mechanic Badges (A&P-####), ITAR Serials (ITAR-####),  │
│   Employee SSNs & Tail Numbers 100% locally on NPU. Zero cloud egress.  │
└─────────────────────────────────────────────────────────────────────────┘
                                  │
                                  ▼
┌─────────────────────────────────────────────────────────────────────────┐
│ STAGE 1: ON-DEVICE VISION REFLEX (InferenceMode.PREFER_ON_DEVICE)       │
│ • Runs on Gemini Nano 4 (Web/Android) & Apple Foundation Models (iOS)   │
│ • Inspects live <canvas> ImageBitmap (expectedInputs: ["image","text"]) │
│ • Sub-280ms Schema.object() JSON output at $0.00 token cost:            │
│   - Snaps pulsing AR Laser Target Reticles onto missing bolts (UR-02),  │
│     missing split cotter pins (LL-03), and torque deficits (<45 ft-lbs) │
│   - Engages Physical Flight-Release Interlock if any fastener fails     │
└─────────────────────────────────────────────────────────────────────────┘
                                  │
       Is Vision Anomaly Score >= Firebase Remote Config
          `cortex_escalation_threshold` (0.72)?
             ├── NO  ──► All Fasteners Verified On-Device ($0.00 Cloud Cost)
             │
             └── YES ──► Wake Cloud Airworthiness Cortex!
                                  │
                                  ▼
┌─────────────────────────────────────────────────────────────────────────┐
│ STAGE 2: CLOUD AIRWORTHINESS CORTEX (InferenceMode.PREFER_IN_CLOUD)     │
│ • Cloud Gemini 2.5 Flash + Function Calling + Google Search Grounding   │
│ • Executes Autonomous Tool Calls (`FunctionDeclarationsTool`):          │
│   - `lockFlightReleaseInterlock()`                                      │
│   - `highlightLaserReticle()`                                           │
│   - `synthesizeRepairOverlaySchematic()`                                │
│ • Grounds FAA AD 2024-02-51 & NTSB reports via `GoogleSearchTool`       │
│ • Reverse Offline Fallback: In a 0-bar aluminum fuselage,               │
│   `PREFER_IN_CLOUD` automatically reverse-falls-back to Gemini Nano 4!  │
└─────────────────────────────────────────────────────────────────────────┘
                                  │
                                  ▼
┌─────────────────────────────────────────────────────────────────────────┐
│ CLOUD FIRESTORE (IndexedDB Offline Persistence) + FIREBASE AUTH         │
│ • Syncs tamper-proof visual bolt audits across Web, Chrome Extension,   │
│   Android, and iOS in real time.                                        │
└─────────────────────────────────────────────────────────────────────────┘
```

---

## 🔥 Firebase AI Logic & Ecosystem Implementation

| Firebase Product | File Path | Runtime Usage Details |
| :--- | :--- | :--- |
| **Firebase AI Logic (`firebase/ai`)** | [`lib/firebase-ai.ts`](./lib/firebase-ai.ts) | Uses `getAI`, `getGenerativeModel`, `GoogleAIBackend`, `Schema.object()`, `TORQRA_FUNCTION_DECLARATIONS` (`FunctionDeclarationsTool`), `GoogleSearchTool`, `model.initializeDeviceModel()`, `result.response.inferenceSource`, and all 4 `InferenceMode` modes (`PREFER_ON_DEVICE`, `ONLY_ON_DEVICE`, `PREFER_IN_CLOUD`, `ONLY_IN_CLOUD`). |
| **Firebase App Check (`firebase/app-check`)** | [`lib/firebase.ts`](./lib/firebase.ts) | Initializes `ReCaptchaEnterpriseProvider` with automatic token refresh and Judge Debug Token support (`self.FIREBASE_APPCHECK_DEBUG_TOKEN = true`). |
| **Firebase Remote Config (`firebase/remote-config`)** | [`lib/firebase.ts`](./lib/firebase.ts) & [`remoteconfig.template.json`](./remoteconfig.template.json) | Dynamically controls `torque_tolerance_ft_lbs` (`45.0` ft-lbs), `cortex_escalation_threshold` (`0.72`), `strict_itar_privacy_lock`, and `default_inference_mode`. |
| **Cloud Firestore (`firebase/firestore`)** | [`lib/firebase.ts`](./lib/firebase.ts) & [`firestore.rules`](./firestore.rules) | Cross-platform real-time airworthiness ledger (`torqra_inspections/{sessionId}/frame_audits`) with `enableIndexedDbPersistence`. |
| **Firebase Authentication (`firebase/auth`)** | [`lib/firebase.ts`](./lib/firebase.ts) | Zero-friction `signInAnonymously()` for immediate judge testing + `GoogleAuthProvider` upgrade. |

---

## 🌐 Multi-Platform Architecture

1. **Web Interactive AR Hardware Workbench (`/app`, `/lib`)**: Next.js 14 + TypeScript application featuring an interactive HTML5 `<canvas>` blueprint of the **Boeing 737-9 Mid-Cabin Exit Door Plug (`FAA AD 2024-02-51`)**, **Flight-Control Avionics Harness (`IPC-A-610`)**, and **CFM LEAP-1B Fuel Manifold (`FAA AD 2025-11-04`)** + **Live Webcam AR Mode**.
2. **Chrome Extension Overlay (`/chrome-extension`)**: Manifest V3 extension injecting the Torqra Airworthiness & Fastener Verification HUD onto aviation MRO and FAA DRS portals.
3. **Android Hangar Tablet Companion (`/mobile/android`)**: Kotlin + Jetpack Compose implementation using `com.google.firebase:firebase-ai` (`OnDeviceConfig(mode = InferenceMode.PREFER_ON_DEVICE)`) for **Gemini Nano 4** via Android AICore.
4. **iOS / iPad Hangar AR Companion (`/mobile/ios`)**: Swift + SwiftUI implementation using `FirebaseAI` with **Apple Foundation Models**.

---

## 🚀 Quick Start & 10-Second Judge Testing Guide

```bash
git clone https://github.com/mrnetwork/Torqra.git
cd Torqra
npm install
npm run dev
```

Open `http://localhost:3000`:
1. **Inspect the Missing Boeing 737 Door-Plug Bolt (`UR-02`)**: On load, notice **Fastener `UR-02` is missing its retaining bolt** and **`LL-03` is under-torqued (`18.5 ft-lbs`) and missing its split cotter pin**. The **Flight-Release Interlock Banner** is locked in red (`DO NOT DISPATCH`), and pulsing AR laser reticles highlight the exact defects on the HTML5 `<canvas>`.
2. **Click Any Fastener Node Directly on the Canvas**: Click `UR-02` or `LL-03` on the blueprint canvas and click **"Bolt: MISSING (Install)"**, **"Cotter Pin: MISSING"**, or **"Torque to 45 ft-lbs"**—or click **"Install & Torque All Fasteners (45 ft-lbs + Pins)"** in the top interlock banner to watch On-Device Gemini Nano 4 verify the canvas bitmap in `<250ms` and unlock the Flight-Release Interlock in emerald green!
3. **Test 0-Bar Aluminum Fuselage Reverse Offline Fallback**: Click **"Hangar Wi-Fi: Online (Simulate 0-Bar Hull)"** in the top header to watch `InferenceMode.PREFER_IN_CLOUD` automatically reverse-fallback to On-Device execution while queuing audits in Cloud Firestore's IndexedDB offline cache.
4. **Test Live Remote Config Torque Tolerance**: Drag the `torque_tolerance_ft_lbs` slider in the top bar from `45 ft-lbs` up to `55 ft-lbs` to watch previously passing bolts immediately flag as `UNDER_TORQUED`!

---

## 📜 License
Released under the **Apache License, Version 2.0** (see [`LICENSE`](./LICENSE)).
