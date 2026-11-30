import { initializeApp, getApps, type FirebaseApp } from "firebase/app";
import {
  getAI,
  getGenerativeModel,
  GoogleAIBackend,
  InferenceMode,
  InferenceSource,
  Schema,
  type AI,
  type FunctionDeclaration,
  type GenerativeModel,
  type HybridParams,
  type Part,
} from "firebase/ai";
import {
  getFirebaseApp,
  hasLiveFirebaseCredentials,
  initFirebaseAppCheck,
  type TorqraRemotePolicy,
} from "./firebase";
import {
  VISION_JSON_SCHEMA,
  assignDetectionsToNodes,
  buildLocatePrompt,
  buildRemediationSteps,
  buildVisionPrompt,
  computeEscalationScore,
  fastThinking,
  visionReportedDefects,
  cloudModelChain,
  isRetryableCloudError,
  cloudRestFor,
  shortCloudError,
  decideInterlock,
  fuseInspection,
  mergeVisionFindings,
  parseLocateResponse,
  parseVisionResponse,
  scrubSensitiveText,
  type FusedFastenerResult,
  type HardwareBlueprint,
  type HardwareFastenerNode,
  type InspectionSourceKind,
  type InterlockDecision,
  type ScrubResult,
  type ToolExecution,
  type VisionFindings,
} from "./inspection-core";

export { InferenceMode, InferenceSource };

// ---------------------------------------------------------------------------
// SDK setup
// ---------------------------------------------------------------------------

const LOCAL_ONLY_APP_NAME = "torqra-on-device-only";
let cloudAI: AI | null = null;
let localAI: AI | null = null;
const modelCache = new Map<string, GenerativeModel>();

/**
 * With a Firebase project, the normal app is used and cloud + on-device both work.
 * Without one, an app with placeholder options is created purely so the SDK can drive
 * Chrome's built-in model: on-device inference never touches the network, so no real
 * key is needed. Cloud calls are never attempted in that mode.
 */
function getTorqraAI(): { ai: AI; cloudAvailable: boolean } {
  if (hasLiveFirebaseCredentials()) {
    if (!cloudAI) {
      initFirebaseAppCheck();
      cloudAI = getAI(getFirebaseApp(), { backend: new GoogleAIBackend() });
    }
    return { ai: cloudAI, cloudAvailable: true };
  }
  if (!localAI) {
    const existing = getApps().find((a) => a.name === LOCAL_ONLY_APP_NAME);
    const app: FirebaseApp =
      existing ??
      initializeApp(
        { apiKey: "on-device-only", projectId: "on-device-only", appId: "on-device-only" },
        LOCAL_ONLY_APP_NAME
      );
    localAI = getAI(app, { backend: new GoogleAIBackend() });
  }
  return { ai: localAI, cloudAvailable: false };
}

function getModel(cacheKey: string, params: HybridParams): GenerativeModel {
  const { ai, cloudAvailable } = getTorqraAI();
  const key = `${cloudAvailable ? "cloud" : "local"}|${cacheKey}|${params.mode}`;
  let model = modelCache.get(key);
  if (!model) {
    model = getGenerativeModel(ai, params);
    modelCache.set(key, model);
  }
  return model;
}

const IMAGE_TEXT_INPUTS = [{ type: "image" as const }, { type: "text" as const, languages: ["en"] }];
const TEXT_OUTPUT = [{ type: "text" as const, languages: ["en"] }];

function now(): number {
  return typeof performance !== "undefined" ? performance.now() : Date.now();
}

function errorMessage(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

const MODEL_CALL_TIMEOUT_MS = 45000;

/** Never let a hung model call freeze the inspection loop. */
function withTimeout<T>(p: Promise<T>, label: string, ms = MODEL_CALL_TIMEOUT_MS): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const t = setTimeout(() => reject(new Error(`${label} timed out after ${ms / 1000}s`)), ms);
    p.then(
      (v) => {
        clearTimeout(t);
        resolve(v);
      },
      (e) => {
        clearTimeout(t);
        reject(e);
      }
    );
  });
}

// ---------------------------------------------------------------------------
// Cloud model fallback
// ---------------------------------------------------------------------------

/** Per-attempt limit for each kind of cloud call; Search grounding runs a web search first. */
const CLOUD_ATTEMPT_TIMEOUT_MS: Record<string, number> = { "Vision call": 15000, "Search grounding": 45000, Cortex: 35000 };
const DEFAULT_CLOUD_ATTEMPT_TIMEOUT_MS = 25000;
const CLOUD_FALLBACK_DEFAULT = "gemini-3-flash-preview";
const SICK_MODEL_REST_MS = 10 * 60 * 1000;
/**
 * Models that failed recently, per kind of call, and until when (epoch ms) they are skipped.
 * Per kind, so a slow Search grounding call never benches the model the vision scan uses.
 */
const sickUntil: Record<string, Record<string, number>> = {};
const CLOUD_CALL_KINDS = ["Vision call", "Locate call", "Search grounding", "Cortex"];

export interface CloudModelUse {
  /** The cloud model that answered. */
  model: string;
  /** Models tried first that were overloaded, timed out or retired. */
  skipped: Array<{ model: string; error: string }>;
}

