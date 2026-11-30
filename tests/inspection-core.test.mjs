// Behavioural tests for the deterministic inspection core.
// Node >= 23 strips TypeScript types natively, so the .ts module is imported directly.
import test from "node:test";
import assert from "node:assert/strict";
import {
  visionReportedDefects,
  cloudModelChain,
  isRetryableCloudError,
  fuseInspection,
  decideInterlock,
  computeEscalationScore,
  parseVisionResponse,
  mergeVisionFindings,
  scrubSensitiveText,
  executeTorqraTool,
  buildVisionPrompt,
  defectSignature,
} from "../lib/inspection-core.ts";

const node = (code, over = {}) => ({
  id: `n_${code}`,
  code,
  label: `Fastener ${code}`,
  partNumber: "BACB30NM6K14",
  xPct: 25,
  yPct: 25,
  boltInstalled: true,
  castleNutInstalled: true,
  cotterPinInstalled: true,
  hasStructuralCrack: false,
  currentTorqueFtLbs: 45,
  targetTorqueFtLbs: 45,
  checklistSignedOff: true,
  faaReference: "test",
  ...over,
});

const seen = (code, over = {}) => ({
  code,
  boltPresent: true,
  cotterPinPresent: true,
  crackVisible: false,
  confidence: 0.9,
  observation: "bolt and pin visible",
  ...over,
});

const vision = (...fasteners) => ({ fasteners, immediateHangarCommand: "" });
const blueprint = (nodes) => ({
  id: "bp",
  title: "Test plug",
  subtitle: "",
  airframeOrSystem: "",
  directiveCode: "FAA AD 2024-02-51",
  hangarEnvironment: "",
  realWorldIncidentSummary: "",
  defaultMechanicNote: "",
  nodes,
});

test("all fasteners seen and nominal -> interlock releases", () => {
  const nodes = [node("UL-01"), node("UR-02")];
  const fused = fuseInspection({
    nodes,
    vision: vision(seen("UL-01"), seen("UR-02")),
    torqueSpecFtLbs: 45,
    source: "camera",
  });
  const d = decideInterlock(fused);
  assert.equal(d.status, "AIRWORTHY_VERIFIED");
  assert.equal(d.locked, false);
  assert.equal(d.verifiedCount, 2);
});

test("checklist signed off but camera sees no bolt -> record mismatch, locked", () => {
  const nodes = [node("UL-01"), node("UR-02", { checklistSignedOff: true })];
  const fused = fuseInspection({
    nodes,
    vision: vision(seen("UL-01"), seen("UR-02", { boltPresent: false, cotterPinPresent: false })),
    torqueSpecFtLbs: 45,
    source: "camera",
  });
  const ur = fused.find((f) => f.code === "UR-02");
  assert.equal(ur.state, "MISSING_RETENTION_BOLT");
  assert.equal(ur.recordMismatch, true);
  const d = decideInterlock(fused);
  assert.equal(d.status, "FLIGHT_RELEASE_LOCKED");
  assert.equal(d.mismatchCount, 1);
  assert.ok(d.reasons.some((r) => r.includes("checklist signed off")));
});

test("no model result -> fail-safe: never releases, even if telemetry is perfect", () => {
  const nodes = [node("UL-01"), node("UR-02")];
  const sim = decideInterlock(
    fuseInspection({ nodes, vision: null, torqueSpecFtLbs: 45, source: "canvas_sim" })
  );
  assert.equal(sim.locked, true);
  assert.equal(sim.status, "AWAITING_VISUAL_VERIFICATION");

  const cam = fuseInspection({ nodes, vision: null, torqueSpecFtLbs: 45, source: "camera" });
  assert.ok(cam.every((f) => f.state === "UNVERIFIED"));
  assert.equal(decideInterlock(cam).locked, true);
});

