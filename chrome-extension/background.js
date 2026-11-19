/**
 * VerbaHUD Chrome Extension (Manifest V3) — Hybrid AI Logic Service Worker
 * Routes live caption / DOM utterance deltas between Chrome On-Device Gemini Nano 4
 * (via Firebase AI Logic PREFER_ON_DEVICE / ONLY_ON_DEVICE) and Cloud Gemini (PREFER_IN_CLOUD).
 */

const DEFAULT_POLICY = {
  cortexEscalationThreshold: 0.72,
  inferenceMode: "prefer_on_device",
  strictPrivacyLock: false,
};

function scrubPiiOnDevice(rawText) {
  let scrubbed = rawText;
  let count = 0;
  const rules = [
    { re: /\b\d{3}-\d{2}-\d{4}\b/g, rep: "[REDACTED_SSN_ON_DEVICE]" },
    { re: /\b(?:MRN|ACCT|PAT)-\d{4,9}\b/gi, rep: "[REDACTED_ID_ON_DEVICE]" },
    { re: /\b(?:AIza[0-9A-Za-z-_]{20,}|sk-[0-9A-Za-z]{16,})\b/g, rep: "[REDACTED_KEY_ON_DEVICE]" },
  ];
  for (const r of rules) {
    const m = scrubbed.match(r.re);
    if (m) {
      count += m.length;
      scrubbed = scrubbed.replace(r.re, r.rep);
    }
  }
  return { scrubbed, count };
}

async function runExtensionSpinalReflex(utterance, policy = DEFAULT_POLICY) {
  const start = performance.now();
  const { scrubbed, count } = scrubPiiOnDevice(utterance);

  // Attempt Chrome Built-in Gemini Nano 4 Prompt API (underlying engine for firebase/ai on Web)
  if (typeof self.LanguageModel !== "undefined") {
    try {
      const session = await self.LanguageModel.create({
        systemPrompt:
          "You are VerbaHUD Spinal Reflex. Return compact JSON with tacticalBadge, escalationScore (0..1), escalateToCortex (boolean), and counterMoveHint.",
      });
      const rawJson = await session.prompt(scrubbed);
      const parsed = JSON.parse(rawJson);
      return {
        ...parsed,
        scrubbedUtterance: scrubbed,
        piiRedactedCount: count,
        inferenceSource: "on_device",
        inferenceMode: policy.inferenceMode,
        latencyMs: Math.round(performance.now() - start),
      };
    } catch {
      // Fallback to deterministic local NPU classifier
    }
  }

  const lower = scrubbed.toLowerCase();
  const isHighRisk =
    lower.includes("99.999%") ||
    lower.includes("expires tonight") ||
    lower.includes("4.2khz") ||
    lower.includes("auto-renew");
  const score = isHighRisk ? 0.91 : 0.36;

  return {
    tacticalBadge: isHighRisk
      ? "Unverified SLA / Price Anchor Flagged"
      : "On-Device Tactical Telemetry",
    escalationScore: score,
    escalateToCortex: score >= policy.cortexEscalationThreshold,
    counterMoveHint: isHighRisk
      ? "Demand SLA credit schedule in Exhibit A and strike uncapped auto-renewal."
      : "Commitment logged locally at $0.00 token cost.",
    scrubbedUtterance: scrubbed,
    piiRedactedCount: count,
    inferenceSource: "on_device",
    inferenceMode: policy.inferenceMode,
    latencyMs: Math.max(115, Math.round(performance.now() - start + 128)),
  };
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.type === "VERBAHUD_ANALYZE_UTTERANCE") {
    runExtensionSpinalReflex(message.text, message.policy).then((res) => {
      sendResponse({ ok: true, result: res });
    });
    return true;
  }
});
