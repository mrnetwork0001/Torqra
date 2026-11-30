"use client";

import { useState } from "react";

const TABS = {
  WEB: {
    label: "Web",
    file: "lib/firebase-ai.ts",
    code: `// Stage 1: one hybrid model. Chrome's Gemini Nano gets a JSON Schema constraint,
// the cloud model gets the equivalent responseSchema.
getGenerativeModel(ai, {
  mode: InferenceMode.PREFER_ON_DEVICE,
  onDeviceParams: {
    createOptions: { expectedInputs: [{ type: "image" }, { type: "text" }] },
    promptOptions: { responseConstraint: VISION_JSON_SCHEMA },
  },
  inCloudParams: { model: "gemini-3-flash-preview", generationConfig: { responseSchema: VISION_REFLEX_SCHEMA } },
});

// Stage 2: a real function-calling loop; every result goes back to the model.
let result = await chat.sendMessage(findings);
for (const call of result.response.functionCalls() ?? []) {
  const exec = executeTorqraTool(call.name, call.args, ctx); // refuses model unlocks
  result = await chat.sendMessage([{ type: "functionResponse",
    functionResponse: { name: call.name, id: call.id, response: exec.result } }]);
}`,
  },
  CHROME_EXT: {
    label: "Chrome extension",
    file: "chrome-extension/src/background.js",
    code: `// Selected directive text -> identifiers redacted -> Firebase AI Logic, the same hybrid SDK.
// "On-device only" in the popup switches the mode to ONLY_ON_DEVICE.
const model = getGenerativeModel(ai, {
  mode: onDeviceOnly ? InferenceMode.ONLY_ON_DEVICE : InferenceMode.PREFER_ON_DEVICE,
  onDeviceParams: {
    createOptions: { initialPrompts: [{ role: "system", content: SYSTEM }] },
    promptOptions: { responseConstraint: AD_EXTRACT_SCHEMA },
  },
  inCloudParams: { model: "gemini-3-flash-preview",
    generationConfig: { responseMimeType: "application/json", responseJsonSchema: AD_EXTRACT_SCHEMA } },
});
const result = await model.generateContent(redacted);
result.response.inferenceSource; // "on_device" or "in_cloud", shown in the popup`,
  },
  ANDROID: {
    label: "Android",
    file: "mobile/android/…/TorqraVisionEngine.kt",
    code: `val model = Firebase.ai(backend = GenerativeBackend.googleAI())
  .generativeModel(
    modelName = "gemini-3-flash-preview",
    onDeviceConfig = OnDeviceConfig(mode = InferenceMode.PREFER_ON_DEVICE, maxOutputTokens = 256),
  )
val response = model.generateContent(content { image(frame); text(prompt) })
val source = response.inferenceSource   // ON_DEVICE or IN_CLOUD`,
  },
  IOS: {
    label: "iOS",
    file: "mobile/ios/Torqra/AIService.swift",
    code: `// Vision is cloud-only on iOS: Apple's on-device model cannot read images.
let response = try await model.generateContent(image, prompt)

// Text runs on device first, with Gemini as the fallback.
let session = ai.generativeModelSession(
  model: .hybridModel(primary: FirebaseAI.SystemLanguageModel.default,
                      secondary: ai.geminiModel(name: cloudModel)))`,
  },
} as const;

type TabId = keyof typeof TABS;

export function PlatformCode() {
  const [tab, setTab] = useState<TabId>("WEB");
  const t = TABS[tab];
  return (
    <div className="border border-rule">
      <div className="flex flex-wrap border-b border-rule" role="tablist">
        {(Object.keys(TABS) as TabId[]).map((id) => (
          <button
            key={id}
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={`relative px-4 py-2.5 text-[13px] ${tab === id ? "bg-panel text-fg" : "text-dim hover:text-fg"}`}
          >
            {tab === id && <span className="absolute inset-x-0 top-0 h-[2px] bg-chromate" />}
            {TABS[id].label}
          </button>
        ))}
        <span className="ml-auto self-center px-4 font-mono text-[10.5px] text-faint">{t.file}</span>
      </div>
      <pre className="overflow-x-auto bg-page p-4 font-mono text-[11.5px] leading-relaxed text-dim">
        <code>{t.code}</code>
      </pre>
    </div>
  );
}
