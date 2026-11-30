# Torqra demo film

A film of under three minutes, made with [Remotion](https://www.remotion.dev) for the judges of the Google Firebase #BuildHybridAI 2026 hackathon. It opens on the door plug that left a Boeing 737-9 in January 2024, says why that problem needs hybrid inference and why Firebase AI Logic fits it, then shows Torqra working: the record mismatch, the device-first routing with the cloud as referee, the function-calling cortex that can lock but never unlock, live policy, the two-person release with its SHA-256 record chain, the live Hangar board, and every surface the SDK runs on.

Deliverables: `out/torqra-demo-4k.mp4` (4K master, -14 LUFS), `out/torqra-thumbnail.png` and `.jpg`, and `youtube.txt` (title, description, chapters, tags). The half-scale draft is `out/draft.mp4`.

Final: 2:55.90 (5,273 frames, 30 fps, 3840x2160 H.264, AAC 48 kHz), 213.9 MB, -14.0 LUFS integrated, true peak -1.4 dBTP, LRA 2.6 LU. Standard X accounts accept up to 2:20, so this cut is too long for X.

## What is real

- **The incident (scenes "open" and "bolts"):** every fact is from the NTSB's final report, [Aviation Investigation Report AIR-25-04](https://www.ntsb.gov/investigations/AccidentReports/Reports/AIR2504.pdf) (adopted June 24, 2025; investigation [DCA24MA063](https://www.ntsb.gov/investigations/Pages/DCA24MA063.aspx)) and its [press release](https://www.ntsb.gov/news/press-releases/Pages/nr20250624.aspx), fetched 2026-11-30 ~03:45 UTC. The quotes and PDF page numbers are in `data/ntsb.json`: January 5, 2024; Boeing 737-9 N704AL, Alaska Airlines flight 1282; "climbing through about 14,830 ft" (the app and the repo README say "about 16,000 ft"; the film uses the final report); the four bolts "missing before the newly manufactured airplane was delivered"; removed for rivet rework; no removal record, so no quality assurance inspection; insulation blankets "obscuring from view the area where the bolts were missing". The cabin-wall and door-plug drawings are illustrations, labelled as such, not to scale.
- **The app, read-only clips:** recorded from the live production site, https://torqra-zmsxc.web.app (build `20S4A_0GdDQ7AxuLPcVWI`, the repo's HEAD), on 2026-11-30 between 03:45 and 03:48 UTC with `scripts/capture.mjs` (headless Chrome, 1600x900 at device scale 2): the landing page and its task card, the Hangar board, Records, Routing & policy, and the phone layout (390x844) on /today, Board and Records. These clips made no writes.
- **The app, AI flow (scenes catch, hybrid, cortex, policy, release, board):** recorded on the live site, https://torqra-zmsxc.web.app (after the altitude fix was deployed), on 2026-11-30 10:14 to 10:21 UTC, in a headed Google Chrome with a fresh profile in the scratchpad (never the owner's own). App Check passed with real reCAPTCHA Enterprise in that browser ("Active · reCAPTCHA Enterprise"); no debug token was used. Chrome downloaded Gemini Nano into that profile through the app's own "Download Gemini Nano" button, and `LanguageModel.availability()` with image input returned "available" before recording. Every primary read in the flow ran on the device: "Read by: On device", 12,540 ms on the first scan, 16,624 ms after Install & torque all, 8,062 ms after the pull. The live Hangar board was recorded at the same time in a second browser. Every app clip shows its real URL.
- **The Chrome extension (scene everywhere):** `npm run build:extension`, loaded with `Extensions.loadUnpacked` into the same headed profile, on the real Federal Register page for AD 2024-03-04 (737-8, -8200 and -9 aft rudder quadrant). The required-action paragraph was selected and "Extract selection" pressed: "ON_DEVICE · Gemini Nano · 19178 ms", "Ran on this device. Nothing was uploaded", three hardware items (bolts, nuts, washers) and four inspection steps.
- **The native apps (scene everywhere):** recordings by the mobile build's agent (`data/mobile.json`): an Android emulator (API 35, tablet) and an iPad simulator (iOS 27.2), each scanning the app's labelled sample frame ("simulated panel, read by a real model") through Firebase AI Logic in the cloud (gemini-3.5-flash-lite, 4,654 ms and 2,751 ms, as printed in each recording). The iPad run over-reported missing cotter pins, so only the top of its screen (the locked result) is shown, for about three seconds. Gemini Nano through AICore and Apple's on-device model have not been run on real hardware, and the film says so.
- **Simulated assembly, real model:** the door plug on the workbench is a drawn frame that the real model reads; the film says so on screen. Part numbers, torque values and directive references in the app are illustrative demo data.
- **On-device inference is slower here than the cloud:** this session measured an on-device median of 12,540 ms against 2,694 ms in the cloud (the app's hybrid proof panel). The film makes no speed claim.
- **Records figures:** the Records page re-checks the latest 100 records (its Firestore query has `limit(100)`); read at 10:39 UTC it showed 100 records and 29/29 chains intact, and the film labels them "latest records re-checked".
- **Figures:** every number on screen is quoted from `data/live.json` (or `data/ntsb.json`, `data/sync.json`), which `scripts/proof.mjs` parses from what the app rendered (Records, Routing & policy, the workbench's decision strip, readout, cortex panel, report and hybrid-proof panel) and from this browser's own request log (Firebase AI Logic request URLs, status codes and whether an App Check header was present; never header values). Remote Config at capture: torque spec 45 ft-lbs, escalation threshold 0.72, minimum vision confidence 0.60, cloud model `gemini-3-flash-preview`.
- **The unlock refusal:** the quoted text is the app's own, from `executeTorqraTool` in `lib/inspection-core.ts`; the tool names are `TORQRA_FUNCTION_DECLARATIONS` in `lib/firebase-ai.ts`.
- **Logos:** Torqra's mark redrawn from `components/ui/Brand.tsx` (same geometry); Firebase logomark from firebase.google.com brand guidelines; Gemini sparkle from gstatic.com; Chrome logo from google.com/chrome; the Android robot head from developer.android.com brand guidelines ("The Android robot is reproduced or modified from work created and shared by Google and used according to terms described in the Creative Commons 3.0 Attribution License", credited on the end card); the no Apple logo (dropped at the owner's request; the iOS row uses a plain phone outline).
- **Narration, music and sound:** ElevenLabs. The narrator is Daniel ("Torqra" is spelled "Torkra" for the voice, checked with speech-to-text). The second voice (River, band-limited like a tablet speaker) reads the first sentence of Torqra's own spoken readout (`spokenSummary` in `lib/inspection-core.ts`, the workbench's hands-free voice) for the door-plug result. The score is ElevenLabs Music; the effects are ElevenLabs sound generation.

## AI flow

Recorded once on the live site, 2026-11-30 10:14 to 10:21 UTC (`NANO_PROFILE=<scratch profile> ONLY=flow node scripts/capture.mjs`), as clips `catch`, `cortex`, `clear`, `report`, `policy`, `pull`, plus `board_live` in a second browser. What the app showed, parsed into `data/live.json`:

1. Search grounding switched off for the session. Gemini Nano warmed with one direct prompt (a cold first call can pass the app's 45 s on-device timeout; an earlier take on the dev server did exactly that and is not used).
2. The door plug: "Primary · prefer_on_device · ran ON_DEVICE", 12,540 ms; the defect sent the same frame to "Cloud second opinion · only_in_cloud · ran IN_CLOUD · gemini-3.5-flash-lite", 17,426 ms ("gemini-3-flash-preview unavailable; answered by gemini-3.5-flash-lite"). "Do not dispatch", 3/5 verified, 2 record mismatches.
3. The cortex: "Cloud cortex on gemini-3-flash-preview: 9 tool call(s) executed", 4,026 ms, Ground stop; none refused (the refusal text on screen is quoted from the code, with its source).
4. Install & torque all: "Awaiting signatures", 5/5, read on device. Sign release opened (Google sign-in required) and cancelled; nothing signed. No two-account sign-off is shown; the film states the rule only.
5. The report; then the torque spec raised 45 → 50 for the session ("Rework required", cloud calls 3 → 3), and the ITAR lock (read on device). Both put back.
6. UR-02 pulled: "Do not dispatch", read on device in 8,062 ms. The live board's MED card updated to this record ("web · 4/5 · on_device"); it was already red from an Android emulator's record a few minutes earlier, so the narration says the board "updates". The frames are in `data/sync.json`.

Network: 15 Firebase AI Logic POSTs, every one with an App Check token: 9 answered (5 gemini-3-flash-preview, 4 gemini-3.5-flash-lite), 5 rate-limited (429) and 1 overloaded (503); the app's fallback chain handled them.

Writes (Firestore ledger records, anonymous users only, no signatures, no Remote Config change, no deploy): the live flow wrote one chain of 14 records. Earlier: one chain of 15 records (the 08:01 dev-server flow, no longer used), two records from a dev-server Nano take (10:12, not used), and 16 records in three no-model rehearsals (04:18 to 04:22). The extension writes nothing.

## Clip slots

`node scripts/owner.mjs <slot> <file> "a-b,c-d"` imports a recording muted, keeping those second ranges. `owner_signoff` (scene release) is the one moment still not recorded: a real two-account Google sign-off cannot be scripted, so the scene shows the real dialog, opened and cancelled, and the report. `node scripts/mobile.mjs` re-imports the native-app recordings from `.cache/mobile/`.

## Build it

The ElevenLabs key is read at runtime from `~/.config/elevenlabs/.env` and never stored here.

```
npm install
npm run vo && npm run music && npm run sfx && npm run timing   # audio and timing
ONLY=landing,board,records,setup,phone npm run capture          # read-only clips (live site)
ONLY=flow npm run capture                                       # the AI flow (after the quota reset)
npm run encode && npm run proof                                 # footage, then data/live.json
npm run stills -- 140 560 ...                                   # half-scale check stills
npm run draft                                                   # half-scale draft
npm run render4k && npm run finish                              # 4K master at -14 LUFS (after approval)
```

`script.json` holds every spoken line (`say` spells a word as it is spoken); `src/timing.json` puts each word on a frame, and scenes animate on those words.
