# Torqra

**Torqra uses a camera to check that the bolts and cotter pins on an aircraft are physically there before anyone signs the release, with the AI running on the device first and the cloud only on a defect or a doubt.**

A checklist records what someone said was done. Torqra compares it with what a camera actually sees, per fastener, and refuses release when the two disagree. Gemini Nano reads every frame on the device through **Firebase AI Logic hybrid inference**; Gemini in the cloud gives a second opinion only when the device reports a defect or is unsure. Everything is judged by one question: **does the hardware match the record?** When the checklist says "signed off" and the camera sees an empty hole, Torqra raises a **record mismatch** and the release locks.

Built for Google Firebase **#BuildHybridAI 2026** · Hackathon prototype, not yet certified for use on aircraft · App: [torqra-zmsxc.web.app](https://torqra-zmsxc.web.app) · Demo video: [youtube.com/watch?v=hecDZ1R9JFk](https://www.youtube.com/watch?v=hecDZ1R9JFk) · Devpost: [Torqra on Devpost](https://devpost.com/software/torqra-on-device-ai-inspection-for-aircraft-fasteners) · Code: [github.com/mrnetwork0001/Torqra](https://github.com/mrnetwork0001/Torqra) · [![License: Apache 2.0](https://img.shields.io/badge/License-Apache_2.0-blue.svg)](./LICENSE)

