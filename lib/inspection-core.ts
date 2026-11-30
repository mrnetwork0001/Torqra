/**
 * Torqra inspection core: pure, deterministic logic with no Firebase or DOM dependencies.
 *
 * Design rule: AI models *observe* (is the bolt there? is the cotter pin there?), but the
 * flight-release decision is made here, by auditable rules. A model can always make the
 * interlock stricter (lock it); it can never unlock it while any rule says a fastener is unsafe.
 */

export type FastenerIntegrityState =
  | "VERIFIED_NOMINAL"
  | "UNVERIFIED"
  | "MISSING_COTTER_PIN"
  | "UNDER_TORQUED"
  | "MISSING_RETENTION_BOLT"
  | "STRUCTURAL_FRACTURE";

export interface HardwareFastenerNode {
  id: string;
  code: string;
  label: string;
  partNumber: string;
  /** Canvas normalized coordinates (0..100) */
  xPct: number;
  yPct: number;
  /** Simulated physical state (canvas mode only; in camera mode the camera is the source of truth). */
  boltInstalled: boolean;
  castleNutInstalled: boolean;
  cotterPinInstalled: boolean;
  hasStructuralCrack: boolean;
  /** Torque-wrench log reading for this fastener. A camera cannot see torque. */
  currentTorqueFtLbs: number;
  targetTorqueFtLbs: number;
  /** The paper/digital checklist claims this fastener is complete. Defaults to true. */
  checklistSignedOff?: boolean;
  faaReference: string;
}

export interface HardwareBlueprint {
  id: string;
  title: string;
  subtitle: string;
  airframeOrSystem: string;
  directiveCode: string;
  hangarEnvironment: string;
  realWorldIncidentSummary: string;
  defaultMechanicNote: string;
  nodes: HardwareFastenerNode[];
}

export type InspectionSourceKind = "canvas_sim" | "camera";

/** One fastener as reported by a vision model. */
export interface VisionFastenerFinding {
  code: string;
  boltPresent: boolean;
  cotterPinPresent: boolean;
  crackVisible: boolean;
  confidence: number;
  observation: string;
}

export interface VisionFindings {
  fasteners: VisionFastenerFinding[];
  immediateHangarCommand: string;
}

export type VerificationLevel =
  | "vision" // a model looked and was confident
  | "vision_low_confidence" // a model looked but was unsure
  | "rules_only" // no model result; simulated telemetry only
  | "unverified"; // no model result and nothing else to go on (camera mode)

export interface FusedFastenerResult {
  nodeId: string;
  code: string;
  label: string;
  partNumber: string;
  xPct: number;
  yPct: number;
  state: FastenerIntegrityState;
  /** What the record / telemetry says on its own. */
  ruleState: FastenerIntegrityState;
  /** What the model saw on its own (null when no usable finding). */
  visionState: FastenerIntegrityState | null;
  verification: VerificationLevel;
  visionConfidence: number | null;
  visionObservation: string | null;
  /** Checklist says complete, but the camera sees missing hardware. The door-plug failure mode. */
  recordMismatch: boolean;
  checklistSignedOff: boolean;
  colorHex: string;
  torqueReadout: string;
  actionRequired: string;
}

export type AirworthinessStatus =
  | "FLIGHT_RELEASE_LOCKED"
  | "CAUTION_TORQUE_DRIFT"
  | "AWAITING_VISUAL_VERIFICATION"
  | "AIRWORTHY_VERIFIED";

export interface InterlockDecision {
  locked: boolean;
  status: AirworthinessStatus;
  reasons: string[];
  verifiedCount: number;
  totalCount: number;
  counts: Record<FastenerIntegrityState, number>;
  mismatchCount: number;
}

export const STATE_SEVERITY: Record<FastenerIntegrityState, number> = {
  VERIFIED_NOMINAL: 0,
  UNVERIFIED: 1,
  MISSING_COTTER_PIN: 2,
  UNDER_TORQUED: 3,
  MISSING_RETENTION_BOLT: 4,
  STRUCTURAL_FRACTURE: 5,
};

export const DEFAULT_MIN_VISION_CONFIDENCE = 0.6;

/** Torque below this fraction of the spec is flagged. */
export const TORQUE_TOLERANCE_FRACTION = 0.92;

export function worseState(
  a: FastenerIntegrityState,
  b: FastenerIntegrityState
): FastenerIntegrityState {
  return STATE_SEVERITY[a] >= STATE_SEVERITY[b] ? a : b;
}

function isUnderTorqued(node: HardwareFastenerNode, minTorque?: number): boolean {
  const req = minTorque ?? node.targetTorqueFtLbs;
  return node.currentTorqueFtLbs < req * TORQUE_TOLERANCE_FRACTION;
}

/** State from the simulated physical hardware + torque log (canvas mode ground truth). */
export function computeNodeState(
  node: HardwareFastenerNode,
  minTorqueThreshold?: number
): FastenerIntegrityState {
  if (node.hasStructuralCrack) return "STRUCTURAL_FRACTURE";
  if (!node.boltInstalled) return "MISSING_RETENTION_BOLT";
  if (isUnderTorqued(node, minTorqueThreshold)) return "UNDER_TORQUED";
  if (!node.cotterPinInstalled || !node.castleNutInstalled) return "MISSING_COTTER_PIN";
  return "VERIFIED_NOMINAL";
}

/** State from the records alone (camera mode): only torque is knowable without looking. */
export function computeRecordState(
  node: HardwareFastenerNode,
  minTorqueThreshold?: number
): FastenerIntegrityState {
  return isUnderTorqued(node, minTorqueThreshold) ? "UNDER_TORQUED" : "VERIFIED_NOMINAL";
}

