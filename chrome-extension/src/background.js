/**
 * Torqra Chrome extension service worker (Manifest V3), bundled to dist/background.js by
 * scripts/build-extension.mjs.
 *
 * Job: turn airworthiness-directive / maintenance text into a structured hardware checklist.
 * Inference runs through Firebase AI Logic hybrid inference:
 *  1. Identifiers (badge numbers, SSNs, tail numbers, ITAR serials, keys) are redacted first, always.
 *  2. PREFER_ON_DEVICE: Gemini Nano in Chrome answers when it is downloaded; otherwise the SDK falls
 *     back to Gemini in the cloud. "On-device only" in the popup switches to ONLY_ON_DEVICE, so
 *     nothing leaves the machine.
 *  3. The answer is constrained to a JSON schema on both paths, and the popup is told which path ran.
 *
 * Without a Firebase project baked in at build time, the SDK still drives Gemini Nano (on-device
 * inference needs no key) and the cloud path is reported as not configured.
 */
import { initializeApp } from "firebase/app";
import { initializeAppCheck, CustomProvider } from "firebase/app-check";
import { getAI, getGenerativeModel, GoogleAIBackend, InferenceMode, InferenceSource } from "firebase/ai";

/* global __TORQRA_FIREBASE__ */
const CONFIG = __TORQRA_FIREBASE__; // injected at build time; see scripts/build-extension.mjs
const CLOUD_CONFIGURED = Boolean(CONFIG.apiKey && CONFIG.projectId && CONFIG.appId);
const CLOUD_MODEL = CONFIG.cloudModel || "gemini-3-flash-preview";

// Mirrors SCRUB_PATTERNS in lib/inspection-core.ts
const SCRUB_RULES = [
  { label: "A&P license", re: /\bA&P-\d{4,9}\b/gi, rep: "[REDACTED_AP_BADGE]" },
  { label: "ITAR serial", re: /\bITAR-\d{4,9}\b/gi, rep: "[REDACTED_ITAR_SERIAL]" },
  { label: "SSN", re: /\b\d{3}-\d{2}-\d{4}\b/g, rep: "[REDACTED_SSN]" },
  { label: "Tail number", re: /#?\bN[1-9][0-9]{0,4}[A-HJ-NP-Z]{0,2}\b/g, rep: "[REDACTED_TAIL]" },
  { label: "API key", re: /\b(?:AIza[0-9A-Za-z_-]{20,}|sk-[0-9A-Za-z]{16,})\b/g, rep: "[REDACTED_KEY]" },
];

const MAX_INPUT_CHARS = 8000;
const CALL_TIMEOUT_MS = 60000;

const EXTRACT_SCHEMA = {
  type: "object",
  properties: {
    documentTitle: { type: "string" },
    appliesTo: { type: "string" },
    hardware: {
      type: "array",
      items: {
        type: "object",
        properties: {
          item: { type: "string" },
          requirement: { type: "string" },
          torqueOrSpec: { type: "string" },
        },
        required: ["item", "requirement", "torqueOrSpec"],
      },
    },
    inspectionSteps: { type: "array", items: { type: "string" } },
    complianceTime: { type: "string" },
  },
  required: ["documentTitle", "appliesTo", "hardware", "inspectionSteps", "complianceTime"],
};

const SYSTEM_PROMPT = [
  "You extract aircraft maintenance requirements from airworthiness directives and maintenance documents.",
  "List each fastener, bolt, nut, cotter pin, safety wire or fitting the text requires to be inspected or installed,",
  "with the exact requirement and any torque or spec value quoted from the text.",
  "Use an empty string when the text does not state something. Never invent part numbers, torque values or deadlines.",
].join(" ");

const TEXT_IO = {
  expectedInputs: [{ type: "text", languages: ["en"] }],
  expectedOutputs: [{ type: "text", languages: ["en"] }],
};

function scrub(text) {
  let scrubbed = text;
  let count = 0;
  const types = [];
  for (const r of SCRUB_RULES) {
    const m = scrubbed.match(r.re);
    if (m && m.length) {
      count += m.length;
      types.push(r.label);
      scrubbed = scrubbed.replace(r.re, r.rep);
    }
  }
  return { scrubbed, count, types };
}

// ---------------------------------------------------------------------------
// Firebase AI Logic
// ---------------------------------------------------------------------------

let ai = null;

/**
 * App Check: a service worker cannot run reCAPTCHA, so the extension exchanges an App Check debug
 * token (registered in the Firebase console, baked in only for local builds) for an App Check token.
 */
function appCheckProvider() {
  return new CustomProvider({
    async getToken() {
      if (!CONFIG.appCheckDebugToken) throw new Error("No App Check debug token in this build");
      const url =
        `https://firebaseappcheck.googleapis.com/v1/projects/${CONFIG.projectId}` +
        `/apps/${CONFIG.appId}:exchangeDebugToken?key=${CONFIG.apiKey}`;
      const r = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ debugToken: CONFIG.appCheckDebugToken }),
      });
      const j = await r.json();
      if (!j.token) throw new Error(`App Check exchange failed: ${j.error?.message || r.status}`);
      const ttlMs = parseFloat(String(j.ttl || "3600s")) * 1000;
      return { token: j.token, expireTimeMillis: Date.now() + ttlMs };
    },
  });
}