**Judges, start here:** open [torqra-zmsxc.web.app/workbench](https://torqra-zmsxc.web.app/workbench) in desktop Chrome. The door-plug assembly scans by itself, with no sign-in, and catches the missing bolt. The five-minute path is in [A judge's first five minutes](#a-judges-first-five-minutes). To see the read run on your own device, download Gemini Nano on [`/setup`](https://torqra-zmsxc.web.app/setup) first.

![Torqra workbench catching a missing bolt at UR-02: Do not dispatch, read on device by Gemini Nano](docs/gallery/01-hero.png)

**Watch the 2:56 demo:** [![Torqra demo video](https://img.youtube.com/vi/hecDZ1R9JFk/maxresdefault.jpg)](https://www.youtube.com/watch?v=hecDZ1R9JFk)

---

## Why it exists

On 5 January 2024 a door plug separated from a Boeing 737-9 climbing through about 14,830 ft after takeoff from Portland. The National Transportation Safety Board (NTSB) found that the four bolts meant to hold it in place were missing. They had been removed for rework at the factory, no record said so, and so nobody inspected the job ([NTSB report AIR-25-04](https://www.ntsb.gov/investigations/AccidentReports/Reports/AIR2504.pdf), investigation DCA24MA063).

Paperwork records what someone said was done. Only looking confirms the hardware. A cloud-only checker cannot do the looking where the work happens:

- **No signal.** Fuselage bays, avionics bays and engine cells are radio dead zones.
- **Constant checking.** Reading every frame in the cloud adds cost and network latency to the cheapest, most frequent step.
- **Sensitive frames.** Badge numbers, tail numbers and export-controlled (ITAR, International Traffic in Arms Regulations) serials sit next to the hardware.

So the constant work runs on the device, and the cloud is called only for the hard questions.

## Five things to try, no sign-in needed

| Feature | What it is | Try it without signing in |
| --- | --- | --- |
| **Catch a record mismatch** | The workbench draws a neutral frame of the 737-9 mid-cabin door plug (five fasteners). The model reads it per fastener: bolt present, cotter pin present, crack visible, confidence. Rules then compare that with the checklist and the torque log. UR-02 is signed off but has no bolt; LL-03 has no cotter pin. *The checklist says it's done. Torqra checks.* | [`/workbench`](https://torqra-zmsxc.web.app/workbench): it scans on load |
| **See where each answer ran** | Every scan shows the inference mode, whether it ran `ON_DEVICE` or `IN_CLOUD`, the model, and the measured latency. A staged progress bar shows "reading on this device", then "cloud second opinion" when the device reports a defect or doubt. | The **Readout · how this frame was read** card on `/workbench` |
| **Watch the cortex act** | A defect with an escalation score at or above the Remote Config threshold (0.72) wakes a cloud agent. Gemini calls the app's own tools: look up the spec, lock the release, highlight the bolt, draw the repair. The app runs each call and sends the result back. *A model can lock a release. It can never unlock one.* | The **cortex** panel on `/workbench`, after the first scan |
| **Change policy live** | Torque spec, escalation threshold, minimum confidence, inference mode and an ITAR lock come from Remote Config. Raise the torque spec and a bolt re-flags with **no new model call**. Turn on the ITAR lock and every call is forced on device. | [`/setup`](https://torqra-zmsxc.web.app/setup) (Routing & policy) and the torque slider on `/workbench` |
| **Clear it, then try to release** | **Install & torque all** fixes the assembly. The next scan verifies 5/5 and the decision becomes **Awaiting signatures**: passing the rules is not release. Two different Google-signed-in inspectors must sign. | `/workbench`: **Install & torque all**, then **Sign release** (signing needs Google) |

### More to explore

| Feature | What it is | Where |
| --- | --- | --- |
| **Hangar board** | Every assembly from every device, live, through one Firestore collection-group query. A scan in the bay updates the lead's screen, with an in-browser alert on any record mismatch. | [`/board`](https://torqra-zmsxc.web.app/board) |
| **Records** | The audit trail: the latest 100 records from all devices, with every hash chain re-verified in the browser. An edited, deleted or reordered record is pinpointed. | [`/records`](https://torqra-zmsxc.web.app/records) |
| **Inspection report** | A printable record: the frame the model saw with its SHA-256 hash, the defect frame beside the release frame, findings per fastener, where each call ran, cortex tool calls and sources, the chain check and both signatures. | **Report** on `/workbench` |
| **Hybrid proof panel** | This session's measured numbers only: share of on-device answers, median and 90th-percentile latency on device and in the cloud, cloud calls avoided, frames that never left the device. Never estimated. | `/workbench` |
| **Pull a bolt** | Select a fastener and press **Bolt in (pull it)**. The next scan catches it, and the Hangar board updates on another screen. | `/workbench` with `/board` open in a second window |
| **Camera mode and auto-locate** | Switch the source to **Camera** to inspect a real test panel. **Auto-locate** makes one cloud object-detection call (`box_2d`) to move the guide circles onto the real bolts; every frame after that is read on device. | `/workbench` → Source: Camera |
| **Printable test panel** | A true-scale drilling template, so anyone can build a demo prop and watch a missing bolt get caught. | [`/panel-template`](https://torqra-zmsxc.web.app/panel-template) |
| **Chrome extension** | Select text on an airworthiness directive (AD) page and get the hardware checklist (items, torque or spec, inspection steps, compliance time). Same hybrid SDK: Gemini Nano first, the cloud as fallback, or on-device only for ITAR text. | `chrome-extension/` (load unpacked) |
| **Android and iOS apps** | Native apps with the same release rules ported to Kotlin and Swift, on the Firebase AI Logic Android and Apple SDKs. | `mobile/android/`, `mobile/ios/` |

The app shell has a left sidebar on desktop (Inspect, Hangar board, Records, Routing & policy, Test panel). Below 900 px it switches to a five-tab phone layout (Today, Inspect, Board, Records, More), with a **Today** screen that leads with the one thing to do next and dialogs as bottom sheets. Inspection needs no account: the app signs in anonymously. Signing a release needs Google. Results can be spoken aloud and the workbench takes voice commands ("scan", "status", "locate", "stop listening") for gloved hands, using on-device speech recognition when Chrome offers it and never cloud audio under the ITAR lock.

## Why hybrid inference is essential

Without on-device inference there is no Torqra, and without the cloud there is no referee.

- **No device model, no inspection in the bay.** The bays have no signal. `PREFER_ON_DEVICE` reads every frame with Gemini Nano, and `ONLY_ON_DEVICE` keeps working offline or under the ITAR lock (`lib/firebase-ai.ts`, `runOnDeviceVisionReflex`).
- **No device model, no privacy.** Identifiers are redacted on the device before any model sees the note (`scrubSensitiveText` in `lib/inspection-core.ts`), and under the ITAR lock nothing leaves the device at all.
- **No cloud, no referee.** A small on-device model can contradict itself. In testing, Nano reported "bolt present, 95% sure" while flagging every cotter pin as missing. Any defect or low-confidence answer gets an `ONLY_IN_CLOUD` second opinion on the same frame, and the cloud's finding wins where the two disagree (`mergeVisionFindings`).
- **No cloud, no tools.** Search grounding and the function-calling cortex need the cloud model (`runCloudAirworthinessCortex`). They run only when a defect is serious enough, once per distinct defect.

## Architecture

Torqra has four layers:
- **Where inference runs:** Gemini Nano in Chrome on the device, and Gemini models in the cloud through the Gemini Developer API. Every call goes through one SDK, Firebase AI Logic.
- **The rules:** pure, unit-tested TypeScript (`lib/inspection-core.ts`) that turns model observations plus records into a decision. Kotlin and Swift ports run the same rules on mobile.
- **The Firebase backend:**
  - App Check guards every AI call.
  - Remote Config holds policy.
  - Cloud Firestore keeps an append-only, hash-chained ledger.
  - Authentication separates inspectors from signers.
  - Hosting serves the static web build.
- **The surfaces:** the web workbench (the primary platform), a Chrome extension, an Android app and an iOS/iPadOS app.

The detailed data flow and score tables are in [TORQRA_PROJECT_SPEC.md](TORQRA_PROJECT_SPEC.md).

### System overview

```mermaid
flowchart LR
  subgraph People["People"]
    direction TB
    MECH["Mechanic<br/>anonymous sign-in"]
    INSP["Two inspectors<br/>Google sign-in"]
    LEAD["Lead inspector"]
  end

  subgraph Surfaces["Surfaces"]
    direction TB
    APP["Web workbench<br/>and Hangar board"]
    EXT["Chrome extension"]
    NATIVE["Android and iOS"]
  end

  subgraph Device["On the device"]
    direction TB
    NANO["Gemini Nano"]
    RULES["Release rules"]
  end

  subgraph Firebase["Firebase"]
    direction TB
    AC["App Check"]
    AIL["AI Logic<br/>Gemini in the cloud"]
    RC["Remote Config"]
    FS["Firestore ledger"]
    AUTH["Authentication"]
  end

  MECH --> APP
  INSP -- "sign" --> APP
  LEAD -- "live board" --> APP
  APP -- "every frame" --> NANO
  EXT -- "directive text" --> NANO
  APP --> RULES
  NATIVE --> RULES
  APP -- "defect or doubt" --> AC
  EXT -- "fallback" --> AC
  NATIVE -- "cloud read" --> AC
  AC -- "verified" --> AIL
  APP -- "policy" --> RC
  APP -- "sealed records" --> FS
  APP -- "sign-in" --> AUTH
```

The web app is a static build on Firebase Hosting: there is no Torqra server. The browser talks to Firebase directly, and App Check proves each AI request comes from the real app. Gemini Nano runs inside Chrome, so an on-device read never touches the network. The cloud is reached only through Firebase AI Logic, and only after App Check passes.

### Who can do what

```mermaid
flowchart LR
  ANON["Anonymous inspector"] -- "create records<br/>with own uid" --> LEDGER["Firestore ledger"]
  GOOGLE["Google-signed-in inspector"] -- "create RELEASE_SIGNOFF<br/>with own uid" --> LEDGER
  MODEL["Gemini, device or cloud"] -- "observations only" --> RULES["Release rules"]
  MODEL -- "tool calls" --> GUARD["executeTorqraTool"]
  GUARD -- "lock, highlight, overlay" --> RULES
  RULES -- "decision" --> RELEASE["Release interlock"]
  RC["Remote Config"] -- "policy values" --> RULES
```

| Actor | Lives in | Can | Can never |
| --- | --- | --- | --- |
| Anonymous inspector | Any browser, no account | Scan, read the ledger, add inspection and cortex records stamped with its own uid | Sign a release (Firestore rules check `sign_in_provider != 'anonymous'`) |
| Google-signed-in inspector | A Google account | Add one `RELEASE_SIGNOFF` record for a cleared assembly | Sign twice for the same release (`validateAdditionalSignature`), or edit or delete any record |
| The model (device or cloud) | Gemini Nano in Chrome, or Gemini behind AI Logic | Report what it sees, call the app's tools: look up a spec, lock the interlock, highlight a bolt, draw a repair | Unlock the interlock while any rule finds a defect (`executeTorqraTool` refuses), or see the checklist or torque log (they are kept out of the prompt) |
| App Check debug token | `.env.development.local` and local extension builds only | Let a development build or the unpacked extension pass App Check | Reach a production build: the hosted bundle reads only the reCAPTCHA Enterprise key |
| Anyone with database access | Any Firestore client | Append | Update or delete: `allow update, delete: if false` |

### One scan, from frame to decision

```mermaid
flowchart LR
  FRAME["Frame + mechanic note"] --> S0["Stage 0 REDACT<br/>on device, regex"]
  S0 --> S1["Stage 1 LOOK<br/>PREFER_ON_DEVICE<br/>JSON per fastener"]
  S1 -- "defect, doubt<br/>or missing finding" --> SO["Second opinion<br/>ONLY_IN_CLOUD<br/>cloud is referee"]
  S1 -- "confident and clean" --> FUSE
  SO --> FUSE["RULES fuse<br/>worse of camera<br/>and records wins"]
  FUSE --> DEC["Interlock decision<br/>record mismatch?<br/>all seen and nominal?"]
  DEC -- "score at least 0.72" --> S2["Stage 2 ESCALATE<br/>grounding + cortex<br/>PREFER_IN_CLOUD"]
  DEC --> LEDGER["Sealed record<br/>SHA-256 chain"]
  S2 --> LEDGER
```

The vision prompt contains no record data (`buildVisionPrompt`; a test asserts that nothing leaks), so the model cannot agree with the paperwork by echoing it. Both paths return the same JSON shape: Gemini Nano gets a JSON Schema `responseConstraint`, and the cloud model gets the matching `responseSchema`. Changing a record afterwards re-applies the rules to the last findings instantly, with no new model call.

| Camera | Records | Result |
| --- | --- | --- |
| Confident finding | Any | The worse of the camera state and the torque-log state |
| Low-confidence "missing" | Any | Missing: an unsure defect still counts |
| Low-confidence "fine" | Any | Unverified |
| No finding | Any | Unverified, or worse from torque |

**Record mismatch** means the checklist is signed off and the camera sees a missing bolt or cotter pin. **Release** needs every fastener seen with confidence and nominal, every checklist item signed off, and no mismatch.

### Hybrid routing, end to end

```mermaid
sequenceDiagram
  autonumber
  participant W as Workbench
  participant N as Gemini Nano (device)
  participant AC as App Check
  participant AI as Firebase AI Logic
  participant G as Gemini (cloud)
  participant R as Rules

  W->>W: Redact identifiers from the note
  alt ITAR lock on, offline, or no Firebase project
    W->>N: ONLY_ON_DEVICE frame + prompt
    N-->>W: findings, inferenceSource ON_DEVICE
  else Default policy
    W->>N: PREFER_ON_DEVICE frame + prompt
    N-->>W: findings, inferenceSource ON_DEVICE
    Note over W,N: If Nano is missing, the SDK sends the call to the cloud instead
  end
  opt A defect, low confidence or a missing finding
    W->>AC: request token
    AC-->>W: reCAPTCHA Enterprise token
    W->>AI: ONLY_IN_CLOUD same frame
    AI->>G: model chain, first healthy model
    G-->>W: second opinion, inferenceSource IN_CLOUD
    Note over W,G: The cloud wins where the two disagree
  end
  W->>R: findings + checklist + torque log
  R-->>W: decision, mismatches, escalation score
```

Every cloud call goes through `withCloudModelFallback`. The Remote Config model is tried first, then `gemini-3-flash-preview`, `gemini-3.5-flash-lite` and `gemini-flash-lite-latest`. Each attempt has its own timeout: 15 s for vision, 35 s for the cortex and 45 s for grounding. A model that times out or is overloaded rests for 10 minutes for that kind of call only, so a slow grounding call never benches the vision model. A free-tier daily quota error rests that model for every kind of call until the time the server gives, and the app says so in one plain sentence (`cloudRestFor`, `shortCloudError`).

### The cortex: tools, never an unlock

```mermaid
sequenceDiagram
  autonumber
  participant W as Workbench
  participant AI as Firebase AI Logic
  participant G as Gemini (cloud)
  participant T as executeTorqraTool
  participant R as Rules

  W->>AI: ONLY_IN_CLOUD Search grounding for the directive
  AI-->>W: grounded summary + sources
  W->>AI: PREFER_IN_CLOUD chat with 4 function declarations
  loop Up to 5 tool turns
    G-->>W: functionCalls()
    W->>T: run each call
    alt Lock, highlight, spec lookup, repair overlay
      T-->>W: result, effect applied
    else Unlock requested while a rule finds a defect
      T-->>W: refused, the rules still block release
    end
    W->>G: functionResponse
  end
  G-->>W: verdict and repair steps
  W->>R: tool effects can only make the decision stricter
```

The cortex wakes only when the escalation score reaches the Remote Config threshold (default 0.72), and once per distinct defect signature. Scores: record mismatch 0.98, missing bolt or crack 0.96, under-torqued or missing pin 0.84, unsure on-device result 0.78, all clear 0.10. If the connection drops, `PREFER_IN_CLOUD` falls back to the device model. With no model at all, rule-based repair steps are shown.

### Release and the record chain

```mermaid
sequenceDiagram
  autonumber
  participant A as Inspector A (Google)
  participant B as Inspector B (Google)
  participant W as Workbench
  participant FS as Firestore

  W->>W: Rescan after Install and torque all, 5 of 5 verified
  Note over W: Rules pass, so the stage is AWAITING_FIRST_SIGNATURE
  A->>W: Sign release
  W->>FS: RELEASE_SIGNOFF, prevHash = hash of last record
  FS-->>W: accepted, rules check uid and non-anonymous provider
  A->>W: Try to sign again
  W-->>A: refused, the same person cannot sign twice
  B->>W: Sign as the independent inspector
  W->>FS: RELEASE_SIGNOFF, chained to the first
  Note over W,FS: RELEASED. Any change to hardware or records voids both signatures
```

Each ledger record stores the SHA-256 of its frame and of the previous record (`sealRecord`). The workbench, the report and the Records page re-verify the chain (`verifyChain`) and name the exact record that was edited, deleted or reordered. Firestore rules make the ledger append-only, require the writer's own uid and a server timestamp, and refuse anonymous signatures.

### A judge's first five minutes

```mermaid
flowchart LR
  subgraph Open["Open, no sign-in"]
    direction LR
    O1["/workbench"] --> O2["Do not dispatch<br/>UR-02, LL-03"] --> O3["Readout<br/>ON_DEVICE or IN_CLOUD"]
  end
  subgraph Act["Act"]
    direction LR
    A1["Cortex<br/>tool calls"] --> A2["Raise torque spec<br/>no model call"] --> A3["Install and<br/>torque all"]
  end
  subgraph Release["Release, Google sign-in"]
    direction LR
    R1["Awaiting<br/>signatures"] --> R2["Two different<br/>inspectors"] --> R3["Report<br/>chain verified"]
  end
  Open --> Act --> Release
```

1. Open [`/workbench`](https://torqra-zmsxc.web.app/workbench). The door plug scans on load. The decision strip shows **Do not dispatch**: UR-02 has no bolt and LL-03 no cotter pin, while the checklist says both are signed off.
2. Read the **Readout** card. With Gemini Nano in your Chrome, step 1 ran `ON_DEVICE`. A defect sent the same frame to the cloud for a second opinion (`IN_CLOUD`, with the model named). Without Nano, the read itself ran in the cloud.
3. Open the **cortex** panel. It lists the real function calls Gemini made and the app ran.
4. Drag the torque spec up. A bolt re-flags, and the cloud-call counter does not move.
5. Click **Install & torque all**. The next scan clears every fastener, and the decision becomes **Awaiting signatures**.
6. Click **Sign release** and sign in with Google. A second, different Google account must sign too; the same account is refused. Then open **Report**.
7. Optional: open [`/board`](https://torqra-zmsxc.web.app/board) in a second window, select a fastener on the workbench, press **Bolt in (pull it)**, and watch the board update. On a phone, the app switches to its five-tab layout.

### A real run, end to end

On 30 November 2026 at 10:16 UTC, the live site at [torqra-zmsxc.web.app/workbench](https://torqra-zmsxc.web.app/workbench) was run in Chrome with Gemini Nano installed. App Check passed with reCAPTCHA Enterprise. The run went like this:

1. **First scan.** The primary read ran `ON_DEVICE` in 12,540 ms. Nano reported defects, so a cloud second opinion ran `IN_CLOUD` in 17,426 ms. `gemini-3-flash-preview` was unavailable, and `gemini-3.5-flash-lite` answered.
2. **Decision.** **Do not dispatch**: 3/5 fasteners visually verified, 2 record mismatches. The escalation score was 0.98, at or above the 0.72 threshold.
3. **Cortex.** It ran on `gemini-3-flash-preview` and executed 9 tool calls in 4,026 ms: 5 spec lookups, 1 interlock lock, 2 highlights and 1 repair overlay. Its verdict was Ground stop. No unlock was requested.
4. **Fix and rescan.** After **Install & torque all**, the rescan verified 5/5 on device in 16,624 ms. The decision became **Awaiting signatures**.
5. **Live policy.** Raising the torque spec from 45 to 50 ft-lbs re-flagged a bolt. The cloud call count stayed at 3.

Records read at 10:39 UTC showed the latest 100 records with **29 of 29 hash chains intact**. The run is shown in the demo video.

## How Firebase AI Logic is used

Every AI call in every surface goes through Firebase AI Logic: `firebase/ai` (web and extension), `firebase-ai` with `firebase-ai-ondevice` (Android), and `FirebaseAILogic` (iOS). Each `InferenceMode` has a job:

| `InferenceMode` | Job | Where |
| --- | --- | --- |
| `PREFER_ON_DEVICE` | Every frame: Gemini Nano with a JSON Schema `responseConstraint`; the cloud model with the matching `responseSchema` when Nano is missing | `runOnDeviceVisionReflex` in `lib/firebase-ai.ts`; the extension's default |
| `ONLY_ON_DEVICE` | The ITAR lock (Remote Config), offline, or no Firebase project. Nothing leaves the device | `lib/firebase-ai.ts`; the extension's **On-device only** switch |
| `ONLY_IN_CLOUD` | The second opinion (the cloud is referee), auto-locate (`box_2d` object detection), Google Search grounding | `runOnDeviceVisionReflex`, `locateFasteners`, `runCloudAirworthinessCortex` |
| `PREFER_IN_CLOUD` | The cortex's `functionCalls()` to `functionResponse` loop, falling back to the device when the connection drops | `runCloudAirworthinessCortex` |

The app also uses:
- `initializeOnDeviceModel` for the in-app **Download Gemini Nano** button;
- multimodal image and text input;
- `inferenceSource` on every result;
- the four function declarations in `TORQRA_FUNCTION_DECLARATIONS`;
- the cloud model fallback chain described above.

**Other Firebase products**

- **App Check:**
  - reCAPTCHA Enterprise on the hosted web app, enforced for AI Logic;
  - a debug-token exchange in the extension's service worker, which can't run reCAPTCHA;
  - Play Integrity on Android and DeviceCheck on iOS in release builds;
  - debug providers in development builds.
- **Remote Config:** six live keys (below), with defaults in [`remoteconfig.template.json`](remoteconfig.template.json).
- **Cloud Firestore:** an offline-first, append-only, hash-chained ledger under `torqra_inspections/{sessionId}/frame_audits`. The Hangar board and Records read across it with a collection-group query.
- **Authentication:** anonymous to inspect, Google to sign.
- **Hosting:** the static export in `out/`.
- **Cloud Functions (optional):** `alertLeadInspectors` pushes a Cloud Messaging alert to lead inspectors on a mismatch. It needs the Blaze plan, so it is not part of the default deploy.

| Remote Config key | Default | What it does |
| --- | --- | --- |
| `torque_tolerance_ft_lbs` | `45.0` | Torque spec; a logged torque below 92% of it is under-torqued. Illustrative value |
| `cortex_escalation_threshold` | `0.72` | Escalation score at which the cloud cortex wakes |
| `min_vision_confidence` | `0.6` | Below this a finding is not visual verification, and triggers a second opinion |
| `strict_itar_privacy_lock` | `false` | When true, every call is `ONLY_ON_DEVICE` and the cortex is off |
| `default_inference_mode` | `prefer_on_device` | Default mode for the vision read |
| `cloud_cortex_model` | `gemini-3-flash-preview` | First cloud model for second opinions, grounding and the cortex |

## Safety model

- **Models observe, rules decide.** The release decision is deterministic, unit-tested code (`fuseInspection`, `decideInterlock`), not a model output. A model can only make a decision stricter.
- **No visual proof, no release.** With no model, a low-confidence answer, or an unseen fastener, the interlock stays locked. A low-confidence "missing" still counts as missing.
- **The model never sees the paperwork.** The checklist and torque log are kept out of the prompt, so a model cannot "confirm" what the record says.
- **A model can lock, never unlock.** `executeTorqraTool` refuses any unlock call while a rule still finds a defect.
- **Two people release, not one.** As with a Required Inspection Item, two different named inspectors must sign. The same account is refused the second time, anonymous sessions can never sign, and any change voids both signatures.
- **Append-only, tamper-evident ledger.** Firestore rules forbid updates and deletes and require the writer's uid, a server timestamp and a known platform. Every record carries the SHA-256 of the one before it.
- **Privacy first.** Identifiers are redacted on the device before any model call: A&P (airframe and powerplant) licence numbers, Social Security numbers, tail numbers, ITAR serials and API keys. The ITAR lock keeps everything on the device, including voice.
- **Cloud failures are visible, not silent.** Every result names the model that answered. A quota or timeout moves to the next model, and the reason is shown.
- **Tests.** 36 Node tests cover:
  - the release rules;
  - parsers and redaction;
  - the prompt-leak check and the tool guard;
  - two-person release and the record chain;
  - the model chain and quota handling;
  - the cloud-referee merge;
  - project config: Firestore rules, Remote Config, Hosting, the extension manifest and the mobile entry points.

## What's real and what's simulated

| Real | Simulated or illustrative |
| --- | --- |
| Every model call: Gemini Nano in Chrome, and Gemini models in the cloud through Firebase AI Logic, with App Check enforced | The workbench assemblies are **drawn frames** of real hardware layouts, labelled "Simulated assembly, real model". Use **Camera** mode to inspect a real panel |
| `inferenceSource`, model names and latencies shown on screen | Part numbers, torque values and directive paragraph references are **illustrative demo data**. Two of the three assemblies use clearly fictional directive numbers |
| The Firestore ledger, its hash chains, the Hangar board and Records | In simulation mode without a vision result, the decision uses simulated telemetry and is marked "telemetry only" |
| Remote Config values, read live | The native apps' scans in the emulator and simulator use a labelled **sample frame** (a still of the door-plug panel), because neither has a usable camera |
| The NTSB incident facts (report AIR-25-04) | |
| The Chrome extension's extraction of a real Federal Register directive (AD 2024-03-04), on device | |

## Platforms

| Platform | What it does | Status (30 November 2026) |
| --- | --- | --- |
| **Web (Chrome)** `app/`, `lib/` | The full workbench (simulated assemblies or a webcam on real hardware), the board, records, the report | Live at [torqra-zmsxc.web.app](https://torqra-zmsxc.web.app). Tested end to end against the real Firebase project, including a real Gemini Nano read on device |
| **Chrome extension** `chrome-extension/` | Select text on an airworthiness directive page and get the hardware checklist. `PREFER_ON_DEVICE`, or `ONLY_ON_DEVICE` with the switch; identifiers redacted first. Runs on `federalregister.gov`, `drs.faa.gov` and `rgl.faa.gov` | Built and tested in Chrome on both routes. On AD 2024-03-04 it ran `ON_DEVICE` with Gemini Nano in 19,178 ms and returned 3 hardware items and 4 inspection steps |
| **Android** `mobile/android/` | Compose and CameraX, Gemini Nano through AICore with cloud fallback, the same rules in Kotlin | Runs on the Android emulator (API 35). A real scan of the sample frame through Firebase AI Logic (`PREFER_ON_DEVICE`, App Check debug token) answered `IN_CLOUD` with `gemini-3.5-flash-lite` in 4.7 s and synced to Firestore. On-device Nano needs an AICore phone and is untested |
| **iOS / iPadOS** `mobile/ios/` | SwiftUI and AVFoundation. Apple's on-device model for text, Gemini in the cloud for vision (Apple's on-device model can't read images), the same rules in Swift | Runs in the iOS 27.2 Simulator (iPad Pro 11-inch). The vision read answered `IN_CLOUD` (`gemini-3.5-flash-lite`, 2.8 s) and synced to Firestore. The explanation tried Apple's on-device model first and fell back to Gemini, because the simulator has no model files. Untested on a physical device |

<p>
  <img src="docs/gallery/02-hybrid.png" width="49%" alt="Hybrid inference readout: primary ON_DEVICE, cloud second opinion IN_CLOUD" />
  <img src="docs/gallery/03-cortex.png" width="49%" alt="The cloud cortex calling the app's own tools" />
  <img src="docs/gallery/04-release.png" width="49%" alt="Hangar board, sign-release dialog and hash chains intact" />
  <img src="docs/gallery/05-everywhere.png" width="49%" alt="Chrome extension, Android emulator, iPad simulator and the web app" />
</p>

## Tech stack

**Web:** Next.js 14.2 (App Router, static export), React 18.3, TypeScript 5.6, Tailwind CSS 3.4, Framer Motion 11, the Firebase JS SDK 13.4 (`firebase/ai`, App Check, Auth, Firestore, Remote Config, Messaging), and IBM Plex and Big Shoulders Stencil through `next/font`.

**Models:** Gemini Nano through Chrome's built-in Prompt API, plus Gemini `gemini-3-flash-preview`, `gemini-3.5-flash-lite` and `gemini-flash-lite-latest` through the Gemini Developer API.

**Chrome extension:** Manifest V3, bundled with esbuild 0.25.

**Android:** Kotlin 2.4.21, AGP 8.9.1, Gradle 8.11.1, Compose, CameraX, `firebase-ai` 18.2.0 and `firebase-ai-ondevice` 16.0.0-beta08.

**iOS:** SwiftUI, XcodeGen, firebase-ios-sdk 12.19.3 (`FirebaseAILogic`), Apple Foundation Models.

**Firebase:** Hosting, Firestore, Remote Config, App Check, Authentication, and firebase-tools 15.

**Tests:** Node's built-in test runner.

## Run it locally

**Prerequisites:**
- Node 22 or newer (tests use `node --test` with a glob);
- desktop Chrome 138 or newer for on-device inference;
- optionally, a Firebase project on the Spark (free) plan or above.

```bash
npm install
cp .env.local.example .env.local   # every value is optional
npm run dev                        # http://localhost:3000, then /workbench
npm test                           # 36 tests
```

**With no configuration at all,** the workbench still runs, redacts and applies the rules, but nothing can *see* the fasteners, so the interlock stays locked. That is the intended fail-safe. Add either or both kinds of vision:

- **On device:** follow Firebase's [hybrid inference for web](https://firebase.google.com/docs/ai-logic/hybrid) setup for Chrome's built-in model, then click **Download Gemini Nano** on [`/setup`](https://torqra-zmsxc.web.app/setup) (Routing & policy). With no Firebase project, Torqra runs on device only.
- **In the cloud:** connect a Firebase project with the variables below, or paste a config into **Connect Firebase** in the app. The pasted config is stored in this browser only.

| Variable | What it does | When unset |
| --- | --- | --- |
| `NEXT_PUBLIC_FIREBASE_API_KEY`, `_AUTH_DOMAIN`, `_PROJECT_ID`, `_STORAGE_BUCKET`, `_MESSAGING_SENDER_ID`, `_APP_ID` | The web app's Firebase config (console: Project settings, Your apps) | On device only, ledger kept locally |
| `NEXT_PUBLIC_RECAPTCHA_ENTERPRISE_KEY` | App Check with reCAPTCHA Enterprise | No App Check token; AI Logic refuses calls if enforcement is on |
| `NEXT_PUBLIC_APPCHECK_DEBUG_TOKEN` | **Development only**, in `.env.development.local`: a registered debug token, or `true` to print a new one to the console | Production builds never read it |
| `NEXT_PUBLIC_FIREBASE_VAPID_KEY` | Web push key for the optional lead-inspector push | The Hangar board still alerts in the browser |

**Firebase project setup:**
1. Create a Firebase project and enable **Firebase AI Logic** with the Gemini Developer API.
2. Add a web app and copy its config into `.env.local`.
3. Enable **Authentication** providers: Anonymous and Google.
4. Create a **Firestore** database.
5. Register the web app in **App Check** with reCAPTCHA Enterprise, and enforce it for AI Logic.

**Test status, 30 November 2026:**

```
ℹ tests 36
ℹ pass 36
ℹ fail 0
```

## Deploying

1. **Log in and pick the project.**
   ```bash
   npx firebase login
   cp .firebaserc.example .firebaserc     # put your project id in it
   ```
2. **Deploy.** The script builds the static export and deploys Hosting, the Firestore rules and indexes, and the Remote Config template:
   ```bash
   npm run deploy
   ```
   Run `npx firebase deploy --only hosting` when only the site changed.
3. **Optional push alerts** need the Blaze plan: `npm run deploy:push` deploys `functions/index.js`.
4. **The Chrome extension** is built locally:
   ```bash
   npm run build:extension    # bundles chrome-extension/src into chrome-extension/dist
   ```
   Then open `chrome://extensions`, turn on Developer mode, choose **Load unpacked**, and pick `chrome-extension/`. The build reads the same `.env.local`. A debug token in `.env.development.local` enables the cloud fallback, because a service worker can't run reCAPTCHA. Without a Firebase config the extension runs on device only. `dist/` is git-ignored, because a local build can contain the debug token.
5. **The native apps** need your own Firebase app config file and an App Check debug token registered for each device. See [mobile/android/README.md](mobile/android/README.md) and [mobile/ios/README.md](mobile/ios/README.md).
6. **Quota.** On the Spark plan, the Gemini free tier allows a small number of requests per model per minute and per day. The fallback chain spreads load across three models. For judging or real use, move to the Blaze plan.

**Live deployment:** [torqra-zmsxc.web.app](https://torqra-zmsxc.web.app), project `torqra-zmsxc`, App Check enforced on Firebase AI Logic.

### Inspect real hardware

1. Print the template at [`/panel-template`](https://torqra-zmsxc.web.app/panel-template), mount it on a board, and fit bolts, some with cotter pins.
2. Open the workbench, switch the source to **Camera**, and press **Auto-locate**, or line each bolt up with a dashed circle.
3. Scan.
4. Pull a bolt while the checklist still says "signed off" to see the record-mismatch lock.

## Repository map

```
app/
  page.tsx                  Landing page: the docket, the pipeline, platforms
  layout.tsx                Fonts, metadata, providers
  (app)/workbench/          Inspect: simulated assemblies and live camera
  (app)/board/              Hangar board, live across devices
  (app)/records/            Audit trail with chain verification
  (app)/setup/              Routing & policy, Nano download, Firebase connection
  (app)/today/, more/       Phone-only screens
  (app)/panel-template/     True-scale printable test panel
components/
  workbench/                Decision strip, findings card
  shell/                    App shell, sidebar, phone layout
  landing/                  Landing nav and hero task card
  CortexPanel.tsx           Cortex transcript and tool calls
  HybridProofPanel.tsx      Measured on-device vs cloud numbers
  InspectionReport.tsx      Printable report
  SignOffDialog.tsx         Two-person release
lib/
  inspection-core.ts        Pure rules: fusion, interlock, escalation, redaction,
                            parsers, tool guard, model chain, signatures, SHA-256 chain
  firebase-ai.ts            Hybrid vision, second opinion, auto-locate, grounding, cortex
  firebase.ts               App Check, Remote Config, Firestore ledger, Auth, board feed
  blueprints.ts             The three demo assemblies
  render-canvas.ts          Neutral frames for simulation, guides for camera mode
  use-voice.ts              Spoken results and voice commands
chrome-extension/
  manifest.json             MV3, runs on FAA and Federal Register directive pages
  src/background.js         Service worker: Firebase AI Logic hybrid extraction
  popup.*, render.js        Popup, route line, On-device only switch
mobile/android/             Kotlin app (Compose, CameraX, firebase-ai + ondevice)
mobile/ios/                 SwiftUI app (XcodeGen, FirebaseAILogic)
functions/index.js          Optional push alert to lead inspectors (Blaze plan)
scripts/build-extension.mjs Bundles the extension with esbuild
tests/                      36 Node tests: rules and project configuration
docs/gallery/               Screens from the live app
firestore.rules             Append-only ledger rules
remoteconfig.template.json  Policy keys and defaults
TORQRA_PROJECT_SPEC.md      Technical spec: data flow, fusion and score tables
```

## Credits and sources

- **Incident facts:** NTSB Aviation Investigation Report [AIR-25-04](https://www.ntsb.gov/investigations/AccidentReports/Reports/AIR2504.pdf), investigation DCA24MA063.
- **Directive text** used to test the extension: FAA AD 2024-03-04, as published in the Federal Register.
- **Libraries:**
  - Firebase SDKs for web, Android and Apple;
  - Next.js, React, Tailwind CSS, Framer Motion, lucide-react, clsx and tailwind-merge;
  - esbuild;
  - fonts from Google Fonts (IBM Plex Sans, IBM Plex Mono, Big Shoulders Stencil Display).
- **Demo film:** built with Remotion; narration, music and sound effects from ElevenLabs.
- **Built with** [Claude Code](https://claude.com/claude-code), using the Firebase CLI and the Firebase JS, Android and Apple SDKs.

## License

Apache 2.0, see [LICENSE](./LICENSE).

---

Torqra is a hackathon prototype, not yet certified for use on aircraft. Its assemblies, part numbers and torque values are illustrative. Do not use it to inspect or release a real aircraft.