export function visionFindingToState(f: VisionFastenerFinding): FastenerIntegrityState {
  if (f.crackVisible) return "STRUCTURAL_FRACTURE";
  if (!f.boltPresent) return "MISSING_RETENTION_BOLT";
  if (!f.cotterPinPresent) return "MISSING_COTTER_PIN";
  return "VERIFIED_NOMINAL";
}

export function stateColor(state: FastenerIntegrityState): string {
  switch (state) {
    case "VERIFIED_NOMINAL":
      return "#10B981";
    case "UNVERIFIED":
      return "#94A3B8";
    case "UNDER_TORQUED":
    case "MISSING_COTTER_PIN":
      return "#F59E0B";
    default:
      return "#EF4444";
  }
}

function actionFor(
  node: HardwareFastenerNode,
  state: FastenerIntegrityState,
  torqueSpec: number,
  verification: VerificationLevel
): string {
  switch (state) {
    case "STRUCTURAL_FRACTURE":
      return `Crack indication on ${node.code}: stop work, NDT inspection required`;
    case "MISSING_RETENTION_BOLT":
      return `Install ${node.partNumber} bolt, torque to ${torqueSpec} ft-lbs, install cotter pin`;
    case "UNDER_TORQUED":
      return `Re-torque ${node.code} from ${node.currentTorqueFtLbs.toFixed(1)} to ${torqueSpec} ft-lbs`;
    case "MISSING_COTTER_PIN":
      return `Install split cotter pin through castellated nut on ${node.code}`;
    case "UNVERIFIED":
      return verification === "vision_low_confidence"
        ? `Model unsure about ${node.code}: re-aim camera or inspect by hand`
        : `${node.code} not visually verified yet`;
    default:
      return verification === "rules_only"
        ? `Telemetry nominal; awaiting visual verification`
        : `Visually verified: bolt + cotter pin present, ${node.currentTorqueFtLbs.toFixed(1)} ft-lbs logged`;
  }
}

/**
 * Combines what the model saw with what the records say. The final state is always the
 * *worse* of the two, and any disagreement is surfaced instead of being silently resolved.
 */
export function fuseInspection(params: {
  nodes: HardwareFastenerNode[];
  vision: VisionFindings | null;
  torqueSpecFtLbs: number;
  source: InspectionSourceKind;
  minConfidence?: number;
}): FusedFastenerResult[] {
  const minConf = params.minConfidence ?? DEFAULT_MIN_VISION_CONFIDENCE;
  const byCode = new Map<string, VisionFastenerFinding>();
  for (const f of params.vision?.fasteners ?? []) byCode.set(f.code.toUpperCase(), f);

  return params.nodes.map((node) => {
    const signedOff = node.checklistSignedOff ?? true;
    const ruleState =
      params.source === "canvas_sim"
        ? computeNodeState(node, params.torqueSpecFtLbs)
        : computeRecordState(node, params.torqueSpecFtLbs);

    const finding = byCode.get(node.code.toUpperCase()) ?? null;
    let verification: VerificationLevel;
    let visionState: FastenerIntegrityState | null = null;
    let state: FastenerIntegrityState;

    if (finding && finding.confidence >= minConf) {
      verification = "vision";
      visionState = visionFindingToState(finding);
      // Torque is invisible to a camera, so a nominal-looking bolt still inherits torque findings.
      state = worseState(visionState, ruleState);
    } else if (finding) {
      verification = "vision_low_confidence";
      visionState = visionFindingToState(finding);
      // An unsure "missing" is still treated as missing; an unsure "fine" is not trusted.
      state = worseState(
        worseState(ruleState, "UNVERIFIED"),
        STATE_SEVERITY[visionState] > STATE_SEVERITY.UNVERIFIED ? visionState : "UNVERIFIED"
      );
    } else if (params.source === "canvas_sim") {
      verification = "rules_only";
      state = ruleState;
    } else {
      verification = "unverified";
      state = worseState(ruleState, "UNVERIFIED");
    }

    const visionSeesMissingHardware =
      visionState === "MISSING_RETENTION_BOLT" || visionState === "MISSING_COTTER_PIN";
    const recordMismatch = signedOff && visionSeesMissingHardware;

    return {
      nodeId: node.id,
      code: node.code,
      label: node.label,
      partNumber: node.partNumber,
      xPct: node.xPct,
      yPct: node.yPct,
      state,
      ruleState,
      visionState,
      verification,
      visionConfidence: finding ? finding.confidence : null,
      visionObservation: finding ? finding.observation : null,
      recordMismatch,
      checklistSignedOff: signedOff,
      colorHex: stateColor(state),
      torqueReadout:
        state === "MISSING_RETENTION_BOLT"
          ? "no bolt"
          : `${node.currentTorqueFtLbs.toFixed(1)} / ${params.torqueSpecFtLbs.toFixed(0)} ft-lbs`,
      actionRequired: actionFor(node, state, params.torqueSpecFtLbs, verification),
    };
  });
}

