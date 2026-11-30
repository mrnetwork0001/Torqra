"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  InferenceMode,
  InferenceSource,
  locateFasteners,
  refuseAudit,
  runCloudAirworthinessCortex,
  runOnDeviceVisionReflex,
  type CortexAirworthinessReport,
  type ScanStage,
  type VisionReflexFrameAudit,
} from "@/lib/firebase-ai";
import { persistInspectionAuditToFirestore } from "@/lib/firebase";
import { TORQRA_BLUEPRINTS } from "@/lib/blueprints";
import {
  CHAIN_GENESIS,
  DEFAULT_REQUIRED_SIGNATURES,
  defectSignature,
  executeTorqraTool,
  releaseStage,
  sealRecord,
  sha256Hex,
  spokenSummary,
  verifyChain,
  type ChainVerification,
  type FastenerIntegrityState,
  type HardwareBlueprint,
  type HardwareFastenerNode,
  type InspectionSourceKind,
  type InspectorSignature,
  type SealedRecord,
} from "@/lib/inspection-core";
import { renderCameraFrame, renderSimulatedFrame } from "@/lib/render-canvas";
import { useApp } from "@/lib/app-state";
import { useVoice, type VoiceCommand } from "@/lib/use-voice";
import { Kicker } from "@/components/ui/Primitives";
import { ASSEMBLY_SHORT } from "@/components/shell/Sidebar";
import { DecisionStrip, type AiLockState } from "@/components/workbench/DecisionStrip";
import { FindingsCard, ReadoutPanel } from "@/components/workbench/FindingsCard";
import { CortexPanel } from "@/components/CortexPanel";
import { HybridProofPanel, type HybridSessionStats } from "@/components/HybridProofPanel";
import { SignOffDialog } from "@/components/SignOffDialog";
import { InspectionReport, type EvidenceFrame } from "@/components/InspectionReport";

const MODES: Array<{ mode: InferenceMode; label: string }> = [
  { mode: InferenceMode.PREFER_ON_DEVICE, label: "Prefer on device" },
  { mode: InferenceMode.ONLY_ON_DEVICE, label: "Only on device" },
  { mode: InferenceMode.PREFER_IN_CLOUD, label: "Prefer cloud" },
  { mode: InferenceMode.ONLY_IN_CLOUD, label: "Only cloud" },
];

const SCAN_DEBOUNCE_MS = 350;
const LIVE_SCAN_ON_DEVICE_MS = 3000;
const LIVE_SCAN_CLOUD_MS = 10000;

interface ScanStats extends HybridSessionStats {
  redactions: number;
}

const MAX_SAMPLES = 300;
const keep = (arr: number[], v: number) => [...arr, v].slice(-MAX_SAMPLES);
const median = (arr: number[]): number | null => {
  if (arr.length === 0) return null;
  const s = [...arr].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)];
};

/** Ring colour on the viewport, by state (tag colours only). */
const RING: Record<FastenerIntegrityState, string> = {
  VERIFIED_NOMINAL: "rgb(var(--ok-rgb))",
  UNVERIFIED: "rgb(var(--void-rgb))",
  MISSING_COTTER_PIN: "rgb(var(--warn-rgb))",
  UNDER_TORQUED: "rgb(var(--warn-rgb))",
  MISSING_RETENTION_BOLT: "rgb(var(--bad-rgb))",
  STRUCTURAL_FRACTURE: "rgb(var(--bad-rgb))",
};

function imageKeyFor(bp: HardwareBlueprint, nodes: HardwareFastenerNode[], source: InspectionSourceKind): string {
  return `${bp.id}|${source}|${nodes
    .map((n) => `${n.code}:${+n.boltInstalled}${+n.cotterPinInstalled}${+n.hasStructuralCrack}`)
    .join(",")}`;
}

function Toggle({
  on,
  onClick,
  children,
  title,
}: {
  on: boolean;
  onClick: () => void;
  children: React.ReactNode;
  title?: string;
}) {
  return (
    <button
      onClick={onClick}
      title={title}
      aria-pressed={on}
      className={`inline-flex items-center gap-1.5 border px-2.5 py-1.5 font-mono text-[11px] transition-colors ${
        on ? "border-chromate bg-chromate/10 text-chromate" : "border-rule text-dim hover:border-faint hover:text-fg"
      }`}
    >
      {children}
    </button>
  );
}