test("camera cannot see torque: a visible bolt with a low torque log is still flagged", () => {
  const nodes = [node("LL-03", { currentTorqueFtLbs: 18.5 })];
  const fused = fuseInspection({
    nodes,
    vision: vision(seen("LL-03")),
    torqueSpecFtLbs: 45,
    source: "camera",
  });
  assert.equal(fused[0].state, "UNDER_TORQUED");
  assert.equal(decideInterlock(fused).status, "CAUTION_TORQUE_DRIFT");
});

test("simulation: vision disagreeing with ground truth resolves to the worse state", () => {
  // Model hallucinates a bolt that is not there.
  const nodes = [node("UR-02", { boltInstalled: false, cotterPinInstalled: false })];
  const fused = fuseInspection({
    nodes,
    vision: vision(seen("UR-02")),
    torqueSpecFtLbs: 45,
    source: "canvas_sim",
  });
  assert.equal(fused[0].state, "MISSING_RETENTION_BOLT");
  assert.equal(decideInterlock(fused).locked, true);
});

test("low-confidence 'looks fine' is not trusted; low-confidence 'missing' still counts", () => {
  const nodes = [node("UL-01"), node("UR-02")];
  const fused = fuseInspection({
    nodes,
    vision: vision(
      seen("UL-01", { confidence: 0.3 }),
      seen("UR-02", { confidence: 0.3, boltPresent: false })
    ),
    torqueSpecFtLbs: 45,
    source: "camera",
  });
  assert.equal(fused[0].state, "UNVERIFIED");
  assert.equal(fused[0].verification, "vision_low_confidence");
  assert.equal(fused[1].state, "MISSING_RETENTION_BOLT");
  assert.ok(computeEscalationScore(fused) >= 0.72);
});

test("open checklist item blocks release even when hardware looks right", () => {
  const nodes = [node("UL-01", { checklistSignedOff: false })];
  const fused = fuseInspection({
    nodes,
    vision: vision(seen("UL-01")),
    torqueSpecFtLbs: 45,
    source: "camera",
  });
  const d = decideInterlock(fused);
  assert.equal(d.locked, true);
  assert.ok(d.reasons.some((r) => r.includes("checklist item still open")));
});

test("raising torque spec via Remote Config re-flags previously passing bolts", () => {
  const nodes = [node("UL-01", { currentTorqueFtLbs: 46 })];
  const at45 = fuseInspection({ nodes, vision: vision(seen("UL-01")), torqueSpecFtLbs: 45, source: "camera" });
  const at55 = fuseInspection({ nodes, vision: vision(seen("UL-01")), torqueSpecFtLbs: 55, source: "camera" });
  assert.equal(at45[0].state, "VERIFIED_NOMINAL");
  assert.equal(at55[0].state, "UNDER_TORQUED");
  assert.notEqual(defectSignature(at45), defectSignature(at55));
});

test("escalation: nominal stays on-device, defects wake the cloud", () => {
  const nodes = [node("UL-01")];
  const ok = fuseInspection({ nodes, vision: vision(seen("UL-01")), torqueSpecFtLbs: 45, source: "camera" });
  assert.ok(computeEscalationScore(ok) < 0.72);
  const bad = fuseInspection({
    nodes,
    vision: vision(seen("UL-01", { crackVisible: true })),
    torqueSpecFtLbs: 45,
    source: "camera",
  });
  assert.ok(computeEscalationScore(bad) >= 0.72);
});

test("parser tolerates fences/prose, drops unknown and malformed entries", () => {
  const text =
    'Sure! ```json\n{"fasteners":[{"code":"ul-01","boltPresent":true,"cotterPinPresent":"true","crackVisible":false,"confidence":1.7,"observation":"ok"},' +
    '{"code":"ZZ-99","boltPresent":true,"cotterPinPresent":true,"crackVisible":false,"confidence":0.9,"observation":"x"},' +
    '{"code":"UR-02","boltPresent":"maybe"}],"immediateHangarCommand":"go"}\n```';
  const parsed = parseVisionResponse(text, ["UL-01", "UR-02"]);
  assert.equal(parsed.fasteners.length, 1);
  assert.equal(parsed.fasteners[0].code, "UL-01");
  assert.equal(parsed.fasteners[0].cotterPinPresent, true);
  assert.equal(parsed.fasteners[0].confidence, 1);
  assert.equal(parseVisionResponse("not json", ["UL-01"]), null);
  assert.equal(parseVisionResponse('{"fasteners":[]}', ["UL-01"]), null);
});