/** Deterministic flight-release decision. Fail-safe: no visual proof, no release. */
export function decideInterlock(fused: FusedFastenerResult[]): InterlockDecision {
  const counts: Record<FastenerIntegrityState, number> = {
    VERIFIED_NOMINAL: 0,
    UNVERIFIED: 0,
    MISSING_COTTER_PIN: 0,
    UNDER_TORQUED: 0,
    MISSING_RETENTION_BOLT: 0,
    STRUCTURAL_FRACTURE: 0,
  };
  for (const f of fused) counts[f.state]++;

  const reasons: string[] = [];
  const mismatches = fused.filter((f) => f.recordMismatch);
  for (const m of mismatches) {
    reasons.push(`${m.code}: checklist signed off, but the camera sees missing hardware`);
  }
  for (const f of fused) {
    if (f.state === "STRUCTURAL_FRACTURE") reasons.push(`${f.code}: crack indication`);
    if (f.state === "MISSING_RETENTION_BOLT" && !f.recordMismatch)
      reasons.push(`${f.code}: retaining bolt missing`);
    if (f.state === "UNDER_TORQUED") reasons.push(`${f.code}: below torque spec`);
    if (f.state === "MISSING_COTTER_PIN" && !f.recordMismatch)
      reasons.push(`${f.code}: cotter pin missing`);
    if (!f.checklistSignedOff) reasons.push(`${f.code}: checklist item still open`);
  }
  const notVisuallyVerified = fused.filter((f) => f.verification !== "vision");
  if (notVisuallyVerified.length > 0) {
    reasons.push(
      `${notVisuallyVerified.length} fastener(s) not visually verified by a model (${notVisuallyVerified
        .map((f) => f.code)
        .join(", ")})`
    );
  }

  let status: AirworthinessStatus;
  if (
    counts.STRUCTURAL_FRACTURE > 0 ||
    counts.MISSING_RETENTION_BOLT > 0 ||
    mismatches.length > 0
  ) {
    status = "FLIGHT_RELEASE_LOCKED";
  } else if (counts.UNDER_TORQUED > 0 || counts.MISSING_COTTER_PIN > 0) {
    status = "CAUTION_TORQUE_DRIFT";
  } else if (
    counts.UNVERIFIED > 0 ||
    notVisuallyVerified.length > 0 ||
    fused.some((f) => !f.checklistSignedOff)
  ) {
    status = "AWAITING_VISUAL_VERIFICATION";
  } else {
    status = "AIRWORTHY_VERIFIED";
  }

  return {
    locked: status !== "AIRWORTHY_VERIFIED",
    status,
    reasons,
    verifiedCount: fused.filter(
      (f) => f.state === "VERIFIED_NOMINAL" && f.verification === "vision"
    ).length,
    totalCount: fused.length,
    counts,
    mismatchCount: mismatches.length,
  };
}

/**
 * Escalation score for waking the cloud cortex. The cloud is asked for help when there is a
 * defect to explain, or when the on-device model was unsure and a second look is worth paying for.
 */
export function computeEscalationScore(fused: FusedFastenerResult[]): number {
  let score = 0.1;
  for (const f of fused) {
    if (f.recordMismatch) score = Math.max(score, 0.98);
    if (f.state === "STRUCTURAL_FRACTURE" || f.state === "MISSING_RETENTION_BOLT")
      score = Math.max(score, 0.96);
    if (f.state === "UNDER_TORQUED" || f.state === "MISSING_COTTER_PIN")
      score = Math.max(score, 0.84);
    if (f.verification === "vision_low_confidence") score = Math.max(score, 0.78);
    if (f.verification === "rules_only" || f.verification === "unverified")
      score = Math.max(score, 0.4);
  }
  return score;
}

/** Stable signature of the defect picture, so the cloud is not re-asked about the same thing. */
export function defectSignature(fused: FusedFastenerResult[]): string {
  return fused
    .map((f) => `${f.code}:${f.state}:${f.recordMismatch ? "M" : ""}:${f.verification}`)
    .join("|");
}

/** Rule-based remediation steps. Shown regardless of whether any model is available. */
export function buildRemediationSteps(
  fused: FusedFastenerResult[],
  torqueSpecFtLbs: number
): string[] {
  const steps: string[] = [];
  for (const f of fused) {
    if (f.state === "VERIFIED_NOMINAL") continue;
    steps.push(`${f.code}: ${f.actionRequired}`);
  }
  if (steps.length > 0) {
    steps.push(
      `Re-scan with Torqra after rework. Release requires every fastener visually verified and at or above ${torqueSpecFtLbs} ft-lbs.`
    );
  }
  return steps;
}

// ---------------------------------------------------------------------------
// Stage 0: deterministic on-device redaction (runs before any model call)
// ---------------------------------------------------------------------------

export interface ScrubResult {
  scrubbedText: string;
  redactedCount: number;
  typesFound: string[];
}

const SCRUB_PATTERNS: Array<{ label: string; regex: RegExp; replacement: string }> = [
  { label: "A&P license", regex: /\bA&P-\d{4,9}\b/gi, replacement: "[REDACTED_AP_BADGE]" },
  { label: "ITAR serial", regex: /\bITAR-\d{4,9}\b/gi, replacement: "[REDACTED_ITAR_SERIAL]" },
  { label: "SSN", regex: /\b\d{3}-\d{2}-\d{4}\b/g, replacement: "[REDACTED_SSN]" },
  {
    label: "Tail number",
    regex: /#?\bN[1-9][0-9]{0,4}[A-HJ-NP-Z]{0,2}\b/g,
    replacement: "[REDACTED_TAIL]",
  },
  {
    label: "API key",
    regex: /\b(?:AIza[0-9A-Za-z_-]{20,}|sk-[0-9A-Za-z]{16,})\b/g,
    replacement: "[REDACTED_KEY]",
  },
];

export function scrubSensitiveText(rawText: string): ScrubResult {
  const typesFound: string[] = [];
  let redactedCount = 0;
  let scrubbedText = rawText;
  for (const p of SCRUB_PATTERNS) {
    const matches = scrubbedText.match(p.regex);
    if (matches && matches.length > 0) {
      redactedCount += matches.length;
      if (!typesFound.includes(p.label)) typesFound.push(p.label);
      scrubbedText = scrubbedText.replace(p.regex, p.replacement);
    }
  }
  return { scrubbedText, redactedCount, typesFound };
}