/**
 * Runs a cloud call on the Remote Config model; if that model is overloaded, hangs or is
 * retired, retries on the next fallback model and rests the failed one for 10 minutes, so the
 * next scan goes straight to a model that works.
 */
async function withCloudModelFallback<T>(
  primary: string,
  label: string,
  run: (model: string) => Promise<T>
): Promise<{ value: T } & CloudModelUse> {
  const resting = (sickUntil[label] ??= {});
  const chain = cloudModelChain(primary, resting);
  const limit = CLOUD_ATTEMPT_TIMEOUT_MS[label] ?? DEFAULT_CLOUD_ATTEMPT_TIMEOUT_MS;
  const skipped: CloudModelUse["skipped"] = [];
  for (let i = 0; i < chain.length; i++) {
    const model = chain[i];
    try {
      const value = await withTimeout(run(model), `${label} (${model})`, limit);
      return { value, model, skipped };
    } catch (e) {
      const msg = errorMessage(e);
      if (i === chain.length - 1 || !isRetryableCloudError(msg)) {
        throw new Error(skipped.length ? `${msg} (also tried: ${skipped.map((x) => x.model).join(", ")})` : msg);
      }
      const rest = cloudRestFor(msg, SICK_MODEL_REST_MS);
      const until = Date.now() + rest.ms;
      if (rest.allCalls) {
        // A daily quota is per project and model: no kind of call should try this model until it resets.
        for (const kind of Array.from(new Set([label, ...CLOUD_CALL_KINDS, ...Object.keys(sickUntil)]))) (sickUntil[kind] ??= {})[model] = until;
      } else {
        resting[model] = until;
      }
      skipped.push({ model, error: msg });
    }
  }
  throw new Error(`${label}: no cloud model available`);
}

function fallbackNote(use: CloudModelUse): string | undefined {
  return use.skipped.length
    ? `${use.skipped.map((x) => x.model).join(", ")} unavailable; answered by ${use.model}`
    : undefined;
}

/**
 * True only when Chrome says the model is already on this device. Checked before any
 * ONLY_ON_DEVICE call: if the model is merely "downloadable", the SDK would start a
 * multi-gigabyte download and wait for it inside the request.
 */
const readinessCache = new Map<boolean, { ready: boolean; at: number }>();
const READINESS_TTL_MS = 20000;

async function onDeviceModelReady(withImage: boolean): Promise<boolean> {
  const lm = languageModelGlobal();
  if (!lm?.availability) return false;
  const cached = readinessCache.get(withImage);
  if (cached && Date.now() - cached.at < READINESS_TTL_MS) return cached.ready;
  let ready = false;
  try {
    const avail = await withTimeout(
      lm.availability({
        expectedInputs: withImage ? IMAGE_TEXT_INPUTS : [{ type: "text", languages: ["en"] }],
        expectedOutputs: TEXT_OUTPUT,
      }),
      "Model availability check",
      5000
    );
    ready = avail === "available" || avail === "readily";
  } catch {
    ready = false;
  }
  readinessCache.set(withImage, { ready, at: Date.now() });
  return ready;
}

const NO_DEVICE_MODEL_MESSAGE =
  "On-device model is not available: Gemini Nano is not downloaded in this browser (download it under Routing & policy), or this browser has no Prompt API.";

// ---------------------------------------------------------------------------
// Schemas and tools
// ---------------------------------------------------------------------------

/** Cloud structured-output schema (on-device uses the equivalent plain JSON Schema). */
export const VISION_REFLEX_SCHEMA = Schema.object({
  properties: {
    fasteners: Schema.array({
      items: Schema.object({
        properties: {
          code: Schema.string(),
          boltPresent: Schema.boolean(),
          cotterPinPresent: Schema.boolean(),
          crackVisible: Schema.boolean(),
          confidence: Schema.number({ description: "0 to 1" }),
          observation: Schema.string({ description: "What is actually visible, under 12 words" }),
        },
      }),
    }),
    immediateHangarCommand: Schema.string(),
  },
});

export const TORQRA_FUNCTION_DECLARATIONS: FunctionDeclaration[] = [
  {
    name: "lookupFastenerSpec",
    description:
      "Returns the spec and current inspection state of one fastener: part number, target torque, logged torque, what the camera saw, and whether the checklist claims it is complete.",
    parameters: Schema.object({ properties: { fastenerCode: Schema.string() } }),
  },
  {
    name: "lockFlightReleaseInterlock",
    description:
      "Locks the flight-release sign-off interlock. Requests to unlock are refused while the airworthiness rules still find a defect.",
    parameters: Schema.object({
      properties: {
        locked: Schema.boolean(),
        reason: Schema.string(),
        affectedFasteners: Schema.array({ items: Schema.string() }),
      },
    }),
  },
  {
    name: "highlightLaserReticle",
    description: "Highlights one fastener on the mechanic's AR view.",
    parameters: Schema.object({
      properties: {
        fastenerCode: Schema.string(),
        severity: Schema.enumString({ enum: ["CRITICAL_RED", "CAUTION_AMBER"] }),
      },
    }),
  },
  {
    name: "synthesizeRepairOverlaySchematic",
    description:
      "Shows repair callouts on the AR view for the given fasteners, with up to 6 short ordered rework steps.",
    parameters: Schema.object({
      properties: {
        targetFastenerCodes: Schema.array({ items: Schema.string() }),
        steps: Schema.array({ items: Schema.string() }),
      },
    }),
  },
];