test("parser: a cotter pin cannot be present without a bolt", () => {
  const parsed = parseVisionResponse(
    '{"fasteners":[{"code":"UR-02","boltPresent":false,"cotterPinPresent":true,"crackVisible":false,"confidence":0.9,"observation":"hole"}],"immediateHangarCommand":""}',
    ["UR-02"]
  );
  assert.equal(parsed.fasteners[0].cotterPinPresent, false);
});

test("second opinion merge keeps the more confident finding per fastener", () => {
  const merged = mergeVisionFindings(
    vision(seen("UL-01", { confidence: 0.4 }), seen("UR-02", { confidence: 0.95 })),
    vision(seen("UL-01", { confidence: 0.9, boltPresent: false }))
  );
  const ul = merged.fasteners.find((f) => f.code === "UL-01");
  const ur = merged.fasteners.find((f) => f.code === "UR-02");
  assert.equal(ul.boltPresent, false);
  assert.equal(ur.confidence, 0.95);
});

test("Stage 0 redacts badges, ITAR serials, SSNs and tail numbers locally", () => {
  const r = scrubSensitiveText(
    "Inspector A&P-449182 (SSN 412-88-9014) scanning Tail #N7379A (ITAR-994810) bolt UR-02"
  );
  assert.ok(!r.scrubbedText.includes("449182"));
  assert.ok(!r.scrubbedText.includes("412-88-9014"));
  assert.ok(!r.scrubbedText.includes("N7379A"));
  assert.ok(!r.scrubbedText.includes("994810"));
  assert.ok(r.scrubbedText.includes("UR-02"), "fastener codes must survive redaction");
  assert.equal(r.redactedCount, 4);
});

test("vision prompt never leaks record/telemetry state to the model", () => {
  const nodes = [node("UR-02", { boltInstalled: false, currentTorqueFtLbs: 0 })];
  const prompt = buildVisionPrompt({ blueprint: blueprint(nodes), source: "canvas_sim", scrubbedNote: "n" });
  assert.ok(prompt.includes("UR-02"));
  assert.ok(!/missing bolts?:\s*\d/i.test(prompt));
  assert.ok(!prompt.includes("0.0 ft-lbs"));
  assert.ok(!prompt.toLowerCase().includes("signed off"));
});

test("AI tools: a model can lock the interlock but can never unlock it against the rules", () => {
  const nodes = [node("UR-02", { boltInstalled: false })];
  const fused = fuseInspection({
    nodes,
    vision: vision(seen("UR-02", { boltPresent: false })),
    torqueSpecFtLbs: 45,
    source: "canvas_sim",
  });
  const decision = decideInterlock(fused);
  const log = [];
  const effects = {
    lock: (reason) => log.push(["lock", reason]),
    highlight: (c) => log.push(["hl", c]),
    overlay: (codes) => log.push(["ov", codes]),
  };
  const ctx = { blueprint: blueprint(nodes), fused, decision, effects };

  const unlock = executeTorqraTool("lockFlightReleaseInterlock", { locked: false }, ctx);
  assert.equal(unlock.accepted, false);
  assert.equal(unlock.result.interlockLocked, true);
  assert.equal(log.length, 0);

  const lock = executeTorqraTool("lockFlightReleaseInterlock", { locked: true, reason: "bolt" }, ctx);
  assert.equal(lock.accepted, true);
  assert.deepEqual(log[0], ["lock", "bolt"]);

  const bad = executeTorqraTool("highlightLaserReticle", { fastenerCode: "NOPE" }, ctx);
  assert.equal(bad.accepted, false);

  const spec = executeTorqraTool("lookupFastenerSpec", { fastenerCode: "UR-02" }, ctx);
  assert.equal(spec.result.inspectedState, "MISSING_RETENTION_BOLT");
});

