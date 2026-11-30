# Torqra for Android

Kotlin, Jetpack Compose and CameraX, with Firebase AI Logic hybrid inference: Gemini Nano on device through AICore (`firebase-ai-ondevice`), Gemini in the cloud as the fallback. The release rules are a Kotlin port of `lib/inspection-core.ts`, so a scan reaches the same decision as on the web.

## Status

**Builds:** `./gradlew :app:assembleDebug` reports `BUILD SUCCESSFUL` (JDK 17, AGP 8.9.1, Gradle 8.11.1, Kotlin 2.4.21, compileSdk 35).

**Runs on the Android emulator** (API 35, Google APIs arm64 image, Pixel Tablet profile), verified on 30 November 2026. A real scan through Firebase AI Logic, using a registered App Check debug token:

- Input: the bundled **sample frame** (a render of the 737-9 door-plug panel, labelled on screen as "simulated panel, read by a real model"). The emulator's camera shows only a synthetic test pattern, and the model call is the same one a camera frame goes through.
- `PREFER_ON_DEVICE` answered **`IN_CLOUD`** with **`gemini-3.5-flash-lite`** in **4,654 ms**; the record synced to Firestore.
- The model saw UL-01 and LR-04 as complete and LL-03 without its cotter pin. It misread the empty UR-02 bore as a bolt with no pin. The rules still flagged both UR-02 and LL-03 as record mismatches (signed off, but the camera sees missing hardware), and the interlock stayed **FLIGHT_RELEASE_LOCKED**.
- An earlier attempt failed: `gemini-3-flash-preview` stopped at `MAX_TOKENS` with `maxOutputTokens = 1024`, and then that model's free-tier daily quota ran out. The limit is now 4096 with a fast thinking level, which has not been re-tested on `gemini-3-flash-preview` because of that quota. That is why the cloud fallback chain below exists.

![Android emulator scan result](screenshots/emulator-scan-result.png)

**Not verified:** on-device Gemini Nano (AICore does not run on the emulator, so `PREFER_ON_DEVICE` fell back to the cloud), live CameraX input on real hardware, Play Integrity (release builds), and any physical phone.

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

- **App Check:** debug builds use the debug provider. On first launch the debug secret is printed to Logcat (`adb logcat | grep DebugAppCheckProvider`); each install generates its own. Add it in the Firebase console under App Check, your Android app, then Manage debug tokens. Firebase AI Logic refuses calls until it is registered. Release builds use Play Integrity.
- **On-device inference:** Gemini Nano runs only on AICore-capable phones. The app starts the Nano download at launch when the model is downloadable. On other devices `PREFER_ON_DEVICE` falls back to the cloud model.
- **Cloud models:** the Remote Config model (`cloud_cortex_model`, default `gemini-3-flash-preview`) first, then `gemini-3.5-flash-lite`, then `gemini-flash-lite-latest`, the same chain as the web app. A model that returns a quota or overload error is skipped for the rest of the session. Each result line shows the model that answered (`modelVersion`).
- **Emulator:** the emulated camera shows only a test pattern, so tap **Use sample frame** and then **SCAN FRAME**. The bundled frame (`app/src/main/assets/sample_frame_door_plug.png`) is sent through the same real model call; nothing is mocked.
- **Inference modes:** `PREFER_ON_DEVICE` for every frame, `ONLY_ON_DEVICE` under the ITAR lock, `ONLY_IN_CLOUD` for the second opinion. Each result shows `inferenceSource` (ON_DEVICE or IN_CLOUD).
- The firebase-ai-ondevice SDK is in beta (16.0.0-beta08), so its API may change.
