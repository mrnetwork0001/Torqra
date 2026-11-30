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

This compiles without a `GoogleService-Info.plist` and without a signing team. To run it:

1. Add your `GoogleService-Info.plist` (Firebase console, iOS app, bundle id `com.torqra.hybrid`) to `Torqra/` and run `xcodegen generate` again. Without it, `FirebaseApp.configure()` stops the app at launch.
2. Open `Torqra.xcodeproj`, set a signing team, and run on a device. On-device inference needs a device with Apple Intelligence enabled (iOS 26 or later); on iOS 18-25, or without Apple Intelligence, the hybrid session falls back to the cloud model.
3. Debug builds print an App Check debug token to the console; register it in the Firebase console.

The generated project, `Info.plist`, `GoogleService-Info.plist` and `build/` are git-ignored.

## Status

Compiles with `xcodebuild` (`** BUILD SUCCEEDED **`, generic iOS device, Xcode 27.2). It has not been run on a device or simulator yet. The SPM product and Swift module are both `FirebaseAILogic`. Firebase's hybrid API (`generativeModelSession`, `.hybridModel(primary:secondary:)`, `SystemLanguageModel`) is a Public Preview and may change.