test("thinking config never sends a setting the model family rejects", async () => {
  const { fastThinking } = await import("../lib/inspection-core.ts");
  assert.deepEqual(fastThinking("gemini-2.5-flash"), { thinkingBudget: 0 });
  assert.deepEqual(fastThinking("gemini-2.5-pro"), {});
  assert.deepEqual(fastThinking("gemini-3.5-flash-lite"), { thinkingLevel: "MINIMAL" });
  // 3.8 Flash rejects MINIMAL; 4.x rejects thinkingBudget entirely.
  assert.deepEqual(fastThinking("gemini-3.8-flash"), { thinkingLevel: "LOW" });
  assert.deepEqual(fastThinking("gemini-4-hydrogen"), { thinkingLevel: "LOW" });
});

test("locate: box_2d [ymin,xmin,ymax,xmax] on 0-1000 becomes frame percentages", async () => {
  const { parseLocateResponse } = await import("../lib/inspection-core.ts");
  const d = parseLocateResponse(
    '```json\n{"fasteners":[{"box_2d":[200,240,300,280],"label":"bolt"},{"box_2d":[5,5,1,1],"label":"bad"},{"box_2d":[1,2],"label":"short"}]}\n```'
  );
  assert.equal(d.length, 1);
  assert.equal(d[0].xPct, 26);
  assert.equal(d[0].yPct, 25);
  assert.equal(d[0].wPct, 4);
  assert.deepEqual(parseLocateResponse('[{"box_2d":[0,0,100,100],"label":"bolt"}]').length, 1);
  assert.deepEqual(parseLocateResponse("no json"), []);
});

test("locate: detections are assigned one-to-one to the nearest expected position", async () => {
  const { assignDetectionsToNodes } = await import("../lib/inspection-core.ts");
  const nodes = [
    { code: "UL-01", xPct: 26, yPct: 25 },
    { code: "UR-02", xPct: 74, yPct: 25 },
    { code: "LL-03", xPct: 26, yPct: 74 },
  ];
  const det = (x, y) => ({ xPct: x, yPct: y, wPct: 4, hPct: 8, label: "bolt" });
  const r = assignDetectionsToNodes([det(70, 30), det(30, 22), det(31, 20), det(95, 95)], nodes);
  assert.deepEqual(r["UR-02"], { xPct: 70, yPct: 30 });
  assert.deepEqual(r["UL-01"], { xPct: 30, yPct: 22 }); // closest of the two candidates wins
  assert.equal(r["LL-03"], undefined); // nothing near it; stray (95,95) ignored
});

test("voice: codes are spoken letter by letter and the summary leads with the worst defect", async () => {
  const { speakableCode, spokenSummary } = await import("../lib/inspection-core.ts");
  assert.equal(speakableCode("UR-02"), "U R zero two");
  assert.equal(speakableCode("PAD-05"), "P A D zero five");

  const nodes = [node("LL-03", { currentTorqueFtLbs: 18 }), node("UR-02")];
  const fused = fuseInspection({
    nodes,
    vision: vision(seen("LL-03"), seen("UR-02", { boltPresent: false })),
    torqueSpecFtLbs: 45,
    source: "camera",
  });
  const s = spokenSummary(decideInterlock(fused), fused);
  assert.ok(s.startsWith("Interlock locked."));
  assert.ok(s.indexOf("U R zero two") < s.indexOf("L L zero three"), "worst defect first");
  assert.ok(s.includes("record mismatch"));

  const ok = fuseInspection({ nodes: [node("UL-01")], vision: vision(seen("UL-01")), torqueSpecFtLbs: 45, source: "camera" });
  assert.match(spokenSummary(decideInterlock(ok), ok), /signature required/);
});