// ---------------------------------------------------------------------------
// On-device model status
// ---------------------------------------------------------------------------

export type DeviceModelState =
  | "AVAILABLE"
  | "DOWNLOADABLE"
  | "DOWNLOADING"
  | "UNAVAILABLE"
  | "NO_PROMPT_API"
  | "CHECKING";

export interface OnDeviceHardwareStatus {
  state: DeviceModelState;
  downloadProgress: number | null;
  label: string;
}

type LanguageModelGlobal = {
  availability?: (opts?: unknown) => Promise<string>;
};

function languageModelGlobal(): LanguageModelGlobal | undefined {
  if (typeof window === "undefined") return undefined;
  return (window as unknown as { LanguageModel?: LanguageModelGlobal }).LanguageModel;
}

/** Reports what Chrome's Prompt API says about a multimodal (image + text) session. */
export async function probeOnDeviceHardware(): Promise<OnDeviceHardwareStatus> {
  const lm = languageModelGlobal();
  if (!lm?.availability) {
    return {
      state: "NO_PROMPT_API",
      downloadProgress: null,
      label: "No on-device model in this browser",
    };
  }
  try {
    const avail = await withTimeout(
      lm.availability({ expectedInputs: IMAGE_TEXT_INPUTS, expectedOutputs: TEXT_OUTPUT }),
      "Model availability check",
      8000
    );
    const map: Record<string, DeviceModelState> = {
      available: "AVAILABLE",
      readily: "AVAILABLE",
      downloadable: "DOWNLOADABLE",
      "after-download": "DOWNLOADABLE",
      downloading: "DOWNLOADING",
      unavailable: "UNAVAILABLE",
      no: "UNAVAILABLE",
    };
    const state = map[avail] ?? "UNAVAILABLE";
    const label =
      state === "AVAILABLE"
        ? "Gemini Nano (Chrome built-in, image + text)"
        : state === "DOWNLOADABLE"
        ? "Gemini Nano available to download"
        : state === "DOWNLOADING"
        ? "Gemini Nano downloading"
        : "This device can't run multimodal Gemini Nano";
    return { state, downloadProgress: state === "AVAILABLE" ? 100 : null, label };
  } catch (e) {
    return { state: "UNAVAILABLE", downloadProgress: null, label: errorMessage(e) };
  }
}

/** Triggers the model download through the SDK (must run from a user gesture). */
export async function initializeOnDeviceModel(onProgress: (pct: number) => void): Promise<void> {
  const model = visionModel(InferenceMode.PREFER_ON_DEVICE, CLOUD_FALLBACK_DEFAULT);
  await model.initializeDeviceModel((p: number) => onProgress(Math.round(p * 100)));
}

// ---------------------------------------------------------------------------
// Stage 1: vision reflex
// ---------------------------------------------------------------------------

function visionModel(mode: InferenceMode, cloudModel: string): GenerativeModel {
  return getModel(`vision:${cloudModel}`, {
    mode,
    onDeviceParams: {
      createOptions: { expectedInputs: IMAGE_TEXT_INPUTS, expectedOutputs: TEXT_OUTPUT },
      promptOptions: { responseConstraint: VISION_JSON_SCHEMA },
    },
    inCloudParams: {
      model: cloudModel,
      generationConfig: {
        responseMimeType: "application/json",
        responseSchema: VISION_REFLEX_SCHEMA,
        temperature: 0,
        maxOutputTokens: 2048,
        thinkingConfig: fastThinking(cloudModel),
      },
    },
  });
}

/** Where a scan is right now: the on-device read, the cloud read, or the cloud second opinion. */
export type ScanStage = "device" | "cloud" | "second_opinion";

export interface VisionAttempt {
  stage: "primary" | "cloud_second_opinion";
  modeRequested: InferenceMode;
  inferenceSource: InferenceSource | null;
  latencyMs: number;
  ok: boolean;
  error?: string;
  /** Cloud model that answered, when the call ran in the cloud. */
  cloudModel?: string;
  /** Set when the configured cloud model was unavailable and a fallback answered. */
  fallbackNote?: string;
}

export type VisionStatus = "ok" | "no_model" | "error" | "unparseable";

export interface VisionReflexFrameAudit {
  id: string;
  timestamp: string;
  blueprintId: string;
  blueprintTitle: string;
  directiveCode: string;
  source: InspectionSourceKind;
  scrub: ScrubResult;
  findings: VisionFindings | null;
  fused: FusedFastenerResult[];
  decision: InterlockDecision;
  escalationScore: number;
  escalateToCortex: boolean;
  escalationReason: string;
  immediateHangarCommand: string;
  visionStatus: VisionStatus;
  visionError?: string;
  attempts: VisionAttempt[];
  inferenceModeUsed: InferenceMode;
  modeNote: string;
  inferenceSource: InferenceSource | null;
  latencyMs: number | null;
  imagePreview?: string;
  /** SHA-256 of imagePreview, set by the app after capture. */
  frameHash?: string;
}

