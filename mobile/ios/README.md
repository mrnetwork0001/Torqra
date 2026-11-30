# Torqra for iOS / iPadOS

SwiftUI + AVFoundation app using Firebase AI Logic. It has the same release rules as web and Android (`InspectionCore.swift`, a port of `lib/inspection-core.ts`).

## How hybrid works on iOS (and how it differs)

According to Firebase's iOS hybrid docs, Apple's on-device Foundation Models **cannot take image input**. So on iOS:

| Task | Where it runs |
| --- | --- |
| Redacting the mechanic note | On device (deterministic) |
| Reading the camera frame (bolt / pin / crack) | **Cloud** Gemini (`generativeModel` + `generateContent(image, prompt)`) |
| Explaining findings, first steps | **On device first**: `HybridModel(primary: SystemLanguageModel.default, secondary: Gemini)`; falls back to the cloud |
| Release decision | Rules (on device) |

Offline, or under the ITAR lock, iOS cannot see the fasteners, so the interlock stays locked: the same fail-safe as everywhere else. The explanation still works on device.

## Build

Requires a Mac with Xcode and the iOS SDK. Verified with Xcode 27.2 (iOS SDK 27.2) and firebase-ios-sdk 12.19.3.

```bash
brew install xcodegen
cd mobile/ios
xcodegen generate      # creates Torqra.xcodeproj from project.yml
xcodebuild build -project Torqra.xcodeproj -scheme Torqra \
  -destination 'generic/platform=iOS' -derivedDataPath build/DerivedData \
  CODE_SIGNING_ALLOWED=NO
```

This compiles without a `GoogleService-Info.plist` and without a signing team.

### Run in the iOS Simulator

First add `GoogleService-Info.plist` and run `xcodegen generate` (step 1 under "Run on a device").

```bash
xcodebuild -downloadPlatform iOS            # once, if no simulator runtime is installed
xcodebuild build -project Torqra.xcodeproj -scheme Torqra \
  -destination 'generic/platform=iOS Simulator' -derivedDataPath build/DerivedData \
  CODE_SIGN_IDENTITY=- CODE_SIGN_STYLE=Manual DEVELOPMENT_TEAM=
DEV=<simulator UDID>                         # e.g. an iPad Pro 11-inch (M5)
xcrun simctl boot $DEV
xcrun simctl install $DEV build/DerivedData/Build/Products/Debug-iphonesimulator/Torqra.app
SIMCTL_CHILD_FIRAAppCheckDebugToken=<a UUID registered as an App Check debug token> \
  xcrun simctl launch $DEV com.torqra.hybrid
```

- Sign ad hoc (`CODE_SIGN_IDENTITY=-`) as shown. With `CODE_SIGNING_ALLOWED=NO`, the keychain is unavailable (`-34018`), so Firebase Auth cannot sign in and the ledger write is skipped.
- The simulator has no camera. Tap **Use sample frame**, then **SCAN FRAME**: the bundled frame (`Torqra/sample_frame_door_plug.png`, a render of the door-plug panel) goes through the same real model call. Debug builds also accept the launch argument `-torqraSampleScan`, which loads the sample frame and presses SCAN FRAME once (`simctl` cannot tap).

### Run on a device

1. Add your `GoogleService-Info.plist` (Firebase console, iOS app, bundle id `com.torqra.hybrid`) to `Torqra/` and run `xcodegen generate` again. Without it, `FirebaseApp.configure()` stops the app at launch.
2. Open `Torqra.xcodeproj`, set a signing team, and run on a device. On-device inference needs a device with Apple Intelligence enabled (iOS 26 or later); on iOS 18-25, or without Apple Intelligence, the hybrid session falls back to the cloud model.
3. Debug builds print an App Check debug token to the console; register it in the Firebase console.

The generated project, `Info.plist`, `GoogleService-Info.plist` and `build/` are git-ignored.

## Cloud models

Vision uses the Remote Config model (`cloud_cortex_model`, default `gemini-3-flash-preview`) first, then `gemini-3.5-flash-lite`, then `gemini-flash-lite-latest`, the same chain as the web and Android apps. A model that returns a quota or overload error is skipped for the rest of the session, and the explanation's cloud fallback uses the first model that is not skipped. Each result line shows the model that answered (`modelVersion`).

## Status

Compiles with `xcodebuild` (`** BUILD SUCCEEDED **`, generic iOS device and iOS Simulator, Xcode 27.2).

**Runs in the iOS Simulator** (iOS 27.2, iPad Pro 11-inch (M5)), verified on 30 November 2026. Two real scans of the bundled sample frame went through Firebase AI Logic with a registered App Check debug token:

| Run | Cloud vision | Explanation (hybrid) | Ledger |
| --- | --- | --- | --- |
| 1 | `IN_CLOUD`, `gemini-3-flash-preview`, 13,016 ms | `IN_CLOUD`, `gemini-3-flash-preview`, 7,980 ms | Not saved (unsigned build, keychain unavailable) |
| 2 | `IN_CLOUD`, `gemini-3.5-flash-lite`, 2,751 ms (after `gemini-3-flash-preview` hit its daily quota) | `IN_CLOUD`, `gemini-3.5-flash-lite`, 1,918 ms | Synced to Firestore |

- Run 1 read the panel correctly: UR-02 bolt missing, LL-03 cotter pin missing, UL-01 and LR-04 complete. The interlock showed **DO NOT DISPATCH** for two record mismatches.
- Run 2 (`gemini-3.5-flash-lite`) read it worse: it reported missing cotter pins on all four positions and did not see that the UR-02 bolt was missing. The rules still locked the interlock (**DO NOT DISPATCH**, four record mismatches), so the error kept the panel locked instead of releasing it.
- **Apple on-device model:** the app reports `SystemLanguageModel` as available (the host Mac has Apple Intelligence), and the `HybridModel` did try it first for the explanation. In the simulator it failed (no model assets: `UnifiedAssetFramework` error 5000), and the SDK fell back to Gemini, which is why the explanation ran `IN_CLOUD`. An on-device read has not been seen on iOS.

![iOS Simulator scan result](screenshots/simulator-scan-result.png)

**Not verified:** Apple Foundation Models answering on device, live camera input, DeviceCheck (release builds), and any physical iPhone or iPad. The SPM product and Swift module are both `FirebaseAILogic`. Firebase's hybrid API (`generativeModelSession`, `.hybridModel(primary:secondary:)`, `SystemLanguageModel`) is a Public Preview and may change.