// ---------------------------------------------------------------------------
// Vision prompt + response handling
// ---------------------------------------------------------------------------

/** Plain JSON Schema, used as the on-device `responseConstraint` (Chrome Prompt API). */
export const VISION_JSON_SCHEMA = {
  type: "object",
  properties: {
    fasteners: {
      type: "array",
      items: {
        type: "object",
        properties: {
          code: { type: "string" },
          boltPresent: { type: "boolean" },
          cotterPinPresent: { type: "boolean" },
          crackVisible: { type: "boolean" },
          confidence: { type: "number" },
          observation: { type: "string" },
        },
        required: [
          "code",
          "boltPresent",
          "cotterPinPresent",
          "crackVisible",
          "confidence",
          "observation",
        ],
      },
    },
    immediateHangarCommand: { type: "string" },
  },
  required: ["fasteners", "immediateHangarCommand"],
} as const;

export function describePosition(xPct: number, yPct: number): string {
  const v = yPct < 40 ? "upper" : yPct > 60 ? "lower" : "middle";
  const h = xPct < 40 ? "left" : xPct > 60 ? "right" : "center";
  if (v === "middle" && h === "center") return "center";
  return `${v}-${h}`;
}

/**
 * Builds the vision prompt. It deliberately contains NO record or telemetry state: the model
 * must judge each fastener from pixels alone, or the cross-check would be meaningless.
 */
export function buildVisionPrompt(params: {
  blueprint: HardwareBlueprint;
  source: InspectionSourceKind;
  scrubbedNote: string;
}): string {
  const list = params.blueprint.nodes
    .map((n) => `- ${n.code} (${describePosition(n.xPct, n.yPct)} of the image): ${n.label}`)
    .join("\n");
  const looks =
    params.source === "canvas_sim"
      ? [
          "This is a rendered inspection view. Each fastener sits on a round mounting pad labelled with its code.",
          "An installed bolt is a hexagonal head with a round shank in the middle.",
          "A missing bolt is an empty dark hole with nothing in it.",
          "An installed cotter pin is a bright straight bar crossing the bolt head.",
          "A crack is a jagged line running across the pad.",
        ].join(" ")
      : [
          "This is a live camera photo of a hardware test panel aligned to the labelled guide marks.",
          "Judge each labelled position: is a bolt head (or nut) actually installed in the hole,",
          "is a split cotter pin (a small bent wire through the nut or bolt end) visible,",
          "and is any crack visible in the surrounding material? If the position is blurry, blocked or",
          "out of frame, give low confidence instead of guessing.",
        ].join(" ");

  return [
    `You are an aircraft hardware inspection assistant checking: ${params.blueprint.title}.`,
    looks,
    "Fasteners to check:",
    list,
    "For EVERY fastener listed, report boltPresent, cotterPinPresent, crackVisible, a confidence from 0 to 1,",
    "and a short observation (under 12 words) describing what you actually see.",
    "Report only what is visible in the image. Do not assume hardware is installed.",
    `Then give one immediateHangarCommand sentence for the mechanic. Mechanic note: "${params.scrubbedNote}"`,
    "Respond with JSON only.",
  ].join("\n");
}

function toBool(v: unknown): boolean | null {
  if (typeof v === "boolean") return v;
  if (v === "true") return true;
  if (v === "false") return false;
  return null;
}

/**
 * Parses and validates model output. Tolerates code fences and surrounding prose (small
 * on-device models sometimes add them). Returns null when the output is unusable.
 */
export function parseVisionResponse(
  text: string,
  validCodes: string[]
): VisionFindings | null {
  if (!text) return null;
  let body = text.trim();
  const fence = body.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence) body = fence[1].trim();
  const start = body.indexOf("{");
  const end = body.lastIndexOf("}");
  if (start === -1 || end <= start) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(body.slice(start, end + 1));
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== "object") return null;
  const obj = parsed as Record<string, unknown>;
  if (!Array.isArray(obj.fasteners)) return null;

  const allowed = new Set(validCodes.map((c) => c.toUpperCase()));
  const seen = new Set<string>();
  const fasteners: VisionFastenerFinding[] = [];
  for (const raw of obj.fasteners) {
    if (!raw || typeof raw !== "object") continue;
    const r = raw as Record<string, unknown>;
    const code = typeof r.code === "string" ? r.code.trim().toUpperCase() : "";
    if (!allowed.has(code) || seen.has(code)) continue;
    const boltPresent = toBool(r.boltPresent);
    const cotterPinPresent = toBool(r.cotterPinPresent);
    const crackVisible = toBool(r.crackVisible);
    if (boltPresent === null || cotterPinPresent === null || crackVisible === null) continue;
    const confNum = typeof r.confidence === "number" ? r.confidence : Number(r.confidence);
    const confidence = Number.isFinite(confNum) ? Math.min(1, Math.max(0, confNum)) : 0;
    seen.add(code);
    fasteners.push({
      code,
      boltPresent,
      // A cotter pin cannot be present without a bolt.
      cotterPinPresent: boltPresent && cotterPinPresent,
      crackVisible,
      confidence,
      observation: typeof r.observation === "string" ? r.observation.slice(0, 160) : "",
    });
  }
  if (fasteners.length === 0) return null;
  return {
    fasteners,
    immediateHangarCommand:
      typeof obj.immediateHangarCommand === "string"
        ? obj.immediateHangarCommand.slice(0, 300)
        : "",
  };
}