async function callVision(
  mode: InferenceMode,
  cloudModel: string,
  prompt: string,
  image: { mimeType: string; data: string } | null,
  validCodes: string[],
  stage: VisionAttempt["stage"]
): Promise<{ attempt: VisionAttempt; findings: VisionFindings | null; status: VisionStatus }> {
  const start = now();
  try {
    const deviceFirst = mode === InferenceMode.ONLY_ON_DEVICE || mode === InferenceMode.PREFER_ON_DEVICE;
    const deviceReady = deviceFirst ? await onDeviceModelReady(Boolean(image)) : false;
    if (mode === InferenceMode.ONLY_ON_DEVICE && !deviceReady) {
      throw new Error(NO_DEVICE_MODEL_MESSAGE);
    }
    const parts: Array<string | Part> = [prompt];
    if (image) parts.push({ type: "inlineData", inlineData: image });
    // Bound for the cloud: try the fallback models if the configured one is unavailable.
    const cloudBound =
      hasLiveFirebaseCredentials() &&
      (mode === InferenceMode.ONLY_IN_CLOUD ||
        mode === InferenceMode.PREFER_IN_CLOUD ||
        (mode === InferenceMode.PREFER_ON_DEVICE && !deviceReady));
    let use: CloudModelUse = { model: cloudModel, skipped: [] };
    let res: Awaited<ReturnType<GenerativeModel["generateContent"]>>;
    if (cloudBound) {
      const r = await withCloudModelFallback(cloudModel, "Vision call", (m) => visionModel(mode, m).generateContent(parts));
      res = r.value;
      use = r;
    } else {
      res = await withTimeout(visionModel(mode, cloudModel).generateContent(parts), "Vision call");
    }
    const latencyMs = Math.round(now() - start);
    const findings = parseVisionResponse(res.response.text(), validCodes);
    const ranInCloud = res.response.inferenceSource === InferenceSource.IN_CLOUD;
    return {
      attempt: {
        stage,
        modeRequested: mode,
        inferenceSource: res.response.inferenceSource ?? null,
        latencyMs,
        ok: Boolean(findings),
        error: findings ? undefined : "Model output was not valid fastener JSON",
        cloudModel: ranInCloud ? use.model : undefined,
        fallbackNote: ranInCloud ? fallbackNote(use) : undefined,
      },
      findings,
      status: findings ? "ok" : "unparseable",
    };
  } catch (e) {
    const msg = errorMessage(e);
    const noModel = /on-device model is not available|not available in this environment|unsupported browser|no Prompt API/i.test(
      msg
    );
    return {
      attempt: {
        stage,
        modeRequested: mode,
        inferenceSource: null,
        latencyMs: Math.round(now() - start),
        ok: false,
        error: shortCloudError(msg),
      },
      findings: null,
      status: noModel ? "no_model" : "error",
    };
  }
}

function splitDataUrl(dataUrl?: string): { mimeType: string; data: string } | null {
  if (!dataUrl) return null;
  const m = dataUrl.match(/^data:(image\/(?:png|jpeg));base64,(.+)$/);
  return m ? { mimeType: m[1], data: m[2] } : null;
}

