// Distils what the capture read from the real app (.cache/live-raw.json: page text and the network
// log of this browser's own requests) into data/live.json, which every on-screen figure is quoted from.
//   node scripts/proof.mjs
// Nothing here is typed by hand: each value is parsed from text the live app rendered, or from the
// request log (URLs, status codes, and whether an App Check header was present; never header values).
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";

const ROOT = new URL("..", import.meta.url).pathname;
const raw = JSON.parse(readFileSync(join(ROOT, ".cache/live-raw.json"), "utf8"));
const out = { note: "Parsed from the real app by scripts/proof.mjs. Times are UTC." };
const num = (s) => (s == null ? null : Number(String(s).replace(/,/g, "")));
const grab = (text, re, i = 1) => { const m = text?.match(re); return m ? m[i] : null; };

// Records page (live site): counts and chain verification.
if (raw.records) {
  const t = raw.records.text;
  out.records = {
    readUtc: raw.records.at,
    count: num(grab(t, /RECORDS\s*\n\s*([\d,]+)/i)),
    chainsVerified: num(grab(t, /CHAINS VERIFIED\s*\n\s*(\d+)\/(\d+)/i, 1)),
    chainsTotal: num(grab(t, /CHAINS VERIFIED\s*\n\s*(\d+)\/(\d+)/i, 2)),
    waitingToSync: num(grab(t, /WAITING TO SYNC\s*\n\s*(\d+)/i)),
    source: grab(t, /SOURCE\s*\n\s*([^\n]+)/i),
    verifiedLine: grab(t, /(All \d+ chain\(s\) verified[^\n]*)/),
  };
}

// Routing & policy (live site): the Remote Config values in force.
if (raw.setup) {
  const t = raw.setup.text;
  out.remoteConfig = {
    readUtc: raw.setup.at,
    sourceLine: grab(t, /(From Remote Config \(live\)[^\n]*)/),
    torqueSpecFtLbs: num(grab(t, /Torque spec\s*\n\s*([\d.]+) ft-lbs/)),
    escalationThreshold: num(grab(t, /Escalation threshold\s*\n\s*([\d.]+)/)),
    minVisionConfidence: num(grab(t, /Minimum vision confidence\s*\n\s*([\d.]+)/)),
    cloudModel: grab(t, /Cloud model\s*\n\s*([^\n]+)/),
  };
}

if (raw.board) {
  const t = raw.board.text;
  out.board = { readUtc: raw.board.at, chainsLine: grab(t, /(\d+ record chain\(s\) verified)/), feed: grab(t, /(Live · Cloud Firestore · all devices)/) };
}