/** Codes of fasteners a model reports as defective: no bolt, no cotter pin, or a crack. */
export function visionReportedDefects(findings: VisionFindings | null): string[] {
  return (findings?.fasteners ?? [])
    .filter((f) => !f.boltPresent || !f.cotterPinPresent || f.crackVisible)
    .map((f) => f.code);
}

/**
 * Merges a second opinion over a first one, per fastener. By default the more confident finding
 * wins. With secondIsReferee (the cloud model checking the small on-device model), the second
 * opinion wins wherever it is itself confident: a small model's self-reported confidence is not
 * a reason to overrule a far stronger model looking at the same frame.
 */
export function mergeVisionFindings(
  first: VisionFindings | null,
  second: VisionFindings | null,
  opts: { secondIsReferee?: boolean; minConfidence?: number } = {}
): VisionFindings | null {
  if (!first) return second;
  if (!second) return first;
  const minConf = opts.minConfidence ?? DEFAULT_MIN_VISION_CONFIDENCE;
  const map = new Map<string, VisionFastenerFinding>();
  for (const f of first.fasteners) map.set(f.code, f);
  for (const f of second.fasteners) {
    const prev = map.get(f.code);
    const refereeWins = opts.secondIsReferee && f.confidence >= minConf;
    if (!prev || refereeWins || f.confidence >= prev.confidence) map.set(f.code, f);
  }
  return {
    fasteners: Array.from(map.values()),
    immediateHangarCommand: second.immediateHangarCommand || first.immediateHangarCommand,
  };
}

// ---------------------------------------------------------------------------
// Cloud cortex tools: executed by the app, guarded by the rules above
// ---------------------------------------------------------------------------

export interface ToolEffects {
  lock(reason: string, fasteners: string[]): void;
  highlight(code: string, severity: string): void;
  overlay(codes: string[], steps: string[]): void;
}

export interface ToolExecution {
  name: string;
  args: Record<string, unknown>;
  result: Record<string, unknown>;
  accepted: boolean;
}

function asStringArray(v: unknown): string[] {
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
}

export function executeTorqraTool(
  name: string,
  args: Record<string, unknown>,
  ctx: {
    blueprint: HardwareBlueprint;
    fused: FusedFastenerResult[];
    decision: InterlockDecision;
    effects: ToolEffects;
  }
): ToolExecution {
  const codes = new Set(ctx.fused.map((f) => f.code));
  const done = (result: Record<string, unknown>, accepted = true): ToolExecution => ({
    name,
    args,
    result,
    accepted,
  });

  switch (name) {
    case "lockFlightReleaseInterlock": {
      const wantLocked = toBool(args.locked) ?? true;
      const reason = typeof args.reason === "string" ? args.reason : "Requested by cloud cortex";
      const affected = asStringArray(args.affectedFasteners).filter((c) => codes.has(c));
      if (wantLocked) {
        ctx.effects.lock(reason, affected);
        return done({ interlockLocked: true, note: "Interlock locked." });
      }
      if (ctx.decision.locked) {
        return done(
          {
            interlockLocked: true,
            error:
              "Unlock refused: the deterministic airworthiness rules still block release. A model cannot unlock the interlock.",
            blockingReasons: ctx.decision.reasons,
          },
          false
        );
      }
      return done({ interlockLocked: false, note: "Rules already allow release; no change." });
    }
    case "highlightLaserReticle": {
      const code = typeof args.fastenerCode === "string" ? args.fastenerCode : "";
      if (!codes.has(code)) {
        return done({ error: `Unknown fastener code "${code}". Valid: ${Array.from(codes).join(", ")}` }, false);
      }
      const severity = typeof args.severity === "string" ? args.severity : "CAUTION_AMBER";
      ctx.effects.highlight(code, severity);
      return done({ highlighted: code, severity });
    }
    case "synthesizeRepairOverlaySchematic": {
      const targets = asStringArray(args.targetFastenerCodes).filter((c) => codes.has(c));
      const steps = asStringArray(args.steps).slice(0, 6);
      if (targets.length === 0) {
        return done({ error: "No valid targetFastenerCodes given." }, false);
      }
      ctx.effects.overlay(targets, steps);
      return done({ overlayRenderedFor: targets, stepCount: steps.length });
    }
    case "lookupFastenerSpec": {
      const code = typeof args.fastenerCode === "string" ? args.fastenerCode : "";
      const node = ctx.blueprint.nodes.find((n) => n.code === code);
      const fused = ctx.fused.find((f) => f.code === code);
      if (!node || !fused) {
        return done({ error: `Unknown fastener code "${code}".` }, false);
      }
      return done({
        code: node.code,
        label: node.label,
        partNumber: node.partNumber,
        targetTorqueFtLbs: node.targetTorqueFtLbs,
        loggedTorqueFtLbs: node.currentTorqueFtLbs,
        reference: node.faaReference,
        inspectedState: fused.state,
        verification: fused.verification,
        checklistSignedOff: fused.checklistSignedOff,
        recordMismatch: fused.recordMismatch,
      });
    }
    default:
      return done({ error: `Unknown tool "${name}".` }, false);
  }
}

// ---------------------------------------------------------------------------
// Model configuration
// ---------------------------------------------------------------------------

export interface FastThinkingConfig {
  thinkingBudget?: number;
  thinkingLevel?: "MINIMAL" | "LOW";
}

/**
 * Lowest-latency thinking setting each model family accepts (per Firebase AI Logic docs):
 * 2.5 Flash/Flash-Lite can disable thinking with budget 0; 3.x Flash-Lite allows MINIMAL;
 * 3.6+ Flash and 4.x reject MINIMAL (and 4.x rejects thinkingBudget with a 400), so LOW is used.
 */