export default function InspectPage() {
  const app = useApp();
  const {
    policy,
    setPolicy,
    requestedMode,
    setRequestedMode,
    offline,
    allowSecondOpinion,
    enableSearchGrounding,
    setEnableSearchGrounding,
    identity,
    cloudConfigured,
    voiceEnabled,
    setVoiceEnabled,
  } = app;

  const blueprint = TORQRA_BLUEPRINTS.find((b) => b.id === app.blueprintId) ?? TORQRA_BLUEPRINTS[0];

  // Inspection subject
  const [nodes, setNodes] = useState<HardwareFastenerNode[]>(blueprint.nodes);
  const [selectedNodeId, setSelectedNodeId] = useState<string>(blueprint.nodes[1]?.id ?? blueprint.nodes[0].id);
  const [mechanicNote, setMechanicNote] = useState<string>(blueprint.defaultMechanicNote);
  const [sourceKind, setSourceKind] = useState<InspectionSourceKind>("canvas_sim");
  const [liveScan, setLiveScan] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);

  // Results
  const [audit, setAudit] = useState<VisionReflexFrameAudit | null>(null);
  const [cortex, setCortex] = useState<CortexAirworthinessReport | null>(null);
  const [stats, setStats] = useState<ScanStats>({
    scans: 0,
    onDeviceScans: 0,
    framesKeptLocal: 0,
    rulesOnlyUpdates: 0,
    cloudCalls: 0,
    onDeviceMs: [],
    cloudMs: [],
    redactions: 0,
  });
  const [isScanning, setIsScanning] = useState(false);
  const [scanStartedAt, setScanStartedAt] = useState(0);
  const [rescanQueued, setRescanQueued] = useState(false);
  const [scanStage, setScanStage] = useState<{ stage: ScanStage; at: number } | null>(null);
  const [isRunningCortex, setIsRunningCortex] = useState(false);
  const [aiLock, setAiLock] = useState<AiLockState | null>(null);
  const [highlights, setHighlights] = useState<Record<string, string>>({});
  const [repairOverlay, setRepairOverlay] = useState<{ codes: string[]; steps: string[] } | null>(null);
  const [showVectors, setShowVectors] = useState(true);
  const [signatures, setSignatures] = useState<InspectorSignature[]>([]);
  const [chainVerification, setChainVerification] = useState<ChainVerification | null>(null);
  const [evidence, setEvidence] = useState<{ defect: EvidenceFrame | null; release: EvidenceFrame | null }>({
    defect: null,
    release: null,
  });
  const [showSignOff, setShowSignOff] = useState(false);
  const [showReport, setShowReport] = useState(false);
  const [isLocating, setIsLocating] = useState(false);
  const [locateStatus, setLocateStatus] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const imageKey = imageKeyFor(blueprint, nodes, sourceKind);
  const routingKey = `${requestedMode}|${offline}|${policy.strictItarPrivacyLock}|${allowSecondOpinion}`;
  const recordKey = `${nodes
    .map((n) => `${n.code}:${n.currentTorqueFtLbs}:${+(n.checklistSignedOff ?? true)}`)
    .join(",")}|${policy.torqueToleranceFtLbs}|${policy.cortexEscalationThreshold}|${policy.minVisionConfidence}`;

  // Latest values for async work, so long-running scans never read stale state.
  const liveValues = {
    blueprint,
    nodes,
    mechanicNote,
    sourceKind,
    policy,
    requestedMode,
    offline,
    allowSecondOpinion,
    enableSearchGrounding,
    audit,
    imageKey,
  };
  const live = useRef(liveValues);
  live.current = liveValues;

  const scanningRef = useRef(false);
  const rescanQueuedRef = useRef(false);
  const lastSigRef = useRef("");
  const lastCortexSigRef = useRef("");
  const lastPersistedSigRef = useRef("");
  const auditImageKeyRef = useRef("");
  const lastScanAtRef = useRef(0);
  const lastSourceRef = useRef<InferenceSource | null>(null);

  // ---------------------------------------------------------------------
  // Voice
  // ---------------------------------------------------------------------
  const voiceCommandRef = useRef<(c: VoiceCommand) => void>(() => {});
  const { voice, speak } = useVoice({
    enabled: voiceEnabled,
    itarLock: policy.strictItarPrivacyLock,
    onCommand: (c) => voiceCommandRef.current(c),
  });
  const speakRef = useRef(speak);
  speakRef.current = speak;

  // ---------------------------------------------------------------------
  // Tamper-evident ledger: each record carries the SHA-256 of the previous one.
  // One chain per assembly per session; writes are serialized so links never fork.
  // ---------------------------------------------------------------------
  const chainsRef = useRef(new Map<string, { chainId: string; seq: number; prevHash: string; sealed: SealedRecord[] }>());
  const chainQueueRef = useRef<Promise<void>>(Promise.resolve());
  const persist = useCallback((payload: Record<string, unknown>) => {
    const bp = live.current.blueprint;
    chainQueueRef.current = chainQueueRef.current
      .then(async () => {
        let c = chainsRef.current.get(bp.id);
        if (!c) {
          c = {
            chainId: `chain_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
            seq: 0,
            prevHash: CHAIN_GENESIS,
            sealed: [],
          };
          chainsRef.current.set(bp.id, c);
        }
        const sealed = await sealRecord(
          { platform: "web", assemblyTitle: bp.title, ...payload },
          { chainId: c.chainId, seq: c.seq, prevHash: c.prevHash }
        );
        c.seq += 1;
        c.prevHash = sealed.recordHash;
        c.sealed.push(sealed);
        if (live.current.blueprint.id === bp.id) setChainVerification(await verifyChain(c.sealed));
        await persistInspectionAuditToFirestore(bp.id, sealed);
      })
      .catch(() => {});
    return chainQueueRef.current;
  }, []);

  // ---------------------------------------------------------------------
  // Pipeline
  // ---------------------------------------------------------------------
  const runCortex = useCallback(
    async (a: VisionReflexFrameAudit) => {
      const s = live.current;
      setIsRunningCortex(true);
      try {
        const report = await runCloudAirworthinessCortex({
          audit: a,
          blueprint: s.blueprint,
          policy: s.policy,
          offline: s.offline,
          enableSearchGrounding: s.enableSearchGrounding,
          executeTool: (name, args) =>
            executeTorqraTool(name, args, {
              blueprint: s.blueprint,
              fused: a.fused,
              decision: a.decision,
              effects: {
                lock: (reason, fasteners) => setAiLock({ reason, fasteners, at: new Date().toLocaleTimeString() }),
                highlight: (code, severity) => setHighlights((h) => ({ ...h, [code]: severity })),
                overlay: (codes, steps) => setRepairOverlay({ codes, steps }),
              },
            }),
        });
        setCortex(report);
        setStats((st) => ({
          ...st,
          cloudCalls: st.cloudCalls + (report.inferenceSource === InferenceSource.IN_CLOUD ? 1 : 0) + (report.grounding ? 1 : 0),
        }));
        await persist({
          stage: "AIRWORTHINESS_CORTEX",
          blueprintId: s.blueprint.id,
          verdict: report.verdict,
          toolCalls: report.toolCalls.length,
          refusedToolCalls: report.toolCalls.filter((t) => !t.accepted).length,
          groundingSources: report.grounding?.citations.length ?? 0,
          inferenceMode: report.inferenceModeUsed,
          inferenceSource: report.inferenceSource ?? null,
          latencyMs: report.latencyMs,
          reverseFallback: report.reverseFallbackTriggered,
        });
      } finally {
        setIsRunningCortex(false);
      }
    },
    [persist]
  );

  const acceptAudit = useCallback(
    (a: VisionReflexFrameAudit) => {
      setAudit(a);
      const sig = defectSignature(a.fused);
      if (sig !== lastSigRef.current) {
        // A new defect picture: earlier AI annotations and any signature no longer apply.
        lastSigRef.current = sig;
        setAiLock(null);
        setHighlights({});
        setRepairOverlay(null);
        setSignatures([]);
        setEvidence((e) => ({ ...e, release: null }));
        speakRef.current(spokenSummary(a.decision, a.fused));
      }
      // Before/after evidence: keep the first frame that showed a defect.
      if (a.imagePreview && (a.decision.status === "FLIGHT_RELEASE_LOCKED" || a.decision.status === "CAUTION_TORQUE_DRIFT")) {
        const label = a.decision.reasons.slice(0, 2).join("; ");
        setEvidence((e) =>
          e.defect ? e : { ...e, defect: { image: a.imagePreview!, at: a.timestamp, label, frameHash: a.frameHash ?? null } }
        );
      }
      if (a.escalateToCortex && sig !== lastCortexSigRef.current) {
        lastCortexSigRef.current = sig;
        runCortex(a);
      }
      if (sig !== lastPersistedSigRef.current) {
        lastPersistedSigRef.current = sig;
        persist({
          stage: "VISION_REFLEX",
          blueprintId: a.blueprintId,
          directiveCode: a.directiveCode,
          source: a.source,
          status: a.decision.status,
          locked: a.decision.locked,
          mismatchCount: a.decision.mismatchCount,
          visuallyVerified: a.decision.verifiedCount,
          totalFasteners: a.decision.totalCount,
          visionStatus: a.visionStatus,
          inferenceMode: a.inferenceModeUsed,
          inferenceSource: a.inferenceSource ?? null,
          latencyMs: a.latencyMs ?? null,
          redactedCount: a.scrub.redactedCount,
          frameHash: a.frameHash ?? null,
        });
      }
    },
    [persist, runCortex]
  );

  const scanRef = useRef<() => Promise<void>>(async () => {});
  const scan = useCallback(async () => {
    if (scanningRef.current) {
      rescanQueuedRef.current = true;
      setRescanQueued(true);
      return;
    }
    const canvas = canvasRef.current;
    if (!canvas) return;
    scanningRef.current = true;
    setIsScanning(true);
    setScanStartedAt(Date.now());
    setScanStage(null);
    lastScanAtRef.current = Date.now();
    try {
      const s = live.current;
      const image =
        s.sourceKind === "camera" && videoRef.current
          ? renderCameraFrame(canvas, videoRef.current, s.nodes, true)
          : renderSimulatedFrame(canvas, s.blueprint, s.nodes);
      const keyAtCapture = s.imageKey;
      const frameHash = image ? await sha256Hex(image) : undefined;
      const raw = await runOnDeviceVisionReflex({
        blueprint: s.blueprint,
        nodes: s.nodes,
        source: s.sourceKind,
        imageDataUrl: image,
        mechanicNote: s.mechanicNote,
        policy: s.policy,
        requestedMode: s.requestedMode,
        offline: s.offline,
        allowCloudSecondOpinion: s.allowSecondOpinion,
        onStage: (stage) => setScanStage({ stage, at: Date.now() }),
      });
      const a: VisionReflexFrameAudit = { ...raw, frameHash };
      // Discard results for an assembly the user has already left.
      if (a.blueprintId !== live.current.blueprint.id) return;
      auditImageKeyRef.current = keyAtCapture;
      lastSourceRef.current = a.inferenceSource;
      const cloudAttempts = a.attempts.filter((x) => x.inferenceSource === InferenceSource.IN_CLOUD);
      const onDevice = a.inferenceSource === InferenceSource.ON_DEVICE;
      setStats((st) => ({
        ...st,
        scans: st.scans + 1,
        onDeviceScans: st.onDeviceScans + (onDevice ? 1 : 0),
        framesKeptLocal: st.framesKeptLocal + (onDevice && cloudAttempts.length === 0 ? 1 : 0),
        cloudCalls: st.cloudCalls + cloudAttempts.length,
        redactions: st.redactions + a.scrub.redactedCount,
        onDeviceMs: onDevice && a.latencyMs !== null ? keep(st.onDeviceMs, a.latencyMs) : st.onDeviceMs,
        cloudMs: cloudAttempts.reduce((acc, x) => keep(acc, x.latencyMs), st.cloudMs),
      }));
      // Records may have changed while the model was thinking; apply the latest ones.
      acceptAudit(refuseAudit(a, live.current.nodes, live.current.policy));
    } finally {
      scanningRef.current = false;
      setIsScanning(false);
      if (rescanQueuedRef.current) {
        rescanQueuedRef.current = false;
        setRescanQueued(false);
        setTimeout(() => scanRef.current(), 0);
      }
    }
  }, [acceptAudit]);
  scanRef.current = scan;

  // Simulation: render immediately, scan (debounced) whenever the image or routing changes.
  useEffect(() => {
    if (sourceKind !== "canvas_sim") return;
    if (canvasRef.current) renderSimulatedFrame(canvasRef.current, blueprint, nodes);
    const t = setTimeout(() => scanRef.current(), SCAN_DEBOUNCE_MS);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [imageKey, routingKey, sourceKind]);

  // Records-only change: re-apply rules to the last findings, no model call.
  useEffect(() => {
    const a = live.current.audit;
    if (!a || a.blueprintId !== blueprint.id) return;
    if (auditImageKeyRef.current !== live.current.imageKey) return; // a fresh scan is coming
    acceptAudit(refuseAudit(a, live.current.nodes, live.current.policy));
    setStats((st) => ({ ...st, rulesOnlyUpdates: st.rulesOnlyUpdates + 1 }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recordKey]);

  // Camera mode: live preview loop
  useEffect(() => {
    if (sourceKind !== "camera") return;
    let raf = 0;
    const draw = () => {
      if (canvasRef.current && videoRef.current && !scanningRef.current) {
        renderCameraFrame(canvasRef.current, videoRef.current, live.current.nodes, false);
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [sourceKind]);

  // Camera mode: continuous scanning, paced by where inference is running.
  useEffect(() => {
    if (sourceKind !== "camera" || !liveScan) return;
    const id = setInterval(() => {
      const period = lastSourceRef.current === InferenceSource.IN_CLOUD ? LIVE_SCAN_CLOUD_MS : LIVE_SCAN_ON_DEVICE_MS;
      if (!scanningRef.current && Date.now() - lastScanAtRef.current >= period) scanRef.current();
    }, 500);
    return () => clearInterval(id);
  }, [sourceKind, liveScan]);

  // Assembly switched (tabs here or the sidebar switcher): start a fresh inspection.
  const bpRef = useRef(blueprint.id);
  useEffect(() => {
    if (bpRef.current === blueprint.id) return;
    bpRef.current = blueprint.id;
    setNodes(blueprint.nodes);
    setSelectedNodeId(blueprint.nodes[0].id);
    setMechanicNote(blueprint.defaultMechanicNote);
    setAudit(null);
    setCortex(null);
    setSignatures([]);
    setEvidence({ defect: null, release: null });
    const c = chainsRef.current.get(blueprint.id);
    setChainVerification(null);
    if (c) verifyChain(c.sealed).then(setChainVerification);
    lastSigRef.current = "";
    lastCortexSigRef.current = "";
    lastPersistedSigRef.current = "";
  }, [blueprint]);

  // ---------------------------------------------------------------------
  // Camera
  // ---------------------------------------------------------------------
  const stopCamera = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
  };
  useEffect(() => () => stopCamera(), []);

  const setSource = async (next: InspectionSourceKind) => {
    if (next === sourceKind) return;
    if (next === "canvas_sim") {
      stopCamera();
      setLiveScan(false);
      setSourceKind("canvas_sim");
      return;
    }
    setCameraError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment", width: { ideal: 1280 }, height: { ideal: 720 } },
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setAudit(null);
      setCortex(null);
      setSourceKind("camera");
    } catch (e) {
      setCameraError(e instanceof Error ? e.message : "Camera unavailable");
    }
  };

  // ---------------------------------------------------------------------
  // Interactions
  // ---------------------------------------------------------------------
  const selectedNode = nodes.find((n) => n.id === selectedNodeId) || nodes[0];
  const mutateSelected = (fn: (n: HardwareFastenerNode) => HardwareFastenerNode) =>
    setNodes((prev) => prev.map((n) => (n.id === selectedNode.id ? fn(n) : n)));

  const toggleBolt = () =>
    mutateSelected((n) => {
      const next = !n.boltInstalled;
      return {
        ...n,
        boltInstalled: next,
        castleNutInstalled: next,
        cotterPinInstalled: next ? n.cotterPinInstalled : false,
        currentTorqueFtLbs: next ? n.currentTorqueFtLbs : 0,
      };
    });
  const togglePin = () =>
    mutateSelected((n) => ({ ...n, boltInstalled: true, castleNutInstalled: true, cotterPinInstalled: !n.cotterPinInstalled }));
  const torqueToSpec = () => mutateSelected((n) => ({ ...n, currentTorqueFtLbs: policy.torqueToleranceFtLbs }));
  const toggleCrack = () => mutateSelected((n) => ({ ...n, hasStructuralCrack: !n.hasStructuralCrack }));
  const toggleSignOff = () => mutateSelected((n) => ({ ...n, checklistSignedOff: !(n.checklistSignedOff ?? true) }));
  const setLoggedTorque = (v: number) => mutateSelected((n) => ({ ...n, currentTorqueFtLbs: Number.isFinite(v) ? v : 0 }));

  const fixAll = () =>
    setNodes((prev) =>
      prev.map((n) => ({
        ...n,
        boltInstalled: true,
        castleNutInstalled: true,
        cotterPinInstalled: true,
        currentTorqueFtLbs: Math.max(n.currentTorqueFtLbs, policy.torqueToleranceFtLbs),
        hasStructuralCrack: false,
        checklistSignedOff: true,
      }))
    );

  // Cloud calibration: find the real fasteners once, then every frame is checked on-device.
  const runLocate = async () => {
    const canvas = canvasRef.current;
    const video = videoRef.current;
    if (live.current.sourceKind !== "camera" || !canvas || !video || isLocating) return;
    setIsLocating(true);
    setLocateStatus("Locating fasteners in the cloud…");
    try {
      const frame = renderCameraFrame(canvas, video, live.current.nodes, true, false);
      const r = await locateFasteners({
        imageDataUrl: frame,
        nodes: live.current.blueprint.nodes,
        policy: live.current.policy,
        offline: live.current.offline,
      });
      if (r.ok) {
        setNodes((prev) => prev.map((n) => (r.positions[n.code] ? { ...n, ...r.positions[n.code] } : n)));
        setStats((st) => ({ ...st, cloudCalls: st.cloudCalls + 1, cloudMs: keep(st.cloudMs, r.latencyMs) }));
        const found = Object.keys(r.positions).length;
        setLocateStatus(
          `Guides moved onto ${found}/${live.current.nodes.length} fasteners (${r.detectedCount} detected, IN_CLOUD, ${r.latencyMs} ms). Scans now run on device.`
        );
        speakRef.current(`Located ${found} of ${live.current.nodes.length} fasteners.`);
      } else {
        setLocateStatus(`Auto-locate unavailable: ${r.error}`);
      }
    } finally {
      setIsLocating(false);
    }
  };

  const resetGuides = () => {
    const home = new Map(blueprint.nodes.map((n) => [n.code, n]));
    setNodes((prev) =>
      prev.map((n) => {
        const h = home.get(n.code);
        return h ? { ...n, xPct: h.xPct, yPct: h.yPct } : n;
      })
    );
    setLocateStatus("Guides reset to the template layout.");
  };

  // ---------------------------------------------------------------------
  // Derived view data
  // ---------------------------------------------------------------------
  const currentAudit = audit && audit.blueprintId === blueprint.id ? audit : null;
  const fusedByNode = useMemo(() => {
    const m = new Map<string, NonNullable<typeof currentAudit>["fused"][number]>();
    for (const f of currentAudit?.fused ?? []) m.set(f.nodeId, f);
    return m;
  }, [currentAudit]);
  const rulesPass = Boolean(currentAudit && !currentAudit.decision.locked && !aiLock);
  const stage = releaseStage(rulesPass, signatures, DEFAULT_REQUIRED_SIGNATURES);
  const isCamera = sourceKind === "camera";
  const selectedFused = fusedByNode.get(selectedNode.id);
  const readBy =
    currentAudit?.inferenceSource === InferenceSource.ON_DEVICE
      ? "On device"
      : currentAudit?.inferenceSource === InferenceSource.IN_CLOUD
      ? "Cloud"
      : currentAudit
      ? "No model"
      : "—";

  const signRelease = (sig: InspectorSignature) => {
    const next = [...signatures, sig];
    const st = releaseStage(true, next, DEFAULT_REQUIRED_SIGNATURES);
    setSignatures(next);
    setShowSignOff(false);
    const names = next.map((x) => x.name).join(" and ");
    speakRef.current(st === "RELEASED" ? `Released. Signed by ${names}.` : `First signature recorded. An independent second inspector must sign.`);
    if (st === "RELEASED" && currentAudit?.imagePreview) {
      setEvidence((e) => ({
        ...e,
        release: {
          image: currentAudit.imagePreview!,
          at: new Date().toLocaleTimeString(),
          label: `Released by ${names}`,
          frameHash: currentAudit.frameHash ?? null,
        },
      }));
    }
    persist({
      stage: "RELEASE_SIGNOFF",
      blueprintId: blueprint.id,
      directiveCode: blueprint.directiveCode,
      signatureIndex: next.length,
      requiredSignatures: DEFAULT_REQUIRED_SIGNATURES,
      inspectorName: sig.name,
      identityProvider: sig.provider,
      verifiedIdentity: sig.verifiedIdentity,
      signedAtIso: sig.signedAt,
      frameHash: sig.frameHash,
      releaseStage: st,
      status: st === "RELEASED" ? "RELEASED" : "AWAITING_INDEPENDENT_INSPECTOR",
    });
  };

  voiceCommandRef.current = (c: VoiceCommand) => {
    if (c === "scan") scanRef.current();
    else if (c === "locate") runLocate();
    else if (c === "stop") setVoiceEnabled(false);
    else if (c === "status") {
      const a = live.current.audit;
      speak(a ? spokenSummary(a.decision, a.fused) : "No scan yet.");
    }
  };

  const decisionStats: Array<[string, string]> = [
    ["Visually verified", currentAudit ? `${currentAudit.decision.verifiedCount}/${currentAudit.decision.totalCount}` : "—"],
    ["Record mismatch", currentAudit ? String(currentAudit.decision.mismatchCount) : "—"],
    ["Read by", readBy],
    ["Latency", currentAudit?.latencyMs != null ? `${currentAudit.latencyMs} ms` : "—"],
    ["Cloud calls", String(stats.cloudCalls)],
    ["Signatures", `${signatures.length}/${DEFAULT_REQUIRED_SIGNATURES}`],
    [
      "Record chain",
      chainVerification ? (chainVerification.ok ? `${chainVerification.count} linked` : "Broken") : "—",
    ],
  ];

  const short = ASSEMBLY_SHORT[blueprint.id] ?? "ASM";

  return (
    <div className="mx-auto max-w-[1600px] space-y-6">
      <video ref={videoRef} className="hidden" playsInline muted />

      {/* Header */}
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <Kicker n="01">Inspect</Kicker>
          <h1 className="display mt-2 text-[30px] leading-tight sm:text-[36px]">{blueprint.title}</h1>
          <p className="mt-1 font-mono text-[11.5px] text-faint">
            {blueprint.airframeOrSystem} · {blueprint.directiveCode}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex border border-rule" role="group" aria-label="Source">
            {(
              [
                ["canvas_sim", "Simulated"],
                ["camera", "Camera"],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                onClick={() => setSource(k)}
                aria-pressed={sourceKind === k}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-[12.5px] ${
                  sourceKind === k ? "bg-raised text-fg" : "text-dim hover:text-fg"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <Toggle on={app.simulatedOffline} onClick={() => app.setSimulatedOffline(!app.simulatedOffline)} title="Simulate a bay with no signal">
{app.browserOffline ? "Offline (real)" : "0-bar bay"}
          </Toggle>
          <Toggle on={voiceEnabled} onClick={() => setVoiceEnabled((v) => !v)} title={voice.note || "Speak results; listen for “scan”, “status”, “locate”"}>
            {voiceEnabled ? (voice.listening ? (voice.localRecognition ? "Hands-free · device" : "Hands-free · cloud speech") : "Hands-free · readout") : "Hands-free"}
          </Toggle>
        </div>
      </header>

      {/* Routing & policy, inline: the controls a demo needs on this screen */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3 border-y border-rule py-3 text-[12.5px]">
        <label className="flex items-center gap-2 text-dim">
          <span className="kicker">Mode</span>
          <select
            value={requestedMode}
            onChange={(e) => setRequestedMode(e.target.value as InferenceMode)}
            className="border border-rule bg-panel px-2 py-1 font-mono text-[11.5px] text-fg"
          >
            {MODES.map((m) => (
              <option key={m.mode} value={m.mode}>
                {m.mode.toUpperCase()} · {m.label}
              </option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-2 text-dim">
          <span className="kicker">Torque spec</span>
          <input
            type="range"
            min={25}
            max={60}
            step={1}
            value={policy.torqueToleranceFtLbs}
            onChange={(e) => setPolicy((p) => ({ ...p, torqueToleranceFtLbs: parseFloat(e.target.value), source: "user_override" }))}
            className="w-24 accent-[rgb(var(--chromate-rgb))]"
          />
          <span className="font-mono text-fg">{policy.torqueToleranceFtLbs.toFixed(0)} ft-lbs</span>
          <span className="font-mono text-[10.5px] text-faint">
            {policy.source === "remote_config_live" ? "Remote Config" : policy.source === "user_override" ? "override" : "default"}
          </span>
        </label>
        <Toggle
          on={policy.strictItarPrivacyLock}
          onClick={() => setPolicy((p) => ({ ...p, strictItarPrivacyLock: !p.strictItarPrivacyLock, source: "user_override" }))}
          title="Force every model call on device"
        >
          ITAR lock
        </Toggle>
        <Link href="/setup" className="ml-auto font-mono text-[11px] uppercase tracking-[0.14em] text-faint hover:text-fg">
          All routing &amp; policy
        </Link>
      </div>

      {!cloudConfigured && app.hardware.state !== "AVAILABLE" && app.hardware.state !== "CHECKING" && (
        <p className="border-l-2 border-warn bg-warn/5 px-4 py-3 text-[13px] text-dim">
          <span>
            <span className="kicker mr-2 text-warn">Note</span>
            No model can see the fasteners here: this browser has no on-device Gemini Nano and no Firebase project is connected.
            Rules and redaction still run, and the interlock stays locked, by design.{" "}
            <button onClick={() => app.setShowConfig(true)} className="text-chromate underline-offset-2 hover:underline">
              Connect a project
            </button>{" "}
            or{" "}
            <Link href="/setup" className="text-chromate underline-offset-2 hover:underline">
              set up the on-device model
            </Link>
            .
          </span>
        </p>
      )}

      {/* Assembly tabs */}
      <div className="grid grid-cols-1 border-l border-t border-rule md:grid-cols-3" role="tablist" aria-label="Assembly">
        {TORQRA_BLUEPRINTS.map((bp) => {
          const active = bp.id === blueprint.id;
          return (
            <button
              key={bp.id}
              role="tab"
              aria-selected={active}
              onClick={() => app.setBlueprintId(bp.id)}
              className={`relative min-w-0 border-b border-r border-rule px-4 py-3 text-left transition-colors ${
                active ? "bg-panel" : "hover:bg-panel/60"
              }`}
            >
              {active && <span className="absolute inset-x-0 top-0 h-[2px] bg-chromate" />}
              <div className={`truncate text-[14px] ${active ? "text-fg" : "text-dim"}`}>{bp.title}</div>
              <div className="mt-0.5 truncate font-mono text-[10.5px] text-faint">
                {ASSEMBLY_SHORT[bp.id]} · {bp.directiveCode} · {bp.nodes.length} fasteners
              </div>
            </button>
          );
        })}
      </div>

      {/* Decision */}
      <DecisionStrip
        decision={currentAudit?.decision ?? null}
        aiLock={aiLock}
        stage={stage}
        signatures={signatures}
        requiredSignatures={DEFAULT_REQUIRED_SIGNATURES}
        command={currentAudit?.immediateHangarCommand ?? (isScanning ? "Scanning…" : "Waiting for the first scan.")}
        stats={decisionStats}
        chain={chainVerification}
        isCameraMode={isCamera}
        scan={
          isScanning
            ? {
                startedAt: scanStartedAt,
                queued: rescanQueued,
                stage: scanStage?.stage ?? null,
                stageAt: scanStage?.at ?? scanStartedAt,
                deviceMs: median(stats.onDeviceMs) ?? 20000,
                cloudMs: median(stats.cloudMs) ?? 7000,
                willAskCloud: Boolean(cloudConfigured && !offline && !policy.strictItarPrivacyLock && allowSecondOpinion),
              }
            : null
        }
        canReport={Boolean(currentAudit)}
        onSign={() => setShowSignOff(true)}
        onClearAiLock={() => setAiLock(null)}
        onFixAll={fixAll}
        onReset={() => setNodes(blueprint.nodes)}
        onReport={() => setShowReport(true)}
      />

      <div className="grid gap-6 xl:grid-cols-[1.2fr_1fr]">
        {/* LEFT: figure + work step */}
        <div className="min-w-0 space-y-6">
          <figure className="frame p-4">
            <figcaption className="fig-cap mb-3">
              <span>
                <b>Fig. 1</b> · {isCamera ? "Live camera" : "Simulated frame"}
                {isScanning && <span className="ml-2 text-chromate">scanning…</span>}
              </span>
              <span className="flex items-center gap-3">
                <button
                  onClick={() => setShowVectors((p) => !p)}
                  className={`uppercase tracking-[0.16em] ${showVectors ? "text-chromate" : "text-faint hover:text-dim"}`}
                >
                  Callouts {showVectors ? "on" : "off"}
                </button>
                <span>
                  {currentAudit?.inferenceSource === InferenceSource.ON_DEVICE
                    ? `read on device · ${currentAudit.latencyMs} ms`
                    : currentAudit?.inferenceSource === InferenceSource.IN_CLOUD
                    ? `read in cloud · ${currentAudit.latencyMs} ms`
                    : "not read by a model"}
                </span>
              </span>
            </figcaption>

            <div className="relative aspect-[2/1] w-full select-none overflow-hidden border border-rule bg-black">
              <canvas ref={canvasRef} width={760} height={380} className="h-full w-full" />
              {(isScanning || isLocating) && <div aria-hidden className="scan-beam z-20" />}
              {nodes.map((node) => {
                const f = fusedByNode.get(node.id);
                const color = f ? RING[f.state] : RING.UNVERIFIED;
                const verified = f?.verification === "vision";
                const isSel = node.id === selectedNode.id;
                const hl = highlights[node.code];
                const aiSteps = repairOverlay?.codes.includes(node.code) ? repairOverlay.steps : null;
                const showCallout = showVectors && f && f.state !== "VERIFIED_NOMINAL";
                return (
                  <button
                    key={node.id}
                    onClick={() => setSelectedNodeId(node.id)}
                    aria-label={`${node.code}: ${f ? f.state.replace(/_/g, " ").toLowerCase() : "not inspected"}`}
                    style={{ left: `${node.xPct}%`, top: `${node.yPct}%` }}
                    className="absolute -translate-x-1/2 -translate-y-1/2 focus:outline-none"
                  >
                    <span
                      style={{ borderColor: color, boxShadow: hl ? `0 0 0 4px ${color}55, 0 0 22px ${color}` : undefined }}
                      className={`block h-[13vw] max-h-[78px] w-[13vw] max-w-[78px] rounded-full border-2 ${verified ? "" : "border-dashed"} ${
                        isSel ? "outline outline-1 outline-offset-4 outline-fg/70" : ""
                      }`}
                    />
                    {f?.recordMismatch && (
                      <span className="absolute -top-3 left-1/2 -translate-x-1/2 whitespace-nowrap bg-bad px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-[0.12em] text-page">
                        Record mismatch
                      </span>
                    )}
                    {showCallout && (
                      <span
                        className={`pointer-events-none absolute top-1/2 z-10 hidden w-52 -translate-y-1/2 border border-chromate/70 bg-page/95 p-2 text-left shadow-xl sm:block ${
                          node.xPct > 60 ? "right-[88px]" : "left-[88px]"
                        }`}
                      >
                        <span className="block font-mono text-[9px] uppercase tracking-[0.14em] text-chromate">
                          {aiSteps ? "Cortex repair overlay" : "Repair callout"} · {node.code}
                        </span>
                        {aiSteps && aiSteps.length > 0 ? (
                          <span className="mt-0.5 block text-[10.5px] text-fg">{aiSteps.slice(0, 3).map((s, i) => `${i + 1}. ${s}`).join("  ")}</span>
                        ) : (
                          <span className="mt-0.5 block text-[10.5px] text-fg">{f.actionRequired}</span>
                        )}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* title block */}
            <div className="mt-3 flex flex-wrap border-l border-t border-rule font-mono text-[10px]">
              {[
                ["Dwg", `${short}-01`],
                ["Source", isCamera ? "camera" : "simulated"],
                ["Mode", (currentAudit?.inferenceModeUsed ?? requestedMode).replace(/_/g, " ")],
                ["Guides", isCamera && locateStatus?.startsWith("Guides moved") ? "auto-located" : "template"],
                ["Scale", "NTS"],
              ].map(([k, v]) => (
                <div key={k} className="flex-auto whitespace-nowrap border-b border-r border-rule px-2 py-1.5">
                  <span className="uppercase tracking-[0.14em] text-faint">{k}</span>
                  <span className="ml-2 text-dim">{v}</span>
                </div>
              ))}
            </div>

            {isCamera && (
              <div className="mt-3 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <button onClick={() => scanRef.current()} disabled={isScanning} className="btn-primary btn-sm disabled:opacity-50">
Scan frame
                  </button>
                  <button onClick={runLocate} disabled={isLocating} className="btn btn-sm disabled:opacity-50" title="One cloud detection call; scans then run on device">
{isLocating ? "Locating…" : "Auto-locate"}
                  </button>
                  <button onClick={resetGuides} className="btn btn-sm" title="Put the guides back on the template layout">
Reset guides
                  </button>
                  <label className="ml-1 flex cursor-pointer items-center gap-2 font-mono text-[11px] text-dim">
                    <input type="checkbox" checked={liveScan} onChange={(e) => setLiveScan(e.target.checked)} className="accent-[rgb(var(--chromate-rgb))]" />
                    Continuous · {LIVE_SCAN_ON_DEVICE_MS / 1000}s device / {LIVE_SCAN_CLOUD_MS / 1000}s cloud
                  </label>
                  <Link href="/panel-template" className="ml-auto font-mono text-[11px] uppercase tracking-[0.14em] text-faint hover:text-fg">
                    Build a test panel
                  </Link>
                </div>
                {locateStatus && <p className="font-mono text-[11px] text-chromate">{locateStatus}</p>}
              </div>
            )}
            {cameraError && <p className="mt-3 font-mono text-[11px] text-bad">Camera: {cameraError}</p>}
            {voiceEnabled && voice.note && (
              <p className="mt-3 font-mono text-[11px] text-faint">
                {voice.note}
                {voice.lastHeard ? ` Heard: “${voice.lastHeard}”` : ""}
              </p>
            )}
          </figure>

          {/* Work step: the selected fastener */}
          <section className="panel" aria-label="Work step">
            <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-rule px-5 py-3">
              <div className="flex flex-wrap items-baseline gap-3">
                <span className="kicker">Work step</span>
                <span className="font-mono text-[15px] font-semibold text-fg">{selectedNode.code}</span>
                <span className="text-[14px] text-dim">{selectedNode.label}</span>
              </div>
              <span className="font-mono text-[11px] text-faint">
                #{selectedNode.partNumber} · {selectedNode.faaReference}
              </span>
            </div>
            <div className="space-y-5 p-5">
              {!isCamera && (
                <div>
                  <div className="kicker mb-2">Hardware · simulation</div>
                  <div className="grid grid-cols-2 gap-2 2xl:grid-cols-4">
                    <button onClick={toggleBolt} className={`btn btn-sm justify-center ${selectedNode.boltInstalled ? "" : "border-bad text-bad"}`}>
                      {selectedNode.boltInstalled ? "Bolt in (pull it)" : "Bolt missing (install)"}
                    </button>
                    <button onClick={togglePin} className={`btn btn-sm justify-center ${selectedNode.cotterPinInstalled ? "" : "border-warn text-warn"}`}>
                      {selectedNode.cotterPinInstalled ? "Cotter pin in" : "Cotter pin missing"}
                    </button>
                    <button onClick={torqueToSpec} className="btn btn-sm justify-center">
                      Torque to {policy.torqueToleranceFtLbs.toFixed(0)} ft-lbs
                    </button>
                    <button onClick={toggleCrack} className={`btn btn-sm justify-center ${selectedNode.hasStructuralCrack ? "border-bad text-bad" : ""}`}>
                      {selectedNode.hasStructuralCrack ? "Remove crack" : "Add crack"}
                    </button>
                  </div>
                </div>
              )}
              <div>
                <div className="kicker mb-2">Records · what the paperwork says{isCamera ? " (the camera is the physical truth)" : ""}</div>
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    onClick={toggleSignOff}
                    aria-pressed={selectedNode.checklistSignedOff ?? true}
                    className={`btn btn-sm ${(selectedNode.checklistSignedOff ?? true) ? "border-faint text-fg" : "text-faint"}`}
                  >
                    Checklist: {(selectedNode.checklistSignedOff ?? true) ? "signed off" : "open"}
                  </button>
                  <label className="flex items-center gap-2 text-[13px] text-dim">
                    Torque log
                    <input
                      type="number"
                      step={0.5}
                      value={selectedNode.currentTorqueFtLbs}
                      onChange={(e) => setLoggedTorque(parseFloat(e.target.value))}
                      className="w-20 border border-rule bg-page px-2 py-1.5 font-mono text-fg"
                    />
                    ft-lbs
                  </label>
                  {selectedFused && (
                    <span className="font-mono text-[11px]" style={{ color: RING[selectedFused.state] }}>
                      Result: {selectedFused.state.replace(/_/g, " ").toLowerCase()}
                    </span>
                  )}
                </div>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-3 border-t border-rule px-5 py-3">
              <span className="kicker">Mechanic note</span>
              <input
                type="text"
                value={mechanicNote}
                onChange={(e) => setMechanicNote(e.target.value)}
                aria-label="Mechanic note, redacted on this device before any model sees it"
                className="min-w-[220px] flex-1 border border-rule bg-page px-3 py-1.5 font-mono text-[12px] text-fg"
              />
              <button onClick={() => scanRef.current()} className="btn btn-sm">
Re-scan
              </button>
            </div>
          </section>
        </div>

        {/* RIGHT: findings + readout */}
        <div className="min-w-0 space-y-6">
          <FindingsCard audit={currentAudit} assemblyShort={short} selectedNodeId={selectedNode.id} onSelect={setSelectedNodeId} />
          <ReadoutPanel audit={currentAudit} threshold={policy.cortexEscalationThreshold} />
        </div>
      </div>

      <CortexPanel
        report={cortex && currentAudit ? cortex : null}
        isRunning={isRunningCortex}
        canRun={Boolean(currentAudit)}
        onRun={() => currentAudit && runCortex(currentAudit)}
        enableSearchGrounding={enableSearchGrounding}
        onToggleGrounding={() => setEnableSearchGrounding(!enableSearchGrounding)}
      />

      <HybridProofPanel stats={stats} />


      {showSignOff && currentAudit && (
        <SignOffDialog
          decision={currentAudit.decision}
          assembly={blueprint.title}
          directiveCode={blueprint.directiveCode}
          existing={signatures}
          requiredSignatures={DEFAULT_REQUIRED_SIGNATURES}
          frameHash={currentAudit.frameHash ?? null}
          identity={identity}
          cloudConfigured={cloudConfigured}
          onGoogleSignIn={app.googleSignIn}
          onSignOutForSecondInspector={app.switchAccount}
          onSign={signRelease}
          onClose={() => setShowSignOff(false)}
        />
      )}
      {showReport && currentAudit && (
        <InspectionReport
          blueprint={blueprint}
          audit={currentAudit}
          cortex={cortex}
          signatures={signatures}
          stage={stage}
          requiredSignatures={DEFAULT_REQUIRED_SIGNATURES}
          chain={chainVerification}
          evidence={evidence}
          policy={policy}
          onClose={() => setShowReport(false)}
        />
      )}
    </div>
  );
}