// The AI flow (dev server, same build, live Firebase project).
if (raw.flow) {
  const F = raw.flow;
  const stat = (t, k) => grab(t, new RegExp(`${k}\\s*\\n\\s*([^\\n]+)`, "i"));
  const decisionOf = (t) => ({
    label: grab(t, /(Do not dispatch|Rework required|Not verified|Awaiting signatures|Locked by cortex|\d of \d signed)/i),
    visuallyVerified: stat(t, "Visually verified"),
    recordMismatch: stat(t, "Record mismatch"),
    readBy: stat(t, "Read by"),
    latency: stat(t, "Latency"),
    cloudCalls: stat(t, "Cloud calls"),
    signatures: stat(t, "Signatures"),
    recordChain: stat(t, "Record chain"),
  });
  out.flow = { note: "Recorded on the project's dev server (the live build's commit), against the live Firebase project, in headless Chrome without Gemini Nano: every model read ran in the cloud." };
  for (const k of Object.keys(F)) out.flow[k] = { readUtc: F[k].at, decision: decisionOf(F[k].text) };
  if (F.readout) {
    const t = F.readout.text;
    const attempts = [...t.matchAll(/(Primary|Cloud second opinion) · ([A-Za-z_]+) · ran ([A-Za-z_]+)[^\n]*/gi)].map((m) => m[0]);
    out.flow.readout.attempts = attempts;
    out.flow.readout.models = [...new Set([...t.matchAll(/\b(gemini-[\w.-]+)/g)].map((m) => m[1]))];
    out.flow.readout.latenciesMs = [...t.matchAll(/([\d,]+)\s*ms/g)].map((m) => num(m[1]));
    const r0 = t.search(/READOUT · HOW THIS FRAME WAS READ/i);
    const ro = r0 >= 0 ? t.slice(r0, r0 + 600) : "";
    out.flow.readout.primaryLatencyMs = num(grab(ro, /Primary ·[^\n]*\n\s*([\d,]+) ms/i));
    out.flow.readout.secondLatencyMs = num(grab(ro, /Cloud second opinion ·[^\n]*\n\s*([\d,]+) ms/i));
    out.flow.readout.fallbackLine = grab(ro, /([\w.-]+ unavailable; answered by [\w.-]+)/);
    out.flow.readout.escalation = grab(ro, /(Score [\d.]+ ≥ threshold [\d.]+[^\n]*)/);
  }
  if (F.cortex) {
    const t = F.cortex.text;
    out.flow.cortex.headline = grab(t, /(Cloud cortex on [^\n]+)/i);
    out.flow.cortex.tools = [...new Set([...t.matchAll(/\b(lookupFastenerSpec|lockFlightReleaseInterlock|highlightLaserReticle|synthesizeRepairOverlaySchematic)\b/g)].map((m) => m[1]))];
    out.flow.cortex.toolCallCount = num(grab(t, /(\d+) tool call\(s\)/));
    out.flow.cortex.refusedLine = grab(t, /(Unlock refused[^\n]*)/);
    out.flow.cortex.measured = grab(t, /(IN_CLOUD · [\d,]+ ms measured)/i);
    out.flow.cortex.verdict = grab(t, /\n(GROUND STOP|REWORK|RE-INSPECT|RELEASE PERMITTED)\n/i);
    const tc = t.slice(t.search(/TOOL CALLS · REQUESTED BY THE MODEL/i));
    out.flow.cortex.sequence = [...tc.matchAll(/\b(lookupFastenerSpec|lockFlightReleaseInterlock|highlightLaserReticle|synthesizeRepairOverlaySchematic)\(\)\s*\n\s*(RAN|REFUSED)/g)].slice(0, 20).map((m) => `${m[1]} ${m[2]}`);
  }
  if (F.report) {
    const t = F.report.text;
    out.flow.report.frameHashes = [...new Set([...t.matchAll(/SHA-256 ([0-9a-f]{64})/g)].map((m) => m[1]))];
    out.flow.report.chainLine = grab(t, /(Chain verified:[^\n]*)/i);
    out.flow.report.headHash = grab(t, /Head\s*([0-9a-f]{64})/);
  }
  if (F.proof) {
    const t = F.proof.text;
    const i = t.search(/Hybrid proof/i);
    out.flow.proof.panel = i >= 0 ? t.slice(i, i + 900) : null;
  }
  if (F.sign) out.flow.sign.dialog = grab(F.sign.text, /((?:Sign|Two|Google)[^\n]*(?:\n[^\n]*){0,6})/);
}
// Real Gemini Nano, recorded in a headed Chrome with a fresh profile (scripts/nano.mjs, CLIPS.ondevice).
const readoutOf = (t) => {
  const r0 = t.search(/READOUT · HOW THIS FRAME WAS READ/i);
  const ro = r0 >= 0 ? t.slice(r0, r0 + 700) : "";
  return {
    attempts: [...ro.matchAll(/(Primary|Cloud second opinion) · ([A-Za-z_]+) · ran ([A-Za-z_]+)[^\n]*/gi)].map((m) => m[0]),
    primaryLatencyMs: num(grab(ro, /ran ON_DEVICE[^\n]*\n\s*([\d,]+) ms/i) ?? grab(ro, /ran IN_CLOUD[^\n]*\n\s*([\d,]+) ms/i)),
    latenciesMs: [...ro.matchAll(/\n\s*([\d,]+) ms/g)].map((m) => num(m[1])),
    notes: [...ro.matchAll(/\n([^\n]*(?:unavailable; answered by|second opinion|referee|overrul)[^\n]*)/gi)].map((m) => m[1]).slice(0, 4),
  };
};
if (raw.ondevice) {
  const F = raw.flow || {};
  out.ondevice = {
    note: "Recorded in a headed, branded Chrome with a fresh profile in which Chrome downloaded or holds Gemini Nano; the dev server (same build), the live Firebase project.",
    availability: raw.ondevice.availability, availabilityUtc: raw.ondevice.availabilityUtc,
  };
  if (F.ondevice_readout) { out.ondevice.readout = { readUtc: F.ondevice_readout.at, ...readoutOf(F.ondevice_readout.text) }; }
  for (const k of ["ondevice_decision", "ondevice_end"]) if (F[k]) out.ondevice[k.replace("ondevice_", "")] = out.flow?.[k]?.decision;
  const ai = (raw.ondeviceNetwork || []).filter((r) => /firebasevertexai/.test(r.host) && r.method === "POST");
  out.ondevice.cloudCalls = ai.map((r) => ({ t: r.t, model: (r.path.match(/models\/([^:/]+)/) || [])[1], status: r.status ?? r.failed, appCheck: r.appCheckHeader }));
}
if (out.flow) for (const k of Object.keys(out.flow)) if (k.startsWith("ondevice_")) delete out.flow[k];
if (raw.extension) {
  const h = raw.extension.hud || "";
  out.extension = { url: raw.extension.url, title: raw.extension.title, readUtc: raw.extension.at, hud: h.slice(0, 1500), route: grab(h, /([^\n]*(?:ON_DEVICE|IN_CLOUD|on this device|in the cloud)[^\n]*)/i) };
}
if (raw.devSetup) out.devAppCheck = grab(raw.devSetup.text, /App Check\s*\n\s*([^\n]+)/);
if (raw.boardAfter) out.boardAfter = { readUtc: raw.boardAfter.at, top: raw.boardAfter.text.slice(0, 900) };