export function fastThinking(model: string): FastThinkingConfig {
  const m = model.toLowerCase();
  if (/^gemini-2\.5-flash/.test(m)) return { thinkingBudget: 0 };
  if (/^gemini-2\.5/.test(m)) return {};
  if (/^gemini-3\.\d+-flash-lite/.test(m)) return { thinkingLevel: "MINIMAL" };
  return { thinkingLevel: "LOW" };
}

/**
 * Cloud models tried, in order, after the Remote Config model when a cloud call is overloaded,
 * timed out or the model is retired. Release never depends on which one answered: the rules decide.
 */
export const CLOUD_FALLBACK_MODELS = ["gemini-3-flash-preview", "gemini-3.5-flash-lite", "gemini-flash-lite-latest"];

/**
 * The order to try cloud models in: the configured one first, then the fallbacks, skipping any
 * that failed recently (sickUntil holds epoch ms). If every model is resting, try them all again.
 */
export function cloudModelChain(
  primary: string,
  sickUntil: Record<string, number> = {},
  nowMs: number = Date.now(),
  fallbacks: string[] = CLOUD_FALLBACK_MODELS
): string[] {
  const chain = [primary, ...fallbacks.filter((m) => m !== primary)];
  const healthy = chain.filter((m) => (sickUntil[m] ?? 0) <= nowMs);
  return healthy.length > 0 ? healthy : chain;
}

/**
 * True when another model might succeed where this one failed: overload, timeouts, quota, or a
 * model that is retired or rejects this request's settings. Not for App Check, auth or network
 * errors, which would fail the same way on every model.
 */
