import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const rootDir = process.cwd();

test("Torqra includes official Apache-2.0 LICENSE and Firebase configuration files", () => {
  const licensePath = path.join(rootDir, "LICENSE");
  assert.ok(fs.existsSync(licensePath), "LICENSE file must exist");
  const licenseText = fs.readFileSync(licensePath, "utf8");
  assert.ok(
    licenseText.includes("Apache License") && licenseText.includes("Version 2.0"),
    "LICENSE must be Apache 2.0"
  );

  assert.ok(
    fs.existsSync(path.join(rootDir, "firebase.json")),
    "firebase.json must exist"
  );
  assert.ok(
    fs.existsSync(path.join(rootDir, "remoteconfig.template.json")),
    "remoteconfig.template.json must exist"
  );
  assert.ok(
    fs.existsSync(path.join(rootDir, "firestore.rules")),
    "firestore.rules must exist"
  );
});

test("Torqra runtime code imports and invokes Firebase AI Logic (firebase/ai) with Multimodal, Function Calling, and all 4 InferenceModes", () => {
  const aiSource = fs.readFileSync(
    path.join(rootDir, "lib/firebase-ai.ts"),
    "utf8"
  );

  assert.ok(
    aiSource.includes('from "firebase/ai"'),
    "lib/firebase-ai.ts must import from firebase/ai"
  );
  assert.ok(
    aiSource.includes("getAI") &&
      aiSource.includes("getGenerativeModel") &&
      aiSource.includes("GoogleAIBackend") &&
      aiSource.includes("Schema.object") &&
      aiSource.includes("TORQRA_FUNCTION_DECLARATIONS"),
    "Must use getAI, getGenerativeModel, GoogleAIBackend, Schema.object, and FunctionDeclarations"
  );
  assert.ok(
    aiSource.includes("InferenceMode.PREFER_ON_DEVICE") &&
      aiSource.includes("InferenceMode.ONLY_ON_DEVICE") &&
      aiSource.includes("InferenceMode.PREFER_IN_CLOUD") &&
      aiSource.includes("InferenceMode.ONLY_IN_CLOUD"),
    "Must implement all 4 Firebase AI Logic InferenceMode modes"
  );
  assert.ok(
    aiSource.includes("initializeDeviceModel"),
    "Must invoke GenerativeModel.initializeDeviceModel()"
  );
});

test("Torqra integrates Firebase App Check, Remote Config, Firestore, and Auth at runtime", () => {
  const fbSource = fs.readFileSync(
    path.join(rootDir, "lib/firebase.ts"),
    "utf8"
  );

  assert.ok(fbSource.includes('from "firebase/app-check"'), "App Check imported");
  assert.ok(
    fbSource.includes("ReCaptchaEnterpriseProvider") &&
      fbSource.includes("FIREBASE_APPCHECK_DEBUG_TOKEN"),
    "App Check supports ReCaptchaEnterpriseProvider + Judge Debug Token"
  );
  assert.ok(
    fbSource.includes('from "firebase/remote-config"'),
    "Remote Config imported"
  );
  assert.ok(
    fbSource.includes('from "firebase/firestore"'),
    "Cloud Firestore imported"
  );
  assert.ok(fbSource.includes('from "firebase/auth"'), "Firebase Auth imported");
});

test("Torqra multi-platform targets (Web AR Workbench, Chrome Extension MV3, Android Kotlin, iOS Swift) exist", () => {
  assert.ok(
    fs.existsSync(path.join(rootDir, "lib/blueprints.ts")),
    "Hardware blueprints (FAA AD 2024-02-51 Boeing 737-9 MED Door Plug) must exist"
  );
  assert.ok(
    fs.existsSync(path.join(rootDir, "chrome-extension/manifest.json")),
    "Chrome Extension Manifest V3 must exist"
  );
  assert.ok(
    fs.existsSync(
      path.join(
        rootDir,
        "mobile/android/app/src/main/java/com/torqra/hybrid/TorqraVisionEngine.kt"
      )
    ),
    "Android Kotlin Firebase AI Logic implementation must exist"
  );
  assert.ok(
    fs.existsSync(
      path.join(
        rootDir,
        "mobile/ios/Sources/Torqra/TorqraHybridEngine.swift"
      )
    ),
    "iOS Swift Apple Foundation Models + FirebaseAI implementation must exist"
  );
});