// The network log: Firebase AI Logic calls made by this browser, and whether each carried App Check.
if (raw.network?.length) {
  // Model calls are the POSTs; the OPTIONS requests are CORS preflights (no headers by design).
  const ai = raw.network.filter((r) => /firebasevertexai|generativelanguage|aiplatform/.test(r.host) && r.method === "POST").sort((a, b) => a.t.localeCompare(b.t));
  out.aiLogicPreflights = raw.network.filter((r) => /firebasevertexai/.test(r.host) && r.method === "OPTIONS").length;
  out.aiLogic = {
    calls: ai.length,
    withAppCheckHeader: ai.filter((r) => r.appCheckHeader).length,
    statuses: ai.reduce((m, r) => ((m[r.status ?? r.failed ?? "?"] = (m[r.status ?? r.failed ?? "?"] || 0) + 1), m), {}),
    models: [...new Set(ai.map((r) => (r.path.match(/models\/([^:/]+)/) || [])[1]).filter(Boolean))],
    log: ai.map((r) => ({ t: r.t, model: (r.path.match(/models\/([^:/]+)/) || [])[1] ?? null, method: (r.path.match(/:(\w+)$/) || [])[1] ?? null, status: r.status ?? r.failed ?? null, appCheck: r.appCheckHeader })),
  };
  const fs = raw.network.filter((r) => /firestore/.test(r.host));
  out.firestoreRequests = { count: fs.length, writeChannel: fs.filter((r) => /Write\/channel/.test(r.path)).length };
}

writeFileSync(join(ROOT, "data/live.json"), JSON.stringify(out, null, 1));
console.log(JSON.stringify(out, null, 1).slice(0, 4000));
if (!existsSync(join(ROOT, "data/live.json"))) process.exit(1);