export function isRetryableCloudError(message: string): boolean {
  if (/app check|permission|unauthenticated|api key|failed to fetch|network/i.test(message)) return false;
  return /timed out|deadline|high demand|overloaded|unavailable|resource.?exhausted|quota|no longer available|not found for api version|not supported for (?:this model|generatecontent)|\[\s*(?:404|429|500|502|503|504)\b/i.test(
    message
  );
}

/**
 * A cloud error short enough to show on a card. Quota errors from the Gemini API run to several
 * hundred characters of links and metric names; the inspector needs to know what it means.
 */
export function shortCloudError(message: string): string {
  if (/per day/i.test(message) && /quota|429/i.test(message)) {
    return "Cloud quota for today is used up on this project's Gemini tier. On-device reads still work; the cloud returns when the quota resets.";
  }
  if (/per minute/i.test(message) && /quota|429/i.test(message)) {
    return "Cloud rate limit reached for this minute. The next scan retries.";
  }
  return message.replace(/^(?:FirebaseError: )?AI: Error fetching from \S+: /, "").slice(0, 220);
}

export interface CloudRest {
  /** How long to leave the model alone. */
  ms: number;
  /** A per-day quota is per project and model, so the model rests for every kind of call. */
  allCalls: boolean;
}

/**
 * How long a failed cloud model should rest. A free-tier daily quota ("requests per day")
 * stays exhausted for hours: retrying it every few minutes only adds a failing request to
 * every scan. The server says when to retry ("Please retry in 4h38m58s"); use that when given.
 */
export function cloudRestFor(message: string, defaultMs: number): CloudRest {
  const daily = /per day|PerDay/i.test(message);
  const m = message.match(/retry in\s+(?:(\d+)h)?\s*(?:(\d+)m(?!s))?\s*(?:([\d.]+)s)?/i);
  const told = m && (m[1] || m[2] || m[3]) ? ((+(m[1] || 0) * 60 + +(m[2] || 0)) * 60 + +(m[3] || 0)) * 1000 : 0;
  if (daily) return { ms: told > 0 ? told : 6 * 60 * 60 * 1000, allCalls: true };
  if (told > 0) return { ms: Math.max(told, 30 * 1000), allCalls: false };
  return { ms: defaultMs, allCalls: false };
}

// ---------------------------------------------------------------------------
// Fastener localization (cloud calibration for camera mode)
// ---------------------------------------------------------------------------

export interface FastenerDetection {
  /** Box centre and size, as percentages of the frame (0..100). */
  xPct: number;
  yPct: number;
  wPct: number;
  hPct: number;
  label: string;
}

/** JSON Schema for the locate call: Gemini's documented box_2d format. */
export const LOCATE_JSON_SCHEMA = {
  type: "object",
  properties: {
    fasteners: {
      type: "array",
      items: {
        type: "object",
        properties: {
          box_2d: { type: "array", items: { type: "integer" } },
          label: { type: "string" },
        },
        required: ["box_2d", "label"],
      },
    },
  },
  required: ["fasteners"],
} as const;

export function buildLocatePrompt(expectedCount: number): string {
  return [
    `This photo shows a hardware test panel with ${expectedCount} fastener positions.`,
    "Detect every fastener position: installed bolt heads or nuts AND empty bolt holes (a missing bolt is still a position).",
    "Ignore drawn guide circles, text labels, screws used to hold the panel itself, and anything off the panel.",
    "Return each as box_2d [ymin, xmin, ymax, xmax] normalized to 0-1000, with a short label such as 'bolt' or 'empty hole'.",
  ].join(" ");
}

/** Parses Gemini box_2d output ([ymin, xmin, ymax, xmax] on a 0-1000 scale) into frame percentages. */
export function parseLocateResponse(text: string): FastenerDetection[] {
  if (!text) return [];
  let body = text.trim();
  const fence = body.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence) body = fence[1].trim();
  let parsed: unknown;
  try {
    const start = body.search(/[[{]/);
    parsed = JSON.parse(start >= 0 ? body.slice(start) : body);
  } catch {
    return [];
  }
  const list = Array.isArray(parsed)
    ? parsed
    : parsed && typeof parsed === "object" && Array.isArray((parsed as { fasteners?: unknown }).fasteners)
    ? (parsed as { fasteners: unknown[] }).fasteners
    : [];
  const out: FastenerDetection[] = [];
  for (const item of list) {
    if (!item || typeof item !== "object") continue;
    const box = (item as { box_2d?: unknown }).box_2d;
    if (!Array.isArray(box) || box.length !== 4 || !box.every((n) => typeof n === "number" && Number.isFinite(n))) continue;
    const [ymin, xmin, ymax, xmax] = (box as number[]).map((n) => Math.min(1000, Math.max(0, n)));
    if (ymax <= ymin || xmax <= xmin) continue;
    out.push({
      xPct: (xmin + xmax) / 20,
      yPct: (ymin + ymax) / 20,
      wPct: (xmax - xmin) / 10,
      hPct: (ymax - ymin) / 10,
      label: String((item as { label?: unknown }).label ?? "").slice(0, 40),
    });
  }
  return out;
}

/**
 * Matches detections to fastener codes, one-to-one, by nearest distance to each code's
 * expected layout position (greedy over all pairs, closest first). Detections further than
 * `maxDistancePct` from every expected position are ignored as stray hardware.
 */
export function assignDetectionsToNodes(
  detections: FastenerDetection[],
  nodes: Array<Pick<HardwareFastenerNode, "code" | "xPct" | "yPct">>,
  maxDistancePct = 30
): Record<string, { xPct: number; yPct: number }> {
  const pairs: Array<{ code: string; d: number; det: number }> = [];
  nodes.forEach((n) =>
    detections.forEach((det, i) => {
      // Frame is 2:1 (width:height), so 1% of width is twice as far as 1% of height.
      // Distance is measured in percent-of-height units.
      const d = Math.hypot((det.xPct - n.xPct) * 2, det.yPct - n.yPct);
      if (d <= maxDistancePct) pairs.push({ code: n.code, d, det: i });
    })
  );
  pairs.sort((a, b) => a.d - b.d);
  const usedCodes = new Set<string>();
  const usedDets = new Set<number>();
  const result: Record<string, { xPct: number; yPct: number }> = {};
  for (const p of pairs) {
    if (usedCodes.has(p.code) || usedDets.has(p.det)) continue;
    usedCodes.add(p.code);
    usedDets.add(p.det);
    result[p.code] = {
      xPct: Math.round(detections[p.det].xPct * 10) / 10,
      yPct: Math.round(detections[p.det].yPct * 10) / 10,
    };
  }
  return result;
}

// ---------------------------------------------------------------------------
// Hands-free voice readout
// ---------------------------------------------------------------------------

const DIGIT_WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];

/** "UR-02" becomes "U R zero two", so speech engines don't read it as a word or a number. */
export function speakableCode(code: string): string {
  return code
    .replace(/-/g, " ")
    .split("")
    .map((ch) => (/[0-9]/.test(ch) ? ` ${DIGIT_WORDS[Number(ch)]} ` : /[A-Z]/.test(ch) ? ` ${ch} ` : ch))
    .join("")
    .replace(/\s+/g, " ")
    .trim();
}

const SPOKEN_STATE: Partial<Record<FastenerIntegrityState, string>> = {
  STRUCTURAL_FRACTURE: "crack indication",
  MISSING_RETENTION_BOLT: "bolt missing",
  UNDER_TORQUED: "below torque spec",
  MISSING_COTTER_PIN: "cotter pin missing",
  UNVERIFIED: "not verified",
};

/** Short spoken status for a mechanic with gloves on. Only states what the rules decided. */
export function spokenSummary(decision: InterlockDecision, fused: FusedFastenerResult[]): string {
  if (!decision.locked) {
    return `All ${decision.totalCount} fasteners visually verified. Rules pass. Inspector signature required to release.`;
  }
  const problems = fused
    .filter((f) => f.state !== "VERIFIED_NOMINAL" || f.recordMismatch)
    .sort((a, b) => STATE_SEVERITY[b.state] - STATE_SEVERITY[a.state])
    .slice(0, 3)
    .map(
      (f) =>
        `${speakableCode(f.code)}, ${SPOKEN_STATE[f.state] ?? "check"}${f.recordMismatch ? ", record mismatch" : ""}`
    );
  const more = fused.filter((f) => f.state !== "VERIFIED_NOMINAL").length - problems.length;
  return [
    "Interlock locked.",
    problems.join(". ") + ".",
    more > 0 ? `${more} more not cleared.` : "",
  ]
    .filter(Boolean)
    .join(" ");
}

// ---------------------------------------------------------------------------
// Two-person release (Required Inspection Item style)
// ---------------------------------------------------------------------------

/** Signatures needed to release a flight-critical assembly: the inspector plus an independent second inspector. */
export const DEFAULT_REQUIRED_SIGNATURES = 2;

export interface InspectorSignature {
  name: string;
  uid: string | null;
  provider: string;
  /** Google-verified identity (false = local demo signature). */
  verifiedIdentity: boolean;
  signedAt: string;
  /** SHA-256 of the frame the signer was looking at. */
  frameHash: string | null;
}

export type ReleaseStage = "NOT_ELIGIBLE" | "AWAITING_FIRST_SIGNATURE" | "AWAITING_INDEPENDENT_SIGNATURE" | "RELEASED";

/** Same person = same uid, or (local demo) the same name ignoring case and spacing. */
export function signerKey(s: Pick<InspectorSignature, "uid" | "name">): string {
  return s.uid ? `uid:${s.uid}` : `name:${s.name.trim().toLowerCase().replace(/\s+/g, " ")}`;
}

export function releaseStage(
  rulesPass: boolean,
  signatures: InspectorSignature[],
  required = DEFAULT_REQUIRED_SIGNATURES
): ReleaseStage {
  if (!rulesPass) return "NOT_ELIGIBLE";
  const distinct = new Set(signatures.map(signerKey)).size;
  if (distinct >= required) return "RELEASED";
  return distinct === 0 ? "AWAITING_FIRST_SIGNATURE" : "AWAITING_INDEPENDENT_SIGNATURE";
}

/** Rejects a signature that would not count: same person twice, or mixing verified and unverified identities. */
export function validateAdditionalSignature(
  existing: InspectorSignature[],
  candidate: Pick<InspectorSignature, "uid" | "name" | "verifiedIdentity">
): { ok: true } | { ok: false; reason: string } {
  if (candidate.name.trim().length < 2) return { ok: false, reason: "Enter the inspector's full name." };
  const key = signerKey(candidate);
  if (existing.some((s) => signerKey(s) === key)) {
    return {
      ok: false,
      reason: "The independent inspection must be signed by a different person than the first signature.",
    };
  }
  if (existing.some((s) => s.verifiedIdentity) && !candidate.verifiedIdentity) {
    return { ok: false, reason: "The first signature was identity-verified; the second must be too." };
  }
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Tamper-evident record chain
// ---------------------------------------------------------------------------

export const CHAIN_GENESIS = "0".repeat(64);

/** Fields added by storage or the UI, not part of what was attested. */
export const CHAIN_EXCLUDED_KEYS = new Set([
  "recordHash",
  "createdAt",
  "createdAtIso",
  "inspectorUid",
  "id",
  "pendingSync",
  "localOnly",
  "sessionId",
]);

export async function sha256Hex(input: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(input));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** JSON with sorted keys and no undefined values, so the same record always hashes the same. */
export function canonicalJson(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value ?? null);
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
  const entries = Object.entries(value as Record<string, unknown>)
    .filter(([, v]) => v !== undefined)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonicalJson(v)}`).join(",")}}`;
}