test("two-person release: one signer is not enough, and the same person cannot sign twice", async () => {
  const { releaseStage, validateAdditionalSignature } = await import("../lib/inspection-core.ts");
  const sig = (name, uid = null, verifiedIdentity = false) => ({
    name, uid, verifiedIdentity, provider: "x", signedAt: "t", frameHash: null,
  });
  assert.equal(releaseStage(false, []), "NOT_ELIGIBLE");
  assert.equal(releaseStage(true, []), "AWAITING_FIRST_SIGNATURE");
  const first = [sig("Alex Rivera")];
  assert.equal(releaseStage(true, first), "AWAITING_INDEPENDENT_SIGNATURE");
  // same person, different spacing/case
  assert.equal(validateAdditionalSignature(first, sig("  alex   RIVERA")).ok, false);
  assert.equal(validateAdditionalSignature(first, sig("Sam Okafor")).ok, true);
  assert.equal(releaseStage(true, [...first, sig("Sam Okafor")]), "RELEASED");
  // same Google account under a different display name is still the same person
  const g = [sig("Alex", "uid-1", true)];
  assert.equal(validateAdditionalSignature(g, sig("Someone Else", "uid-1", true)).ok, false);
  // can't follow a verified signature with an unverified one
  assert.equal(validateAdditionalSignature(g, sig("Sam Okafor", null, false)).ok, false);
  // a rules failure always wins over signatures
  assert.equal(releaseStage(false, [...first, sig("Sam Okafor")]), "NOT_ELIGIBLE");
});

test("record chain: verifies intact chains and pinpoints edits, deletions and reordering", async () => {
  const { sealRecord, verifyChain, CHAIN_GENESIS } = await import("../lib/inspection-core.ts");
  const chain = [];
  let prev = CHAIN_GENESIS;
  for (let seq = 0; seq < 4; seq++) {
    const r = await sealRecord({ stage: "VISION_REFLEX", status: seq === 3 ? "RELEASED" : "LOCKED", n: seq }, { chainId: "c1", seq, prevHash: prev });
    chain.push(r);
    prev = r.recordHash;
  }
  // Storage adds fields that are not attested; they must not break verification.
  const stored = chain.map((r) => ({ ...r, createdAt: { seconds: 1 }, inspectorUid: "u", id: "doc" }));
  const ok = await verifyChain(stored);
  assert.equal(ok.ok, true);
  assert.equal(ok.headHash, chain[3].recordHash);

  const edited = stored.map((r, i) => (i === 2 ? { ...r, status: "RELEASED" } : r));
  const e = await verifyChain(edited);
  assert.equal(e.ok, false);
  assert.equal(e.brokenAtSeq, 2);

  const deleted = stored.filter((_, i) => i !== 1);
  assert.equal((await verifyChain(deleted)).ok, false);

  // The latest N records only: the first link back is not checkable, the rest are.
  assert.equal((await verifyChain(stored.slice(2), true)).ok, true);
  assert.equal((await verifyChain(stored.slice(2), false)).ok, false);
});

test("latency stats: median and p90 from real samples only", async () => {
  const { latencyStats } = await import("../lib/inspection-core.ts");
  assert.deepEqual(latencyStats([]), { count: 0, medianMs: null, p90Ms: null });
  assert.deepEqual(latencyStats([300, 100, 200]), { count: 3, medianMs: 200, p90Ms: 300 });
  assert.equal(latencyStats([10, 20, 30, 40]).medianMs, 25);
  assert.equal(latencyStats([1, 2, 3, 4, 5, 6, 7, 8, 9, 100]).p90Ms, 9);
  assert.equal(latencyStats([NaN, -5, 50]).count, 1);
});