function getTorqraAI() {
  if (ai) return ai;
  if (CLOUD_CONFIGURED) {
    const app = initializeApp({
      apiKey: CONFIG.apiKey,
      authDomain: CONFIG.authDomain,
      projectId: CONFIG.projectId,
      appId: CONFIG.appId,
    });
    initializeAppCheck(app, { provider: appCheckProvider(), isTokenAutoRefreshEnabled: true });
    ai = getAI(app, { backend: new GoogleAIBackend() });
  } else {
    // Placeholder options: on-device inference never touches the network, so no key is needed.
    const app = initializeApp({ apiKey: "on-device-only", projectId: "on-device-only", appId: "on-device-only" });
    ai = getAI(app, { backend: new GoogleAIBackend() });
  }
  return ai;
}

function extractionModel(mode) {
  return getGenerativeModel(
    getTorqraAI(),
    {
      mode,
      onDeviceParams: {
        createOptions: { ...TEXT_IO, initialPrompts: [{ role: "system", content: SYSTEM_PROMPT }] },
        promptOptions: { responseConstraint: EXTRACT_SCHEMA },
      },
      inCloudParams: {
        model: CLOUD_MODEL,
        systemInstruction: SYSTEM_PROMPT,
        generationConfig: {
          responseMimeType: "application/json",
          responseJsonSchema: EXTRACT_SCHEMA,
          temperature: 0.1,
        },
      },
    },
    { timeout: CALL_TIMEOUT_MS }
  );
}

async function modelAvailability() {
  if (typeof self.LanguageModel === "undefined") return "no-api";
  try {
    return await self.LanguageModel.availability(TEXT_IO);
  } catch {
    return "unavailable";
  }
}

async function getOnDeviceOnly() {
  const { onDeviceOnly } = await chrome.storage.local.get("onDeviceOnly");
  return Boolean(onDeviceOnly);
}

async function status() {
  const [availability, onDeviceOnly] = await Promise.all([modelAvailability(), getOnDeviceOnly()]);
  return { availability, onDeviceOnly, cloudConfigured: CLOUD_CONFIGURED, cloudModel: CLOUD_MODEL };
}

function withTimeout(promise, ms) {
  let t;
  return Promise.race([
    promise,
    new Promise((_, reject) => {
      t = setTimeout(() => reject(new Error(`timed out after ${Math.round(ms / 1000)} s`)), ms);
    }),
  ]).finally(() => clearTimeout(t));
}

function parseJson(text) {
  const cleaned = String(text || "")
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/```\s*$/, "");
  return JSON.parse(cleaned);
}

async function extractRequirements(rawText) {
  const text = (rawText || "").trim();
  if (!text) return { ok: false, error: "No text: select part of the page first." };

  const truncated = text.length > MAX_INPUT_CHARS;
  const { scrubbed, count, types } = scrub(text.slice(0, MAX_INPUT_CHARS));
  const base = { redactedCount: count, redactedTypes: types, truncated };

  const [availability, onDeviceOnly] = await Promise.all([modelAvailability(), getOnDeviceOnly()]);
  const deviceReady = availability === "available";

  // Decide the route up front so the error says what to do, rather than failing inside the SDK.
  let mode;
  if (onDeviceOnly || !CLOUD_CONFIGURED) {
    if (!deviceReady) {
      return {
        ...base,
        ok: false,
        availability,
        error:
          availability === "no-api"
            ? "This Chrome has no built-in Prompt API (needs Chrome 138+ on supported hardware)."
            : availability === "downloadable" || availability === "downloading"
            ? "Gemini Nano is not downloaded yet. Open the Torqra popup and click Download Gemini Nano."
            : onDeviceOnly
            ? "Gemini Nano is not available on this device, and On-device only is on."
            : "Gemini Nano is not available on this device, and this build has no Firebase project for the cloud.",
      };
    }
    mode = InferenceMode.ONLY_ON_DEVICE;
  } else {
    mode = InferenceMode.PREFER_ON_DEVICE;
  }

  const start = performance.now();
  try {
    const result = await withTimeout(
      extractionModel(mode).generateContent(`Document text:\n"""\n${scrubbed}\n"""`),
      CALL_TIMEOUT_MS
    );
    const source = result.response.inferenceSource === InferenceSource.IN_CLOUD ? "in_cloud" : "on_device";
    return {
      ...base,
      ok: true,
      data: parseJson(result.response.text()),
      inferenceSource: source,
      model: source === "in_cloud" ? CLOUD_MODEL : "Gemini Nano",
      latencyMs: Math.round(performance.now() - start),
      routeNote:
        source === "in_cloud"
          ? `Gemini Nano is ${availability === "no-api" ? "not in this Chrome" : availability}, so Firebase AI Logic used the cloud. Identifiers were redacted first.`
          : "Ran on this device. Nothing was uploaded.",
    };
  } catch (e) {
    const msg = String(e?.message || e);
    const hint = /app check|appcheck|401|403/i.test(msg)
      ? " The cloud needs an App Check debug token registered for this build."
      : "";
    return { ...base, ok: false, error: `Model error: ${msg}${hint}` };
  }
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type === "TORQRA_STATUS") {
    status().then(sendResponse);
    return true;
  }
  if (message?.type === "TORQRA_SET_ON_DEVICE_ONLY") {
    chrome.storage.local.set({ onDeviceOnly: Boolean(message.value) }).then(() => status().then(sendResponse));
    return true;
  }
  if (message?.type === "TORQRA_EXTRACT") {
    extractRequirements(message.text)
      .then(sendResponse)
      .catch((e) => sendResponse({ ok: false, error: String(e?.message || e) }));
    return true;
  }
  return false;
});