function attestedFields(record: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  // Undefined is dropped: Firestore rejects it, and the hash must match what is stored.
  for (const [k, v] of Object.entries(record)) if (!CHAIN_EXCLUDED_KEYS.has(k) && v !== undefined) out[k] = v;
  return out;
}

export interface SealedRecord extends Record<string, unknown> {
  chainId: string;
  seq: number;
  prevHash: string;
  recordHash: string;
}

/** Links a record to the previous one: recordHash = SHA-256(canonical(record + prevHash)). */
export async function sealRecord(
  record: Record<string, unknown>,
  chain: { chainId: string; seq: number; prevHash: string }
): Promise<SealedRecord> {
  const body = { ...attestedFields(record), chainId: chain.chainId, seq: chain.seq, prevHash: chain.prevHash };
  const recordHash = await sha256Hex(canonicalJson(body));
  return { ...body, recordHash } as SealedRecord;
}

export interface ChainVerification {
  ok: boolean;
  count: number;
  headHash: string | null;
  /** seq of the first record that fails, or null */
  brokenAtSeq: number | null;
  reason: string | null;
}

/**
 * Verifies one chain. `partial` = the list may start mid-chain (e.g. the latest 25 from the
 * ledger), so the first record's link back is not checked; everything else is.
 */
export async function verifyChain(records: Array<Record<string, unknown>>, partial = false): Promise<ChainVerification> {
  const sorted = [...records].sort((a, b) => Number(a.seq) - Number(b.seq));
  let prev: string | null = null;
  for (let i = 0; i < sorted.length; i++) {
    const r = sorted[i];
    const seq = Number(r.seq);
    const fail = (reason: string): ChainVerification => ({
      ok: false,
      count: sorted.length,
      headHash: null,
      brokenAtSeq: seq,
      reason,
    });
    const expectedPrev = i === 0 ? (partial ? null : CHAIN_GENESIS) : prev;
    if (expectedPrev !== null && r.prevHash !== expectedPrev) return fail(`record ${seq} does not link to record ${seq - 1}`);
    if (i > 0 && seq !== Number(sorted[i - 1].seq) + 1) return fail(`record ${seq - 1} is missing`);
    const recomputed = await sha256Hex(canonicalJson(attestedFields({ ...r, recordHash: undefined })));
    if (recomputed !== r.recordHash) return fail(`record ${seq} was changed after it was written`);
    prev = r.recordHash as string;
  }
  return { ok: true, count: sorted.length, headHash: prev, brokenAtSeq: null, reason: null };
}

// ---------------------------------------------------------------------------
// Hybrid proof: measured latency statistics
// ---------------------------------------------------------------------------

export interface LatencyStats {
  count: number;
  medianMs: number | null;
  p90Ms: number | null;
}

export function latencyStats(samples: number[]): LatencyStats {
  const s = samples.filter((n) => Number.isFinite(n) && n >= 0).sort((a, b) => a - b);
  if (s.length === 0) return { count: 0, medianMs: null, p90Ms: null };
  const at = (q: number) => s[Math.min(s.length - 1, Math.ceil(q * s.length) - 1)];
  const mid = Math.floor(s.length / 2);
  return {
    count: s.length,
    medianMs: Math.round(s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2),
    p90Ms: Math.round(at(0.9)),
  };
}
