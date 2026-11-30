// Checks that the deployable config agrees with what the app actually reads.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const read = (p) => fs.readFileSync(path.join(root, p), "utf8");

test("Remote Config template defines every key the app reads, with matching defaults", () => {
  const tpl = JSON.parse(read("remoteconfig.template.json")).parameters;
  const fb = read("lib/firebase.ts");
  const expected = {
    cortex_escalation_threshold: "0.72",
    torque_tolerance_ft_lbs: "45.0",
    min_vision_confidence: "0.6",
    strict_itar_privacy_lock: "false",
    default_inference_mode: "prefer_on_device",
    cloud_cortex_model: "gemini-3-flash-preview",
  };
  for (const [key, value] of Object.entries(expected)) {
    assert.ok(tpl[key], `template is missing ${key}`);
    assert.equal(tpl[key].defaultValue.value, value, `${key} default drifted`);
    assert.ok(fb.includes(`"${key}"`), `lib/firebase.ts does not read ${key}`);
  }
});

test("Firestore rules make the audit ledger append-only and owner-stamped", () => {
  const rules = read("firestore.rules");
  assert.match(rules, /allow update, delete: if false;/);
  assert.match(rules, /request\.resource\.data\.inspectorUid == request\.auth\.uid/);
  assert.match(rules, /createdAt == request\.time/);
  assert.doesNotMatch(rules, /allow (read, )?write: if true/);
  assert.match(rules, /RELEASE_SIGNOFF'[\s\S]*sign_in_provider != 'anonymous'/, "anonymous users must not sign releases");
});

test("Chrome extension manifest is valid MV3 and only touches the pages it needs", () => {
  const m = JSON.parse(read("chrome-extension/manifest.json"));
  assert.equal(m.manifest_version, 3);
  assert.ok(m.background?.service_worker);
  assert.ok(!m.permissions.includes("<all_urls>"));
  assert.ok(m.permissions.includes("storage"), "the On-device only switch is stored with chrome.storage");
  for (const f of [...m.content_scripts.flatMap((c) => [...c.js, ...(c.css ?? [])]), "popup.html", "popup.js"]) {
    assert.ok(fs.existsSync(path.join(root, "chrome-extension", f)), `missing extension file ${f}`);
  }
  // The worker is a build output (npm run build:extension), so check its source instead.
  assert.equal(m.background.service_worker, "dist/background.js");
  assert.match(read("scripts/build-extension.mjs"), /chrome-extension\/src\/background\.js/);
});

test("Chrome extension runs its AI through Firebase AI Logic hybrid inference", () => {
  const src = read("chrome-extension/src/background.js");
  assert.match(src, /from "firebase\/ai"/);
  assert.match(src, /getGenerativeModel\(/);
  assert.match(src, /InferenceMode\.PREFER_ON_DEVICE/);
  assert.match(src, /InferenceMode\.ONLY_ON_DEVICE/, "On-device only must keep text off the network");
  assert.match(src, /inferenceSource/);
  assert.doesNotMatch(src, /LanguageModel\.create\(/, "the worker must not call Chrome's model directly");
  assert.match(read(".gitignore"), /chrome-extension\/dist\//, "the local build can hold a debug token");
});

test("Hosting serves the static export that next.config produces", () => {
  const fb = JSON.parse(read("firebase.json"));
  assert.equal(fb.hosting.public, "out");
  assert.match(read("next.config.mjs"), /output:\s*"export"/);
});

test("Hosting serves /workbench and /panel-template without .html (cleanUrls)", () => {
  const fb = JSON.parse(read("firebase.json"));
  assert.equal(fb.hosting.cleanUrls, true);
});

test("Mobile projects contain their entry points", () => {
  for (const f of [
    "mobile/android/settings.gradle.kts",
    "mobile/android/app/src/main/AndroidManifest.xml",
    "mobile/android/app/src/main/java/com/torqra/hybrid/MainActivity.kt",
    "mobile/android/app/src/main/java/com/torqra/hybrid/InspectionCore.kt",
    "mobile/ios/project.yml",
    "mobile/ios/Torqra/TorqraApp.swift",
    "mobile/ios/Torqra/InspectionCore.swift",
  ]) {
    assert.ok(fs.existsSync(path.join(root, f)), `missing ${f}`);
  }
  // Every platform must default to the same cloud model as Remote Config.
  const model = JSON.parse(read("remoteconfig.template.json")).parameters.cloud_cortex_model.defaultValue.value;
  for (const f of [
    "mobile/android/app/src/main/java/com/torqra/hybrid/FirebaseServices.kt",
    "mobile/ios/Torqra/FirebaseServices.swift",
    "lib/firebase.ts",
  ]) {
    assert.ok(read(f).includes(`"${model}"`), `${f} default model drifted from Remote Config (${model})`);
  }
});

test("Hangar board: collection-group read rule and matching index exist", () => {
  const rules = read("firestore.rules");
  assert.match(rules, /match \/\{path=\*\*\}\/frame_audits\/\{auditId\}[\s\S]*?allow read: if request\.auth != null;/);
  assert.match(rules, /match \/lead_inspectors\/\{uid\}[\s\S]*?request\.auth\.uid == uid/);
  const idx = JSON.parse(read("firestore.indexes.json"));
  const o = idx.fieldOverrides.find((f) => f.collectionGroup === "frame_audits" && f.fieldPath === "createdAt");
  assert.ok(o.indexes.some((i) => i.queryScope === "COLLECTION_GROUP" && i.order === "DESCENDING"));
});

test("Default deploy does not include Cloud Functions (they need the Blaze plan)", () => {
  const pkg = JSON.parse(read("package.json"));
  assert.doesNotMatch(pkg.scripts.deploy, /functions/);
  assert.match(pkg.scripts["deploy:push"], /--only functions/);
});