test("Cloud model chain: configured model first, fallbacks after, resting models skipped", () => {
  const fb = ["b", "c"];
  assert.deepEqual(cloudModelChain("a", {}, 0, fb), ["a", "b", "c"]);
  assert.deepEqual(cloudModelChain("b", {}, 0, fb), ["b", "c"]);
  assert.deepEqual(cloudModelChain("a", { a: 100 }, 50, fb), ["b", "c"]);
  assert.deepEqual(cloudModelChain("a", { a: 100 }, 150, fb), ["a", "b", "c"]);
  assert.deepEqual(cloudModelChain("a", { a: 9, b: 9, c: 9 }, 1, fb), ["a", "b", "c"]);
});

test("Cloud errors: overload, timeout and retired models fall back; App Check and network do not", () => {
  for (const m of [
    "[500 ] This model is currently experiencing high demand.",
    "[503 ] Deadline expired before operation could complete.",
    "Vision call (gemini-3.8-flash) timed out after 25s",
    "[404 ] This model models/gemini-2.5-flash is no longer available to new users.",
    "[400 ] Thinking level MINIMAL is not supported for this model.",
    "[429 ] Resource exhausted",
  ]) assert.equal(isRetryableCloudError(m), true, m);
  for (const m of [
    "[401 ] Firebase App Check token is invalid.",
    "Failed to fetch",
    "[403 ] The caller does not have permission",
    "Model output was not valid fastener JSON",
  ]) assert.equal(isRetryableCloudError(m), false, m);
});

test("Second opinion: the cloud referee overrules an overconfident on-device model", () => {
  const f = (code, ok, confidence) => ({ code, boltPresent: true, cotterPinPresent: ok, crackVisible: false, confidence, observation: "" });
  const nano = { fasteners: [f("UL-01", false, 0.95), f("UR-02", false, 0.95)], immediateHangarCommand: "" };
  const cloud = { fasteners: [f("UL-01", true, 0.9), f("UR-02", false, 0.4)], immediateHangarCommand: "x" };
  assert.deepEqual(visionReportedDefects(nano), ["UL-01", "UR-02"]);
  assert.deepEqual(visionReportedDefects(null), []);
  // default: more confident wins, so the 0.95 small-model claim would stand
  assert.equal(mergeVisionFindings(nano, cloud).fasteners.find((x) => x.code === "UL-01").cotterPinPresent, false);
  // referee: a confident cloud finding wins; an unsure one does not
  const merged = mergeVisionFindings(nano, cloud, { secondIsReferee: true, minConfidence: 0.6 });
  assert.equal(merged.fasteners.find((x) => x.code === "UL-01").cotterPinPresent, true);
  assert.equal(merged.fasteners.find((x) => x.code === "UR-02").confidence, 0.95);
});

test("cloudRestFor: a daily free-tier quota rests the model for every call kind until the server's retry time", async () => {
  const { cloudRestFor } = await import("../lib/inspection-core.ts");
  const daily =
    "You exceeded your current quota ... limit: 20, model: gemini-3-flash, description: Generate content requests per day limit exceeded on Free Tier.\nPlease retry in 4h38m58.442095623s.";
  const r = cloudRestFor(daily, 600000);
  assert.equal(r.allCalls, true);
  assert.equal(Math.round(r.ms / 1000), 4 * 3600 + 38 * 60 + 58);
  assert.deepEqual(cloudRestFor("requests per day limit exceeded", 600000), { ms: 6 * 3600 * 1000, allCalls: true });
  const minute = cloudRestFor("Generate content requests per minute limit exceeded. Please retry in 58s.", 600000);
  assert.deepEqual(minute, { ms: 58000, allCalls: false });
  assert.deepEqual(cloudRestFor("timed out after 15 s", 600000), { ms: 600000, allCalls: false });
});

test("shortCloudError: quota errors become one plain sentence", async () => {
  const { shortCloudError } = await import("../lib/inspection-core.ts");
  assert.match(shortCloudError("[429 ] You exceeded your current quota ... requests per day limit exceeded on Free Tier."), /used up/);
  assert.match(shortCloudError("[429 ] quota ... requests per minute limit exceeded"), /this minute/);
  assert.equal(shortCloudError("AI: Error fetching from https://x.googleapis.com/a: timed out"), "timed out");
});