export async function runOnDeviceVisionReflex(params: {
  blueprint: HardwareBlueprint;
  nodes: HardwareFastenerNode[];
  source: InspectionSourceKind;
  imageDataUrl?: string;
  mechanicNote: string;
  policy: TorqraRemotePolicy;
  requestedMode: InferenceMode;
  offline: boolean;
  allowCloudSecondOpinion: boolean;
  /** Called as the scan moves through its stages, so the UI can show real progress. */
  onStage?: (stage: ScanStage) => void;
}): Promise<VisionReflexFrameAudit> {
  // Stage 0 runs first, locally, on everything that could reach a model.
  const scrub = scrubSensitiveText(params.mechanicNote);
  const cloudConfigured = hasLiveFirebaseCredentials();

  let mode = params.requestedMode;
  let modeNote = "";
  if (params.policy.strictItarPrivacyLock) {
    mode = InferenceMode.ONLY_ON_DEVICE;
    modeNote = "ITAR lock (Remote Config) forces ONLY_ON_DEVICE";
  } else if (!cloudConfigured) {
    mode = InferenceMode.ONLY_ON_DEVICE;
    modeNote = "No Firebase project: on-device only";
  } else if (params.offline) {
    mode = InferenceMode.ONLY_ON_DEVICE;
    modeNote = "Offline: cloud unreachable, on-device only";
  }

  const validCodes = params.nodes.map((n) => n.code);
  const prompt = buildVisionPrompt({
    blueprint: params.blueprint,
    source: params.source,
    scrubbedNote: scrub.scrubbedText,
  });
  const image = splitDataUrl(params.imageDataUrl);

  const attempts: VisionAttempt[] = [];
  const deviceFirst = mode === InferenceMode.ONLY_ON_DEVICE || mode === InferenceMode.PREFER_ON_DEVICE;
  params.onStage?.(
    deviceFirst && (mode === InferenceMode.ONLY_ON_DEVICE || (await onDeviceModelReady(Boolean(image)))) ? "device" : "cloud"
  );
  const primary = await callVision(
    mode,
    params.policy.cloudCortexModel,
    prompt,
    image,
    validCodes,
    "primary"
  );
  attempts.push(primary.attempt);
  let findings = primary.findings;
  let status = primary.status;
  let visionError = primary.attempt.error;

  // Hybrid escalation #1: the cloud only on a defect or a doubt. When the on-device model is
  // unsure, could not answer, or reports a defect, the cloud model takes a second look at the
  // same frame (if policy and connectivity allow) before anyone is told to strip hardware.
  const minConf = params.policy.minVisionConfidence;
  const defects = visionReportedDefects(findings);
  const unsure =
    !findings ||
    findings.fasteners.length < validCodes.length ||
    findings.fasteners.some((f) => f.confidence < minConf) ||
    defects.length > 0;
  const canUseCloud =
    cloudConfigured &&
    !params.offline &&
    !params.policy.strictItarPrivacyLock &&
    mode !== InferenceMode.ONLY_ON_DEVICE;
  if (
    params.allowCloudSecondOpinion &&
    canUseCloud &&
    unsure &&
    primary.attempt.inferenceSource !== InferenceSource.IN_CLOUD
  ) {
    params.onStage?.("second_opinion");
    const second = await callVision(
      InferenceMode.ONLY_IN_CLOUD,
      params.policy.cloudCortexModel,
      prompt,
      image,
      validCodes,
      "cloud_second_opinion"
    );
    attempts.push(second.attempt);
    if (defects.length > 0 && findings) {
      modeNote = [modeNote, `On-device model reported a defect at ${defects.join(", ")}: cloud second opinion`]
        .filter(Boolean)
        .join(" · ");
    }
    if (second.findings) {
      findings = mergeVisionFindings(findings, second.findings, { secondIsReferee: true, minConfidence: minConf });
      status = "ok";
      visionError = undefined;
    }
  }

  const fused = fuseInspection({
    nodes: params.nodes,
    vision: findings,
    torqueSpecFtLbs: params.policy.torqueToleranceFtLbs,
    source: params.source,
    minConfidence: minConf,
  });
  const decision = decideInterlock(fused);
  const escalationScore = computeEscalationScore(fused);
  const threshold = params.policy.cortexEscalationThreshold;
  const escalateToCortex = escalationScore >= threshold;

  return {
    id: `scan_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toLocaleTimeString(),
    blueprintId: params.blueprint.id,
    blueprintTitle: params.blueprint.title,
    directiveCode: params.blueprint.directiveCode,
    source: params.source,
    scrub,
    findings,
    fused,
    decision,
    escalationScore,
    escalateToCortex,
    escalationReason: escalateToCortex
      ? `Score ${escalationScore.toFixed(2)} ≥ threshold ${threshold.toFixed(2)}: escalate to cloud cortex`
      : `Score ${escalationScore.toFixed(2)} < threshold ${threshold.toFixed(2)}: handled on this device`,
    immediateHangarCommand:
      findings?.immediateHangarCommand ||
      (decision.locked
        ? `Interlock locked: ${decision.reasons[0] ?? "inspection incomplete"}`
        : `All ${decision.totalCount} fasteners visually verified. Ready for sign-off.`),
    visionStatus: status,
    visionError,
    attempts,
    inferenceModeUsed: mode,
    modeNote,
    inferenceSource: primary.attempt.inferenceSource,
    latencyMs: primary.attempt.ok ? primary.attempt.latencyMs : null,
    imagePreview: params.imageDataUrl,
  };
}

// ---------------------------------------------------------------------------
// Fastener localization: a one-off cloud calibration for camera mode
// ---------------------------------------------------------------------------

export interface LocateResult {
  ok: boolean;
  positions: Record<string, { xPct: number; yPct: number }>;
  detectedCount: number;
  latencyMs: number;
  inferenceSource: InferenceSource | null;
  error?: string;
}

/**
 * Asks the cloud model where the fasteners actually are (Gemini box_2d object detection),
 * then maps each detection to a fastener code. Runs once per setup, so every following
 * frame can be checked on-device with the guides on the real hardware.
 * Object detection is a cloud capability, so this needs a project, a connection and no ITAR lock.
 */
export async function locateFasteners(params: {
  imageDataUrl: string;
  nodes: HardwareFastenerNode[];
  policy: TorqraRemotePolicy;
  offline: boolean;
}): Promise<LocateResult> {
  const start = now();
  const fail = (error: string): LocateResult => ({
    ok: false,
    positions: {},
    detectedCount: 0,
    latencyMs: Math.round(now() - start),
    inferenceSource: null,
    error,
  });
  if (params.policy.strictItarPrivacyLock) return fail("ITAR lock is on: frames may not leave the device.");
  if (!hasLiveFirebaseCredentials()) return fail("Needs a Firebase project (cloud object detection).");
  if (params.offline) return fail("Offline: auto-locate needs the cloud. Use the fixed guides.");
  const image = splitDataUrl(params.imageDataUrl);
  if (!image) return fail("Could not capture a camera frame.");

  try {
    const locateModel = (cloudModel: string) => getModel(`locate:${cloudModel}`, {
      mode: InferenceMode.ONLY_IN_CLOUD,
      inCloudParams: {
        model: cloudModel,
        generationConfig: {
          responseMimeType: "application/json",
          responseSchema: Schema.object({
            properties: {
              fasteners: Schema.array({
                items: Schema.object({
                  properties: {
                    box_2d: Schema.array({ items: Schema.integer() }),
                    label: Schema.string(),
                  },
                }),
              }),
            },
          }),
          temperature: 0,
          maxOutputTokens: 2048,
          thinkingConfig: fastThinking(cloudModel),
        },
      },
    });
    const { value: res } = await withCloudModelFallback(params.policy.cloudCortexModel, "Locate call", (m) =>
      locateModel(m).generateContent([buildLocatePrompt(params.nodes.length), { type: "inlineData", inlineData: image }])
    );
    const detections = parseLocateResponse(res.response.text());
    const positions = assignDetectionsToNodes(detections, params.nodes);
    return {
      ok: Object.keys(positions).length > 0,
      positions,
      detectedCount: detections.length,
      latencyMs: Math.round(now() - start),
      inferenceSource: res.response.inferenceSource ?? InferenceSource.IN_CLOUD,
      error: Object.keys(positions).length > 0 ? undefined : "No fasteners found near the guide positions.",
    };
  } catch (e) {
    return fail(errorMessage(e));
  }
}

/**
 * Re-applies the rules to the last model findings without a new model call. Used when only
 * records change (torque log, checklist sign-off, Remote Config torque spec): the image is
 * the same, so asking the model again would just cost time and money.
 */
export function refuseAudit(
  audit: VisionReflexFrameAudit,
  nodes: HardwareFastenerNode[],
  policy: TorqraRemotePolicy
): VisionReflexFrameAudit {
  const fused = fuseInspection({
    nodes,
    vision: audit.findings,
    torqueSpecFtLbs: policy.torqueToleranceFtLbs,
    source: audit.source,
    minConfidence: policy.minVisionConfidence,
  });
  const decision = decideInterlock(fused);
  const escalationScore = computeEscalationScore(fused);
  const threshold = policy.cortexEscalationThreshold;
  const escalateToCortex = escalationScore >= threshold;
  return {
    ...audit,
    fused,
    decision,
    escalationScore,
    escalateToCortex,
    escalationReason: escalateToCortex
      ? `Score ${escalationScore.toFixed(2)} ≥ threshold ${threshold.toFixed(2)}: escalate to cloud cortex`
      : `Score ${escalationScore.toFixed(2)} < threshold ${threshold.toFixed(2)}: handled on this device`,
    immediateHangarCommand: decision.locked
      ? `Interlock locked: ${decision.reasons[0] ?? "inspection incomplete"}`
      : `All ${decision.totalCount} fasteners visually verified. Ready for sign-off.`,
  };
}

// ---------------------------------------------------------------------------
// Stage 2: cloud airworthiness cortex
// ---------------------------------------------------------------------------

export interface GroundingCitation {
  title: string;
  uri: string;
}

export interface GroundingResult {
  summary: string;
  citations: GroundingCitation[];
  searchQueries: string[];
  /** Google-provided Search Suggestions HTML; must be displayed when grounding is used. */
  searchEntryPointHtml: string | null;
  latencyMs: number;
}

export type CortexVerdict =
  | "GROUND_STOP_MANDATORY"
  | "REWORK_REQUIRED"
  | "VISUAL_REINSPECTION_REQUIRED"
  | "RELEASE_PERMITTED";

export interface CortexAirworthinessReport {
  id: string;
  parentAuditId: string;
  timestamp: string;
  directiveCode: string;
  verdict: CortexVerdict;
  headline: string;
  analysisText: string;
  analysisSource: "cloud_model" | "on_device_model" | "rules_template";
  remediationSteps: string[];
  toolCalls: ToolExecution[];
  grounding: GroundingResult | null;
  groundingError?: string;
  inferenceModeUsed: InferenceMode;
  inferenceSource: InferenceSource | null;
  latencyMs: number;
  reverseFallbackTriggered: boolean;
  error?: string;
  /** Cloud model that answered the cortex, and any configured model it fell back from. */
  cloudModel?: string;
  fallbackNote?: string;
}

function verdictFor(decision: InterlockDecision): CortexVerdict {
  switch (decision.status) {
    case "FLIGHT_RELEASE_LOCKED":
      return "GROUND_STOP_MANDATORY";
    case "CAUTION_TORQUE_DRIFT":
      return "REWORK_REQUIRED";
    case "AWAITING_VISUAL_VERIFICATION":
      return "VISUAL_REINSPECTION_REQUIRED";
    default:
      return "RELEASE_PERMITTED";
  }
}

function findingsBrief(audit: VisionReflexFrameAudit): string {
  return JSON.stringify(
    audit.fused.map((f) => ({
      code: f.code,
      state: f.state,
      seenByCamera: f.visionObservation,
      cameraConfidence: f.visionConfidence,
      checklistSignedOff: f.checklistSignedOff,
      recordMismatch: f.recordMismatch,
      torque: f.torqueReadout,
    }))
  );
}

async function runGrounding(
  blueprint: HardwareBlueprint,
  cloudModel: string
): Promise<GroundingResult> {
  const start = now();
  const groundModel = (m: string) =>
    getModel(`ground:${m}`, {
      mode: InferenceMode.ONLY_IN_CLOUD, // Search grounding is cloud-only.
      inCloudParams: {
        model: m,
        tools: [{ googleSearch: {} }],
        generationConfig: { maxOutputTokens: 1200, temperature: 0.2, thinkingConfig: fastThinking(m) },
      },
    });
  const isDemo = /fictional/i.test(blueprint.directiveCode);
  const prompt = isDemo
    ? `In under 110 words, summarize general FAA guidance for inspecting fastener retention (torque, safety wire, cotter pins) on: ${blueprint.title}. Cite sources.`
    : `In under 110 words, summarize what ${blueprint.directiveCode} requires for ${blueprint.title}: which hardware must be inspected and what must be verified before return to service. Cite sources.`;
  const { value: res } = await withCloudModelFallback(cloudModel, "Search grounding", (m) =>
    groundModel(m).generateContent(prompt)
  );
  const meta = res.response.candidates?.[0]?.groundingMetadata;
  const citations: GroundingCitation[] = [];
  for (const chunk of meta?.groundingChunks ?? []) {
    if (chunk.web?.uri && !citations.some((c) => c.uri === chunk.web?.uri)) {
      citations.push({ title: chunk.web.title || chunk.web.uri, uri: chunk.web.uri });
    }
  }
  let summary = "";
  try {
    summary = res.response.text();
  } catch {
    summary = "";
  }
  return {
    summary,
    citations: citations.slice(0, 6),
    searchQueries: meta?.webSearchQueries ?? [],
    searchEntryPointHtml: meta?.searchEntryPoint?.renderedContent ?? null,
    latencyMs: Math.round(now() - start),
  };
}

const CORTEX_SYSTEM_INSTRUCTION = [
  "You are Torqra's airworthiness cortex, assisting a licensed A&P mechanic.",
  "You receive findings from a camera-based fastener inspection. Use the tools:",
  "call lookupFastenerSpec for any fastener you discuss, lockFlightReleaseInterlock (locked=true) when any defect or",
  "record mismatch exists, highlightLaserReticle for each defective fastener, and synthesizeRepairOverlaySchematic",
  "once with ordered rework steps. You cannot unlock the interlock; release is decided by deterministic rules.",
  "Finish with a plain-text analysis under 120 words. Never invent torque values: use lookupFastenerSpec.",
].join(" ");

async function onDeviceTextAnalysis(prompt: string): Promise<{ text: string; latencyMs: number }> {
  const start = now();
  if (!(await onDeviceModelReady(false))) throw new Error(NO_DEVICE_MODEL_MESSAGE);
  const model = getModel("cortex-local", {
    mode: InferenceMode.ONLY_ON_DEVICE,
    onDeviceParams: { createOptions: { expectedInputs: [{ type: "text", languages: ["en"] }], expectedOutputs: TEXT_OUTPUT } },
  });
  const res = await withTimeout(model.generateContent(prompt), "On-device analysis");
  return { text: res.response.text(), latencyMs: Math.round(now() - start) };
}

export async function runCloudAirworthinessCortex(params: {
  audit: VisionReflexFrameAudit;
  blueprint: HardwareBlueprint;
  policy: TorqraRemotePolicy;
  offline: boolean;
  enableSearchGrounding: boolean;
  executeTool: (name: string, args: Record<string, unknown>) => ToolExecution;
}): Promise<CortexAirworthinessReport> {
  const start = now();
  const { audit, blueprint, policy } = params;
  const remediationSteps = buildRemediationSteps(audit.fused, policy.torqueToleranceFtLbs);
  const base = {
    id: `cortex_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    parentAuditId: audit.id,
    timestamp: new Date().toLocaleTimeString(),
    directiveCode: blueprint.directiveCode,
    verdict: verdictFor(audit.decision),
    remediationSteps,
  };
  const brief = findingsBrief(audit);
  const cloudOk = hasLiveFirebaseCredentials() && !params.offline && !policy.strictItarPrivacyLock;

  // Offline (or no project): explain on-device, or fall back to the rules template.
  if (!cloudOk) {
    const why = policy.strictItarPrivacyLock
      ? "ITAR lock: cloud disabled"
      : !hasLiveFirebaseCredentials()
      ? "No Firebase project: cloud unavailable"
      : "Offline: cloud unreachable";
    try {
      const local = await onDeviceTextAnalysis(
        `Aircraft fastener inspection findings: ${brief}. In 3 short sentences, tell the mechanic what is wrong and what to do first. Do not state torque values.`
      );
      return {
        ...base,
        headline: `${why}. Analysis ran on this device.`,
        analysisText: local.text,
        analysisSource: "on_device_model",
        toolCalls: [],
        grounding: null,
        inferenceModeUsed: InferenceMode.ONLY_ON_DEVICE,
        inferenceSource: InferenceSource.ON_DEVICE,
        latencyMs: Math.round(now() - start),
        reverseFallbackTriggered: true,
      };
    } catch (e) {
      return {
        ...base,
        headline: `${why}. No on-device model either: showing rule-based steps.`,
        analysisText: "",
        analysisSource: "rules_template",
        toolCalls: [],
        grounding: null,
        inferenceModeUsed: InferenceMode.ONLY_ON_DEVICE,
        inferenceSource: null,
        latencyMs: Math.round(now() - start),
        reverseFallbackTriggered: true,
        error: shortCloudError(errorMessage(e)),
      };
    }
  }

  // 1. Ground the directive with Google Search (cloud-only tool).
  let grounding: GroundingResult | null = null;
  let groundingError: string | undefined;
  if (params.enableSearchGrounding) {
    try {
      grounding = await runGrounding(blueprint, policy.cloudCortexModel);
    } catch (e) {
      const msg = errorMessage(e);
      groundingError = /\b429\b|quota/i.test(msg)
        ? "Skipped: this project's Gemini tier has no Google Search grounding quota. The cortex ran without it."
        : shortCloudError(msg);
    }
  }

  // 2. Function-calling loop. Each call is executed by the app and its result is sent back.
  const toolCalls: ToolExecution[] = [];
  const cortexModel = (m: string) =>
    getModel(`cortex:${m}`, {
      mode: InferenceMode.PREFER_IN_CLOUD,
      onDeviceParams: {
        createOptions: { expectedInputs: [{ type: "text", languages: ["en"] }], expectedOutputs: TEXT_OUTPUT },
      },
      inCloudParams: {
        model: m,
        tools: [{ functionDeclarations: TORQRA_FUNCTION_DECLARATIONS }],
        systemInstruction: CORTEX_SYSTEM_INSTRUCTION,
        generationConfig: { maxOutputTokens: 1600, temperature: 0.2, thinkingConfig: fastThinking(m) },
      },
    });
  const opening = [
    `Inspection of ${blueprint.title} (${blueprint.directiveCode}).`,
    `Torque spec in force (Remote Config): ${policy.torqueToleranceFtLbs} ft-lbs.`,
    `Rules decision: ${audit.decision.status}. Reasons: ${audit.decision.reasons.join("; ") || "none"}.`,
    `Per-fastener findings: ${brief}`,
    grounding?.summary ? `Directive summary from Google Search: ${grounding.summary}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  try {
    // The opening turn picks a working model; the tool turns stay on that model's chat.
    const opened = await withCloudModelFallback(policy.cloudCortexModel, "Cortex", async (m) => {
      const c = cortexModel(m).startChat();
      return { chat: c, first: await c.sendMessage(opening) };
    });
    const chat = opened.value.chat;
    let result = opened.value.first;
    const firstSource = result.response.inferenceSource ?? null;

    for (let turn = 0; turn < 5; turn++) {
      const calls = result.response.functionCalls();
      if (!calls || calls.length === 0) break;
      const responses: Part[] = calls.map((c) => {
        const exec = params.executeTool(c.name, (c.args ?? {}) as Record<string, unknown>);
        toolCalls.push(exec);
        return {
          type: "functionResponse",
          functionResponse: { name: c.name, id: c.id, response: exec.result },
        };
      });
      result = await withTimeout(chat.sendMessage(responses), "Cortex tool turn");
    }

    let analysisText = "";
    try {
      analysisText = result.response.text();
    } catch {
      analysisText = "";
    }
    const fellBack = firstSource === InferenceSource.ON_DEVICE;
    const note = fellBack ? undefined : fallbackNote(opened);
    return {
      ...base,
      cloudModel: fellBack ? undefined : opened.model,
      fallbackNote: note,
      headline: fellBack
        ? "Cloud unreachable: PREFER_IN_CLOUD fell back to the on-device model"
        : `Cloud cortex on ${opened.model}: ${toolCalls.length} tool call(s) executed`,
      analysisText,
      analysisSource: fellBack ? "on_device_model" : "cloud_model",
      toolCalls,
      grounding,
      groundingError,
      inferenceModeUsed: InferenceMode.PREFER_IN_CLOUD,
      inferenceSource: firstSource,
      latencyMs: Math.round(now() - start),
      reverseFallbackTriggered: fellBack,
    };
  } catch (e) {
    return {
      ...base,
      headline: "Cloud cortex failed: showing rule-based steps",
      analysisText: "",
      analysisSource: "rules_template",
      toolCalls,
      grounding,
      groundingError,
      inferenceModeUsed: InferenceMode.PREFER_IN_CLOUD,
      inferenceSource: null,
      latencyMs: Math.round(now() - start),
      reverseFallbackTriggered: false,
      error: shortCloudError(errorMessage(e)),
    };
  }
}
