# Torqra for Android

Kotlin, Jetpack Compose and CameraX, with Firebase AI Logic hybrid inference: Gemini Nano on device through AICore (`firebase-ai-ondevice`), Gemini in the cloud as the fallback. The release rules are a Kotlin port of `lib/inspection-core.ts`, so a scan reaches the same decision as on the web.

## Status

**Builds:** `./gradlew :app:assembleDebug` reports `BUILD SUCCESSFUL` (JDK 17, AGP 8.9.1, Gradle 8.11.1, Kotlin 2.4.21, compileSdk 35). It has not yet been run on a phone or emulator.

## Build

```bash
export JAVA_HOME=$(brew --prefix openjdk@17)/libexec/openjdk.jdk/Contents/Home   # any JDK 17
cd mobile/android
echo "sdk.dir=$HOME/Library/Android/sdk" > local.properties                         # your Android SDK
# put your Firebase Android app config at app/google-services.json (package com.torqra.hybrid)
./gradlew :app:assembleDebug
# APK: app/build/outputs/apk/debug/app-debug.apk
```

`google-services.json` and `local.properties` are git-ignored; use your own Firebase project.

## Run

- **App Check:** debug builds use the debug provider. On first launch the debug secret is printed to Logcat. Add it in the Firebase console under App Check, your Android app, then Manage debug tokens. Firebase AI Logic refuses calls until it is registered. Release builds use Play Integrity.
- **On-device inference:** Gemini Nano runs only on AICore-capable phones. The app starts the Nano download at launch when the model is downloadable. On other devices `PREFER_ON_DEVICE` falls back to the cloud model (`gemini-3-flash-preview`, set by Remote Config).
- **Inference modes:** `PREFER_ON_DEVICE` for every frame, `ONLY_ON_DEVICE` under the ITAR lock, `ONLY_IN_CLOUD` for the second opinion. Each result shows `inferenceSource` (ON_DEVICE or IN_CLOUD).
- The firebase-ai-ondevice SDK is in beta (16.0.0-beta08), so its API may change.
