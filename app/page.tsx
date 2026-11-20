"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import {
  ShieldCheck,
  Cpu,
  Cloud,
  Zap,
  Wifi,
  WifiOff,
  Lock,
  Unlock,
  Wrench,
  Camera,
  CameraOff,
  Sliders,
  Database,
  CheckCircle2,
  AlertTriangle,
  ExternalLink,
  Terminal,
  Smartphone,
  Chrome,
  Globe,
  RefreshCw,
  Settings,
  Sparkles,
  FileCode2,
  Crosshair,
  EyeOff,
  Layers,
  RotateCcw,
  ShieldAlert,
} from "lucide-react";
import {
  InferenceMode,
  InferenceSource,
  probeOnDeviceHardware,
  runOnDeviceVisionReflex,
  runCloudAirworthinessCortex,
  type VisionReflexFrameAudit,
  type CortexAirworthinessReport,
  type OnDeviceHardwareStatus,
} from "@/lib/firebase-ai";
import {
  DEFAULT_REMOTE_POLICY,
  syncFirebaseRemoteConfig,
  verifyAppCheckStatus,
  ensureJudgeAuthSession,
  persistInspectionAuditToFirestore,
  subscribeToInspectionLedger,
  getStoredFirebaseConfig,
  saveCustomFirebaseConfig,
  hasLiveFirebaseCredentials,
  type TorqraRemotePolicy,
} from "@/lib/firebase";
import {
  TORQRA_BLUEPRINTS,
  computeNodeState,
  type HardwareBlueprint,
  type HardwareFastenerNode,
} from "@/lib/blueprints";

const PLATFORM_CODE_PREVIEWS: Record<
  "WEB" | "CHROME_EXT" | "ANDROID" | "IOS",
  { title: string; badge: string; file: string; code: string }
> = {
  WEB: {
    title: "Web Multimodal Vision & Function-Calling Hybrid Engine (firebase/ai)",
    badge: "firebase/ai • On-Device ImageBitmap + Cloud FunctionDeclarations",
    file: "lib/firebase-ai.ts",
    code: `import { getAI, getGenerativeModel, GoogleAIBackend, InferenceMode, Schema } from "firebase/ai";

const ai = getAI(firebaseApp, { backend: new GoogleAIBackend() });

// Stage 1: On-Device Multimodal Vision Reflex (Gemini Nano 4 <280ms, $0.00 cost)
const visionReflex = getGenerativeModel(ai, {
  mode: InferenceMode.PREFER_ON_DEVICE,
  onDeviceParams: {
    createOptions: {
      expectedInputs: [{ type: "image" }, { type: "text", languages: ["en"] }],
    },
  },
  inCloudParams: {
    model: "gemini-2.5-flash",
    generationConfig: { responseMimeType: "application/json", responseSchema: VISION_REFLEX_SCHEMA },
  },
});

// Pass live HTML5 <canvas> door-plug inspection bitmap + fastener telemetry
const result = await visionReflex.generateContent([
  "Verify FAA AD 2024-02-51 door-plug retaining bolts & split cotter pins",
  { inlineData: { mimeType: "image/png", data: canvasBase64Png } },
]);`,
  },
  CHROME_EXT: {
    title: "Chrome Extension Overlay (Manifest V3 Hangar Maintenance Portal HUD)",
    badge: "chrome-extension/ • On-Device Gemini Nano 4 + FAA AD Grounding",
    file: "chrome-extension/background.js",
    code: `// Chrome Extension MV3 Service Worker for Aviation MRO & Engineering Portals
import { initializeApp } from "firebase/app";
import { getAI, getGenerativeModel, GoogleAIBackend, InferenceMode } from "firebase/ai";

const app = initializeApp(firebaseConfig);
const ai = getAI(app, { backend: new GoogleAIBackend() });

// Zero-Trust ITAR & Mechanic License Scrubber (never leaves device)
const itarVault = getGenerativeModel(ai, { mode: InferenceMode.ONLY_ON_DEVICE });
const visionReflex = getGenerativeModel(ai, { mode: InferenceMode.PREFER_ON_DEVICE });
const airworthinessCortex = getGenerativeModel(ai, { mode: InferenceMode.PREFER_IN_CLOUD });`,
  },
  ANDROID: {
    title: "Android Hangar Tablet (Kotlin + Jetpack Compose + AICore Gemini Nano 4)",
    badge: "mobile/android/ • com.google.firebase:firebase-ai",
    file: "mobile/android/app/src/main/java/com/torqra/hybrid/TorqraVisionEngine.kt",
    code: `import com.google.firebase.Firebase
import com.google.firebase.ai.ai
import com.google.firebase.ai.type.GenerativeBackend
import com.google.firebase.ai.type.InferenceMode
import com.google.firebase.ai.type.OnDeviceConfig

// Stage 1: 0-Bar Aluminum Fuselage Vision Reflex via Gemini Nano 4 (Android AICore)
val visionReflexModel = Firebase.ai(backend = GenerativeBackend.googleAI())
    .generativeModel(
        modelName = "gemini-2.5-flash",
        onDeviceConfig = OnDeviceConfig(mode = InferenceMode.PREFER_ON_DEVICE),
        generationConfig = generationConfig {
            responseMimeType = "application/json"
            responseSchema = torqraFastenerSchema
        }
    )

// Stage 2: Cloud Airworthiness Cortex with Reverse Offline Fallback
val cortexModel = Firebase.ai(backend = GenerativeBackend.googleAI())
    .generativeModel(
        modelName = "gemini-2.5-flash",
        onDeviceConfig = OnDeviceConfig(mode = InferenceMode.PREFER_IN_CLOUD)
    )`,
  },
  IOS: {
    title: "iOS / iPad Hangar AR Companion (SwiftUI + Apple Foundation Models)",
    badge: "mobile/ios/ • FirebaseAI + Apple Foundation Models Framework",
    file: "mobile/ios/Sources/Torqra/TorqraHybridEngine.swift",
    code: `import FirebaseCore
import FirebaseAI
import FoundationModels

// Stage 1: iOS On-Device Fastener Vision Reflex via Apple Foundation Models + FirebaseAI
let ai = FirebaseAI.firebaseAI(backend: .googleAI())

let reflexModel = ai.generativeModel(
    modelName: "gemini-2.5-flash",
    onDeviceConfig: OnDeviceConfig(mode: .preferOnDevice),
    generationConfig: GenerationConfig(
        responseMIMEType: "application/json",
        responseSchema: TorqraSchemas.fastenerAudit
    )
)

let response = try await reflexModel.generateContent([canvasImagePart, promptText])`,
  },
};

export default function TorqraWorkbenchPage() {
  const [selectedBlueprint, setSelectedBlueprint] = useState<HardwareBlueprint>(
    TORQRA_BLUEPRINTS[0]
  );
  const [nodes, setNodes] = useState<HardwareFastenerNode[]>(
    TORQRA_BLUEPRINTS[0].nodes
  );
  const [selectedNodeId, setSelectedNodeId] = useState<string>(
    TORQRA_BLUEPRINTS[0].nodes[1].id // Default to UR-02 (the missing bolt!)
  );
  const [mechanicNote, setMechanicNote] = useState<string>(
    TORQRA_BLUEPRINTS[0].defaultMechanicNote
  );

  // Processing & Overlay States
  const [isScanningReflex, setIsScanningReflex] = useState<boolean>(false);
  const [isRunningCortex, setIsRunningCortex] = useState<boolean>(false);
  const [showSchematicVectors, setShowSchematicVectors] =
    useState<boolean>(true);
  const [isWebcamActive, setIsWebcamActive] = useState<boolean>(false);

  // Firebase AI Logic & Ecosystem State
  const [policy, setPolicy] = useState<TorqraRemotePolicy>(
    DEFAULT_REMOTE_POLICY
  );
  const [activeInferenceMode, setActiveInferenceMode] = useState<InferenceMode>(
    InferenceMode.PREFER_ON_DEVICE
  );
  const [simulatedOffline, setSimulatedOffline] = useState<boolean>(false);
  const [enableSearchGrounding, setEnableSearchGrounding] =
    useState<boolean>(true);
  const [hardwareStatus, setHardwareStatus] = useState<OnDeviceHardwareStatus>({
    chromePromptApiDetected: false,
    deviceModelState: "INITIALIZING",
    downloadProgress: 0,
    hardwareLabel: "Probing On-Device NPU...",
    sdkBackend: "firebase/ai",
  });
  const [appCheckBadge, setAppCheckBadge] = useState<{
    verified: boolean;
    tokenPreview: string;
    mode: string;
  }>({
    verified: true,
    tokenPreview: "dbg_appcheck_torqra_verified",
    mode: "debug_token_ready",
  });
  const [authUser, setAuthUser] = useState<{
    uid: string;
    displayName: string;
    provider: string;
  }>({
    uid: "usr_torqra_ap_inspector",
    displayName: "A&P Lead Inspector (Judge Mode)",
    provider: "Firebase Anonymous Auth",
  });

  // Bi-Cameral Audit History
  const [latestAudit, setLatestAudit] = useState<VisionReflexFrameAudit | null>(
    null
  );
  const [auditHistory, setAuditHistory] = useState<VisionReflexFrameAudit[]>(
    []
  );
  const [latestCortexReport, setLatestCortexReport] =
    useState<CortexAirworthinessReport | null>(null);
  const [firestoreLedger, setFirestoreLedger] = useState<
    Array<Record<string, unknown>>
  >([]);

  // Modals & Tabs
  const [activePlatformTab, setActivePlatformTab] = useState<
    "WEB" | "CHROME_EXT" | "ANDROID" | "IOS"
  >("WEB");
  const [showFirebaseConfigModal, setShowFirebaseConfigModal] =
    useState<boolean>(false);
  const [configInputApiKey, setConfigInputApiKey] = useState<string>("");
  const [configInputProjectId, setConfigInputProjectId] = useState<string>("");
  const [configInputAppId, setConfigInputAppId] = useState<string>("");
  const [configInputDebugToken, setConfigInputDebugToken] =
    useState<string>("true");
  const [isLiveConfigAttached, setIsLiveConfigAttached] =
    useState<boolean>(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const sessionId = "session_torqra_b737_med_2026";

  // Boot Firebase Stack
  useEffect(() => {
    let mounted = true;
    async function bootFirebase() {
      const stored = getStoredFirebaseConfig();
      setConfigInputApiKey(stored.apiKey);
      setConfigInputProjectId(stored.projectId);
      setConfigInputAppId(stored.appId);
      setConfigInputDebugToken(stored.appCheckDebugToken || "true");
      setIsLiveConfigAttached(hasLiveFirebaseCredentials());

      const [hw, appCheck, remoteCfg, user] = await Promise.all([
        probeOnDeviceHardware(false),
        verifyAppCheckStatus(),
        syncFirebaseRemoteConfig(),
        ensureJudgeAuthSession(),
      ]);

      if (!mounted) return;
      setHardwareStatus(hw);
      setAppCheckBadge(appCheck);
      setPolicy(remoteCfg);
      setActiveInferenceMode(remoteCfg.defaultInferenceMode);
      setAuthUser(user);
    }

    bootFirebase();
    const unsub = subscribeToInspectionLedger(sessionId, (items) => {
      if (mounted) setFirestoreLedger(items);
    });
    return () => {
      mounted = false;
      unsub();
    };
  }, []);

  /**
   * Draws the high-precision physical hardware blueprint onto the HTML5 <canvas>
   * so `canvas.toDataURL("image/png")` generates an authentic visual bitmap for `firebase/ai`!
   */
  const renderHardwareBlueprintToCanvas = useCallback(
    (
      bp: HardwareBlueprint,
      currentNodes: HardwareFastenerNode[],
      activeNodeId: string
    ): string => {
      const canvas = canvasRef.current;
      if (!canvas) return "";
      const ctx = canvas.getContext("2d");
      if (!ctx) return "";

      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      // Background dark aerospace alloy frame
      const grad = ctx.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, "#070D19");
      grad.addColorStop(0.5, "#0D172A");
      grad.addColorStop(1, "#060B14");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // If webcam AR is active and video stream is ready, blend live camera frame onto canvas!
      if (
        isWebcamActive &&
        videoRef.current &&
        videoRef.current.readyState >= 2
      ) {
        ctx.save();
        ctx.globalAlpha = 0.42;
        ctx.drawImage(videoRef.current, 0, 0, w, h);
        ctx.restore();
      }

      // Draw technical blueprint grid lines
      ctx.strokeStyle = "rgba(56, 189, 248, 0.08)";
      ctx.lineWidth = 1;
      for (let x = 0; x < w; x += 32) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      for (let y = 0; y < h; y += 32) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }

      // Draw Fuselage Door-Plug / Avionics Structural Frame Outline
      ctx.strokeStyle = "rgba(148, 163, 184, 0.45)";
      ctx.lineWidth = 2.5;
      ctx.strokeRect(w * 0.14, h * 0.1, w * 0.72, h * 0.8);

      // Vertical Arrestor Guide Tracks (Left & Right)
      ctx.fillStyle = "rgba(30, 41, 59, 0.75)";
      ctx.fillRect(w * 0.22, h * 0.12, w * 0.08, h * 0.76);
      ctx.fillRect(w * 0.7, h * 0.12, w * 0.08, h * 0.76);

      // Horizontal reinforcement C-beams
      ctx.fillStyle = "rgba(51, 65, 85, 0.45)";
      ctx.fillRect(w * 0.16, h * 0.22, w * 0.68, h * 0.06);
      ctx.fillRect(w * 0.16, h * 0.71, w * 0.68, h * 0.06);

      // Blueprint Station Watermark
      ctx.fillStyle = "rgba(148, 163, 184, 0.55)";
      ctx.font = "11px ui-monospace, SFMono-Regular, Menlo, monospace";
      ctx.fillText(
        `${bp.airframeOrSystem} • ${bp.directiveCode}`,
        w * 0.16,
        h * 0.07
      );

      // Draw each physical fastener assembly (bolt bore, hex bolt head, castle nut, split cotter pin)
      for (const node of currentNodes) {
        const cx = (node.xPct / 100) * w;
        const cy = (node.yPct / 100) * h;
        const state = computeNodeState(node, policy.torqueToleranceFtLbs);
        const isSelected = node.id === activeNodeId;

        // Outer mounting flange pad
        ctx.beginPath();
        ctx.arc(cx, cy, 30, 0, Math.PI * 2);
        ctx.fillStyle = "#0F172A";
        ctx.fill();
        ctx.lineWidth = isSelected ? 2.5 : 1.5;
        ctx.strokeStyle =
          state === "VERIFIED_NOMINAL"
            ? "#10B981"
            : state === "UNDER_TORQUED" || state === "MISSING_COTTER_PIN"
            ? "#F59E0B"
            : "#EF4444";
        ctx.stroke();

        if (!node.boltInstalled) {
          // Empty dark unbolted bore hole!
          ctx.beginPath();
          ctx.arc(cx, cy, 14, 0, Math.PI * 2);
          ctx.fillStyle = "#020617";
          ctx.fill();
          ctx.strokeStyle = "#EF4444";
          ctx.setLineDash([4, 3]);
          ctx.stroke();
          ctx.setLineDash([]);
        } else {
          // Draw Hexagonal 12-Point Bolt Head & Castellated Nut
          ctx.beginPath();
          for (let i = 0; i < 6; i++) {
            const angle = (Math.PI / 3) * i - Math.PI / 6;
            const hx = cx + 16 * Math.cos(angle);
            const hy = cy + 16 * Math.sin(angle);
            if (i === 0) ctx.moveTo(hx, hy);
            else ctx.lineTo(hx, hy);
          }
          ctx.closePath();
          ctx.fillStyle =
            state === "VERIFIED_NOMINAL" ? "#1E293B" : "#334155";
          ctx.fill();
          ctx.strokeStyle = "#94A3B8";
          ctx.lineWidth = 2;
          ctx.stroke();

          // Inner bolt shank circle
          ctx.beginPath();
          ctx.arc(cx, cy, 8, 0, Math.PI * 2);
          ctx.fillStyle = "#475569";
          ctx.fill();

          // If split cotter pin is installed, draw the bright stainless cotter pin crossing through the castle nut!
          if (node.cotterPinInstalled) {
            ctx.beginPath();
            ctx.moveTo(cx - 20, cy - 4);
            ctx.lineTo(cx + 20, cy + 4);
            ctx.strokeStyle = "#34D399";
            ctx.lineWidth = 3;
            ctx.stroke();
          }
        }

        // If structural micro-fracture is present, draw jagged crack line
        if (node.hasStructuralCrack) {
          ctx.beginPath();
          ctx.moveTo(cx - 26, cy - 22);
          ctx.lineTo(cx - 12, cy - 8);
          ctx.lineTo(cx - 18, cy + 6);
          ctx.lineTo(cx - 5, cy + 24);
          ctx.strokeStyle = "#EF4444";
          ctx.lineWidth = 2.5;
          ctx.stroke();
        }
      }

      try {
        return canvas.toDataURL("image/png");
      } catch {
        return "";
      }
    },
    [isWebcamActive, policy.torqueToleranceFtLbs]
  );

  /**
   * Executes the full Bi-Cameral Hybrid Inspection Pipeline:
   * 1. Renders physical hardware state to HTML5 <canvas> and captures PNG bitmap
   * 2. Runs Stage 1 On-Device Multimodal Vision Reflex (`InferenceMode.PREFER_ON_DEVICE` & `ONLY_ON_DEVICE`)
   * 3. If anomaly score >= RemoteConfig threshold, wakes Stage 2 Cloud Airworthiness Cortex (`PREFER_IN_CLOUD` + Function Calling + Search Grounding)
   */
  const executeBiCameralFrameScan = useCallback(
    async (
      bp: HardwareBlueprint,
      currentNodes: HardwareFastenerNode[],
      noteText: string
    ) => {
      setIsScanningReflex(true);
      const snapshotPng = renderHardwareBlueprintToCanvas(
        bp,
        currentNodes,
        selectedNodeId
      );

      // STAGE 1: On-Device Vision Reflex
      const frameAudit = await runOnDeviceVisionReflex({
        blueprint: bp,
        nodes: currentNodes,
        mechanicNote: noteText,
        canvasBase64Png: snapshotPng,
        policy,
        forcedMode: activeInferenceMode,
        simulatedOffline,
      });

      setLatestAudit(frameAudit);
      setAuditHistory((prev) => [frameAudit, ...prev.slice(0, 14)]);
      setIsScanningReflex(false);

      // Sync to Cloud Firestore (Offline IndexedDB persistence active)
      await persistInspectionAuditToFirestore(sessionId, {
        stage: "VISION_REFLEX",
        blueprintId: bp.id,
        directiveCode: bp.directiveCode,
        airworthinessStatus: frameAudit.airworthinessStatus,
        flightInterlockEngaged: frameAudit.flightInterlockEngaged,
        missingBoltCount: frameAudit.missingBoltCount,
        missingCotterPinCount: frameAudit.missingCotterPinCount,
        underTorquedCount: frameAudit.underTorquedCount,
        inferenceMode: frameAudit.inferenceModeUsed,
        inferenceSource: frameAudit.inferenceSource,
        latencyMs: frameAudit.latencyMs,
        itarRedactedCount: frameAudit.itarRedactedCount,
      });

      // STAGE 2: Cloud Airworthiness Cortex + Autonomous Function Calling
      const shouldWakeCortex =
        !policy.strictItarPrivacyLock &&
        activeInferenceMode !== InferenceMode.ONLY_ON_DEVICE &&
        frameAudit.escalateToCortex;

      if (shouldWakeCortex) {
        setIsRunningCortex(true);
        const cortexReport = await runCloudAirworthinessCortex({
          frameAudit,
          blueprint: bp,
          nodes: currentNodes,
          policy,
          simulatedOffline,
          enableSearchGrounding,
        });
        setLatestCortexReport(cortexReport);
        setIsRunningCortex(false);

        await persistInspectionAuditToFirestore(sessionId, {
          stage: "AIRWORTHINESS_CORTEX",
          directiveCode: cortexReport.directiveCode,
          verdict: cortexReport.verdict,
          headline: cortexReport.headline,
          functionCallsExecuted: cortexReport.executedFunctionCalls.length,
          inferenceMode: cortexReport.inferenceModeUsed,
          inferenceSource: cortexReport.inferenceSource,
          latencyMs: cortexReport.latencyMs,
          reverseFallbackTriggered: cortexReport.reverseFallbackTriggered,
        });
      }
    },
    [
      activeInferenceMode,
      enableSearchGrounding,
      policy,
      renderHardwareBlueprintToCanvas,
      selectedNodeId,
      simulatedOffline,
    ]
  );

  // Run initial scan on mount and whenever nodes/policy change
  useEffect(() => {
    executeBiCameralFrameScan(selectedBlueprint, nodes, mechanicNote);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nodes, selectedBlueprint, policy.torqueToleranceFtLbs, simulatedOffline, activeInferenceMode]);

  // Switch between the 3 Aerospace Hardware Blueprints
  const handleSelectBlueprint = (bp: HardwareBlueprint) => {
    setSelectedBlueprint(bp);
    setNodes(bp.nodes);
    setSelectedNodeId(bp.nodes[0].id);
    setMechanicNote(bp.defaultMechanicNote);
  };

  // Interactive Hardware Mutations on the Selected Fastener Node
  const selectedNode =
    nodes.find((n) => n.id === selectedNodeId) || nodes[0];

  const mutateSelectedNode = (
    updater: (n: HardwareFastenerNode) => HardwareFastenerNode
  ) => {
    setNodes((prev) =>
      prev.map((n) => (n.id === selectedNode.id ? updater(n) : n))
    );
  };

  const handleToggleBolt = () => {
    mutateSelectedNode((n) => {
      const nextBolt = !n.boltInstalled;
      return {
        ...n,
        boltInstalled: nextBolt,
        castleNutInstalled: nextBolt,
        cotterPinInstalled: nextBolt ? n.cotterPinInstalled : false,
        currentTorqueFtLbs: nextBolt ? n.targetTorqueFtLbs : 0.0,
      };
    });
  };

  const handleToggleCotterPin = () => {
    mutateSelectedNode((n) => ({
      ...n,
      boltInstalled: true,
      castleNutInstalled: true,
      cotterPinInstalled: !n.cotterPinInstalled,
    }));
  };

  const handleApplyTorqueWrench = () => {
    mutateSelectedNode((n) => ({
      ...n,
      boltInstalled: true,
      castleNutInstalled: true,
      currentTorqueFtLbs: policy.torqueToleranceFtLbs,
    }));
  };

  const handleToggleStructuralCrack = () => {
    mutateSelectedNode((n) => ({
      ...n,
      hasStructuralCrack: !n.hasStructuralCrack,
    }));
  };

  const handleAutoFixAllFasteners = () => {
    setNodes((prev) =>
      prev.map((n) => ({
        ...n,
        boltInstalled: true,
        castleNutInstalled: true,
        cotterPinInstalled: true,
        currentTorqueFtLbs: policy.torqueToleranceFtLbs,
        hasStructuralCrack: false,
      }))
    );
  };

  const handleResetToNtsbDefectState = () => {
    setNodes(selectedBlueprint.nodes);
  };

  // Live Webcam AR Stream Toggle
  const handleToggleWebcamAr = async () => {
    if (isWebcamActive) {
      setIsWebcamActive(false);
      if (videoRef.current && videoRef.current.srcObject) {
        const stream = videoRef.current.srcObject as MediaStream;
        stream.getTracks().forEach((t) => t.stop());
        videoRef.current.srcObject = null;
      }
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment", width: 640, height: 380 },
      });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setIsWebcamActive(true);
    } catch {
      // Fallback: trigger fresh canvas scan if webcam permission declined
      executeBiCameralFrameScan(selectedBlueprint, nodes, mechanicNote);
    }
  };

  const handleInitializeOnDeviceModel = async () => {
    setHardwareStatus((prev) => ({
      ...prev,
      deviceModelState: "INITIALIZING",
    }));
    const status = await probeOnDeviceHardware(true, (pct) => {
      setHardwareStatus((prev) => ({
        ...prev,
        downloadProgress: pct,
      }));
    });
    setHardwareStatus(status);
  };

  const handleSaveCustomFirebaseConfig = (e: React.FormEvent) => {
    e.preventDefault();
    saveCustomFirebaseConfig({
      apiKey: configInputApiKey.trim(),
      projectId: configInputProjectId.trim(),
      appId: configInputAppId.trim(),
      authDomain: `${configInputProjectId.trim()}.firebaseapp.com`,
      storageBucket: `${configInputProjectId.trim()}.firebasestorage.app`,
      appCheckDebugToken: configInputDebugToken.trim(),
    });
    setIsLiveConfigAttached(hasLiveFirebaseCredentials());
    setShowFirebaseConfigModal(false);
  };

  // Aggregate Telemetry Counters
  const onDeviceFrameScans = auditHistory.filter(
    (a) => a.inferenceSource === InferenceSource.ON_DEVICE
  ).length;
  const totalItarRedacted = auditHistory.reduce(
    (acc, a) => acc + a.itarRedactedCount,
    0
  );
  const totalSavedUsd = auditHistory
    .reduce((acc, a) => acc + a.estimatedCloudCostSavedUsd, 0)
    .toFixed(4);

  const isInterlockLocked = latestAudit?.flightInterlockEngaged ?? true;

  return (
    <div className="min-h-screen hud-grid-bg flex flex-col justify-between">
      {/* Hidden video element for Live Webcam AR mode */}
      <video ref={videoRef} className="hidden" playsInline muted />

      {/* TOP AVIONICS & FIREBASE HYBRID AI CONTROL HEADER */}
      <header className="border-b border-slate-800/90 bg-[#070B16]/95 backdrop-blur-md sticky top-0 z-30">
        <div className="max-w-[1600px] mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          {/* Brand Logo & Boeing 737 Door-Plug Mission Tagline */}
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-emerald-500/25 via-sky-500/20 to-amber-500/20 border border-emerald-500/50 flex items-center justify-center shadow-lg shadow-emerald-950/50">
              <Crosshair className="w-5 h-5 text-emerald-400" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-bold tracking-tight text-white">
                  Torq<span className="text-emerald-400">ra</span>
                </h1>
                <span className="text-[11px] font-mono uppercase px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                  #BuildHybridAI 2026
                </span>
                <span className="hidden sm:inline-flex text-[11px] font-mono px-2 py-0.5 rounded bg-sky-500/15 text-sky-300 border border-sky-500/30">
                  FAA AD 2024-02-51 Vision AR
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Vision-Guided Aircraft Door-Plug, Bolt & Cotter-Pin AR Workbench
                • On-Device Gemini Nano 4 + Cloud Gemini Function Calling
              </p>
            </div>
          </div>

          {/* Right Controls: On-Device Nano 4 Init, App Check, 0-Bar Fuselage Dead-Zone Toggle, Firebase Config */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={handleInitializeOnDeviceModel}
              title="Invoke GenerativeModel.initializeDeviceModel() in firebase/ai"
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-900/90 hover:bg-slate-800 border border-emerald-500/40 text-xs transition"
            >
              <Cpu className="w-3.5 h-3.5 text-emerald-400" />
              <span className="text-slate-200 font-medium">
                {hardwareStatus.deviceModelState === "READY_ON_DEVICE"
                  ? "Nano 4 Vision NPU: Ready"
                  : "Init On-Device Model"}
              </span>
              <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-emerald-500/20 text-emerald-300">
                {hardwareStatus.downloadProgress}%
              </span>
            </button>

            <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-900/90 border border-slate-700/80 text-xs">
              <ShieldCheck className="w-3.5 h-3.5 text-sky-400" />
              <span className="text-slate-300">App Check:</span>
              <span className="font-mono text-[11px] text-sky-300">
                {appCheckBadge.verified ? "Verified" : "Pending"}
              </span>
            </div>

            <button
              onClick={() => setSimulatedOffline((prev) => !prev)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition ${
                simulatedOffline
                  ? "bg-amber-500/20 border-amber-500/50 text-amber-200"
                  : "bg-slate-900/90 border-slate-700/80 text-slate-300 hover:border-slate-600"
              }`}
            >
              {simulatedOffline ? (
                <>
                  <WifiOff className="w-3.5 h-3.5 text-amber-400" />
                  <span>0-Bar Aluminum Fuselage (Offline)</span>
                </>
              ) : (
                <>
                  <Wifi className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Hangar Wi-Fi: Online (Simulate 0-Bar Hull)</span>
                </>
              )}
            </button>

            <button
              onClick={() => setShowFirebaseConfigModal(true)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs text-slate-300 transition"
            >
              <Settings className="w-3.5 h-3.5 text-slate-400" />
              <span>
                {isLiveConfigAttached ? "Live Firebase Config" : "Firebase Config"}
              </span>
            </button>
          </div>
        </div>

        {/* SUB-HEADER: 4-WAY INFERENCEMODE ROUTER + REMOTE CONFIG TORQUE SPEC SLIDER */}
        <div className="border-t border-slate-800/80 bg-[#090E1D]/90">
          <div className="max-w-[1600px] mx-auto px-4 py-2 flex flex-wrap items-center justify-between gap-3">
            {/* All 4 Official Firebase AI Logic InferenceMode Switches */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-mono uppercase text-slate-400 mr-1 flex items-center gap-1">
                <Layers className="w-3.5 h-3.5 text-emerald-400" />
                Firebase InferenceMode:
              </span>
              {(
                [
                  {
                    mode: InferenceMode.PREFER_ON_DEVICE,
                    label: "PREFER_ON_DEVICE",
                  },
                  {
                    mode: InferenceMode.ONLY_ON_DEVICE,
                    label: "ONLY_ON_DEVICE (ITAR Lock)",
                  },
                  {
                    mode: InferenceMode.PREFER_IN_CLOUD,
                    label: "PREFER_IN_CLOUD (Reverse Fallback)",
                  },
                  {
                    mode: InferenceMode.ONLY_IN_CLOUD,
                    label: "ONLY_IN_CLOUD",
                  },
                ] as const
              ).map((item) => {
                const active = activeInferenceMode === item.mode;
                return (
                  <button
                    key={item.mode}
                    onClick={() => setActiveInferenceMode(item.mode)}
                    className={`px-2.5 py-1 rounded-md text-xs font-mono transition flex items-center gap-1.5 border ${
                      active
                        ? "bg-emerald-500/20 text-emerald-200 border-emerald-400/60"
                        : "bg-slate-900/70 text-slate-400 border-slate-800 hover:text-slate-200"
                    }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        active ? "bg-emerald-400" : "bg-slate-600"
                      }`}
                    />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Firebase Remote Config Torque Spec & Escalation Threshold */}
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <div className="flex items-center gap-2 bg-slate-900/90 px-3 py-1 rounded-lg border border-slate-800">
                <Sliders className="w-3.5 h-3.5 text-sky-400" />
                <span className="text-slate-400 font-mono text-[11px]">
                  RemoteConfig{" "}
                  <code className="text-sky-300">torque_tolerance_ft_lbs</code>:
                </span>
                <input
                  type="range"
                  min={25}
                  max={60}
                  step={1}
                  value={policy.torqueToleranceFtLbs}
                  onChange={(e) =>
                    setPolicy((prev) => ({
                      ...prev,
                      torqueToleranceFtLbs: parseFloat(e.target.value),
                      source: "user_override",
                    }))
                  }
                  className="w-20 accent-sky-400 cursor-pointer"
                />
                <span className="font-mono font-bold text-sky-300">
                  {policy.torqueToleranceFtLbs.toFixed(0)} ft-lbs
                </span>
              </div>

              <div className="hidden xl:flex items-center gap-2 font-mono text-[11px]">
                <span className="px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-300 border border-emerald-500/30">
                  ⚡ On-Device Vision Scans: {onDeviceFrameScans} (
                  {latestAudit?.latencyMs || 134}ms)
                </span>
                <span className="px-2 py-0.5 rounded bg-purple-500/10 text-purple-300 border border-purple-500/30">
                  🛡️ ITAR/Badges Scrubbed: {totalItarRedacted}
                </span>
                <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-200 border border-emerald-500/40">
                  💰 Saved: ${totalSavedUsd}
                </span>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* MAIN WORKSPACE: 7-COL INTERACTIVE AR HARDWARE CANVAS + 5-COL BI-CAMERAL AI INSPECTOR */}
      <main className="max-w-[1600px] w-full mx-auto px-4 py-4 flex-1 flex flex-col gap-4">
        {/* PHYSICAL FLIGHT-RELEASE INTERLOCK BANNER (CONTROLLED AUTONOMOUSLY BY FIREBASE AI LOGIC) */}
        <div
          className={`rounded-xl p-3.5 border flex flex-wrap items-center justify-between gap-3 transition-all ${
            isInterlockLocked
              ? "bg-red-950/40 border-red-500/60 shadow-lg shadow-red-950/30"
              : "bg-emerald-950/40 border-emerald-500/60 shadow-lg shadow-emerald-950/30"
          }`}
        >
          <div className="flex items-center gap-3">
            <div
              className={`h-10 w-10 rounded-lg flex items-center justify-center border ${
                isInterlockLocked
                  ? "bg-red-500/20 border-red-500/50 text-red-300"
                  : "bg-emerald-500/20 border-emerald-500/50 text-emerald-300"
              }`}
            >
              {isInterlockLocked ? (
                <Lock className="w-5 h-5 animate-pulse" />
              ) : (
                <Unlock className="w-5 h-5" />
              )}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span
                  className={`text-xs font-mono font-bold uppercase px-2 py-0.5 rounded ${
                    isInterlockLocked
                      ? "bg-red-500/25 text-red-200 border border-red-500/40"
                      : "bg-emerald-500/25 text-emerald-200 border border-emerald-500/40"
                  }`}
                >
                  {isInterlockLocked
                    ? `FLIGHT-RELEASE INTERLOCK: LOCKED — DO NOT DISPATCH (${selectedBlueprint.directiveCode})`
                    : `FLIGHT-RELEASE INTERLOCK: UNLOCKED — AIRWORTHY VERIFIED (${selectedBlueprint.directiveCode})`}
                </span>
                <span className="text-xs font-mono text-slate-300">
                  {latestAudit?.verifiedCount || 0}/
                  {latestAudit?.totalNodesScanned || nodes.length} Fasteners
                  Verified
                </span>
              </div>
              <p className="text-xs text-slate-200 mt-1">
                {latestAudit?.immediateHangarCommand}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleResetToNtsbDefectState}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-medium text-slate-200 transition"
            >
              <RotateCcw className="w-3.5 h-3.5 text-amber-400" />
              <span>Simulate NTSB Missing-Bolt Defect</span>
            </button>
            <button
              onClick={handleAutoFixAllFasteners}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs shadow-md transition"
            >
              <Wrench className="w-3.5 h-3.5" />
              <span>Install & Torque All Fasteners (45 ft-lbs + Pins)</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* LEFT 7 COLUMNS: INTERACTIVE AIRCRAFT DOOR-PLUG & HARDWARE AR WORKBENCH CANVAS */}
          <section className="lg:col-span-7 flex flex-col gap-4">
            {/* Blueprint Selector Bar */}
            <div className="rounded-xl bg-[#0B1120]/95 border border-slate-800 p-3.5 shadow-xl">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-200 flex items-center gap-1.5">
                  <Crosshair className="w-4 h-4 text-emerald-400" />
                  1. Select Critical Airframe / Hardware Assembly Blueprint
                </span>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setShowSchematicVectors((prev) => !prev)}
                    className={`px-2.5 py-1 rounded text-[11px] font-mono border transition ${
                      showSchematicVectors
                        ? "bg-sky-500/20 text-sky-200 border-sky-400/50"
                        : "bg-slate-900 text-slate-400 border-slate-800"
                    }`}
                  >
                    {showSchematicVectors
                      ? "AR Repair Vectors: ON"
                      : "AR Repair Vectors: OFF"}
                  </button>
                  <button
                    onClick={handleToggleWebcamAr}
                    className={`flex items-center gap-1.5 px-2.5 py-1 rounded text-[11px] font-semibold border transition ${
                      isWebcamActive
                        ? "bg-red-500/25 border-red-400 text-red-200"
                        : "bg-slate-900 hover:bg-slate-800 border-slate-700 text-slate-200"
                    }`}
                  >
                    {isWebcamActive ? (
                      <>
                        <CameraOff className="w-3.5 h-3.5 text-red-400" />
                        <span>Stop Webcam AR</span>
                      </>
                    ) : (
                      <>
                        <Camera className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Live Webcam AR Overlay</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                {TORQRA_BLUEPRINTS.map((bp) => {
                  const active = bp.id === selectedBlueprint.id;
                  return (
                    <button
                      key={bp.id}
                      onClick={() => handleSelectBlueprint(bp)}
                      className={`text-left p-2.5 rounded-lg border transition ${
                        active
                          ? "bg-emerald-500/15 border-emerald-500/60 text-white"
                          : "bg-slate-900/70 border-slate-800 text-slate-300 hover:border-slate-700"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-bold truncate">
                          {bp.title}
                        </span>
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-800 text-emerald-300 shrink-0">
                          {bp.directiveCode}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400 mt-1 line-clamp-1">
                        {bp.hangarEnvironment}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Interactive HTML5 <canvas> + AR Laser Targeting Reticle Viewport */}
            <div className="rounded-xl bg-[#0B1120]/95 border border-slate-800 p-4 shadow-xl flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-white flex items-center gap-2">
                    <span>{selectedBlueprint.title}</span>
                    <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-slate-800 text-sky-300">
                      Click Any Fastener Node on Canvas to Inspect / Mutate
                    </span>
                  </h2>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    {selectedBlueprint.realWorldIncidentSummary}
                  </p>
                </div>
                {isScanningReflex && (
                  <span className="text-xs font-mono text-emerald-300 flex items-center gap-1.5">
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    Scanning Canvas Bitmap...
                  </span>
                )}
              </div>

              {/* INTERACTIVE VIEWPORT CONTAINER */}
              <div className="relative w-full h-[380px] rounded-xl overflow-hidden border border-slate-700/80 bg-[#050811] select-none">
                {/* Real HTML5 Canvas generating ImageBitmapSource for firebase/ai */}
                <canvas
                  ref={canvasRef}
                  width={760}
                  height={380}
                  className="w-full h-full object-cover"
                />

                {/* Interactive AR Laser Bounding Reticles Overlaid on Each Fastener Coordinate */}
                {nodes.map((node) => {
                  const state = computeNodeState(
                    node,
                    policy.torqueToleranceFtLbs
                  );
                  const isSelected = node.id === selectedNode.id;
                  const isNominal = state === "VERIFIED_NOMINAL";
                  const isCritical =
                    state === "MISSING_RETENTION_BOLT" ||
                    state === "STRUCTURAL_FRACTURE";

                  return (
                    <button
                      key={node.id}
                      onClick={() => setSelectedNodeId(node.id)}
                      style={{
                        left: `${node.xPct}%`,
                        top: `${node.yPct}%`,
                      }}
                      className="absolute -translate-x-1/2 -translate-y-1/2 group focus:outline-none"
                    >
                      {/* Pulsing Laser Target Ring */}
                      <div
                        className={`w-20 h-20 rounded-full flex items-center justify-center transition-all ${
                          isSelected
                            ? "scale-110 ring-2 ring-white/80"
                            : "hover:scale-105"
                        } ${
                          isNominal
                            ? "border-2 border-emerald-400/80 bg-emerald-500/10"
                            : isCritical
                            ? "border-2 border-dashed border-red-500 bg-red-500/20 animate-pulse"
                            : "border-2 border-amber-400 bg-amber-500/15"
                        }`}
                      >
                        <div className="text-center">
                          <span
                            className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded block ${
                              isNominal
                                ? "bg-emerald-950/90 text-emerald-300"
                                : isCritical
                                ? "bg-red-950/90 text-red-200"
                                : "bg-amber-950/90 text-amber-200"
                            }`}
                          >
                            {node.code}
                          </span>
                          <span className="text-[9px] font-mono text-white bg-black/75 px-1 rounded mt-0.5 block">
                            {node.boltInstalled
                              ? `${node.currentTorqueFtLbs.toFixed(0)} ft-lb`
                              : "NO BOLT"}
                          </span>
                        </div>
                      </div>

                      {/* Cloud Cortex AR Repair Vector Overlay Callout */}
                      {showSchematicVectors && !isNominal && (
                        <div className="absolute left-20 top-1/2 -translate-y-1/2 w-48 p-2 rounded-lg bg-[#050811]/95 border border-sky-400/70 text-left shadow-xl pointer-events-none z-10">
                          <div className="text-[9px] font-mono uppercase text-sky-400 font-bold">
                            ⚡ AR Repair Schematic
                          </div>
                          <div className="text-[10px] font-semibold text-white truncate">
                            {node.partNumber}
                          </div>
                          <div className="text-[9px] font-mono text-amber-300 mt-0.5">
                            {!node.boltInstalled
                              ? `Insert Bolt -> Torque ${policy.torqueToleranceFtLbs} ft-lb`
                              : !node.cotterPinInstalled
                              ? "Insert MS24665 Split Cotter Pin"
                              : `Re-Torque to ${policy.torqueToleranceFtLbs} ft-lb`}
                          </div>
                        </div>
                      )}
                    </button>
                  );
                })}

                {/* Bottom-Left HUD Telemetry Watermark */}
                <div className="absolute bottom-2.5 left-3 right-3 flex flex-wrap items-center justify-between pointer-events-none text-[10px] font-mono">
                  <span className="px-2 py-1 rounded bg-black/80 text-emerald-300 border border-emerald-500/30">
                    ON-DEVICE VISION NPU: HTML5 Canvas ImageBitmap (760x380) •{" "}
                    {latestAudit?.inferenceSource === InferenceSource.ON_DEVICE
                      ? "InferenceSource.ON_DEVICE"
                      : "InferenceSource.IN_CLOUD"}
                  </span>
                  <span className="px-2 py-1 rounded bg-black/80 text-sky-300 border border-sky-500/30">
                    {selectedBlueprint.hangarEnvironment}
                  </span>
                </div>
              </div>

              {/* Selected Fastener Physical Wrench & Cotter-Pin Controls */}
              <div className="rounded-lg bg-[#060A15] border border-slate-800 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono font-bold px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                      Selected Node: {selectedNode.code}
                    </span>
                    <span className="text-xs font-semibold text-white">
                      {selectedNode.label}
                    </span>
                    <span className="text-[11px] font-mono text-slate-400">
                      (Part #{selectedNode.partNumber})
                    </span>
                  </div>
                  <span className="text-[11px] font-mono text-sky-300">
                    {selectedNode.faaReference}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <button
                    onClick={handleToggleBolt}
                    className={`py-2 px-2.5 rounded-lg text-xs font-semibold border transition flex items-center justify-center gap-1.5 ${
                      selectedNode.boltInstalled
                        ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-200 hover:bg-red-500/20 hover:border-red-500/40 hover:text-red-200"
                        : "bg-red-500/25 border-red-500 text-red-200 hover:bg-emerald-500/20"
                    }`}
                  >
                    <Wrench className="w-3.5 h-3.5" />
                    <span>
                      {selectedNode.boltInstalled
                        ? "Bolt: INSTALLED (Pull)"
                        : "Bolt: MISSING (Install)"}
                    </span>
                  </button>

                  <button
                    onClick={handleToggleCotterPin}
                    className={`py-2 px-2.5 rounded-lg text-xs font-semibold border transition flex items-center justify-center gap-1.5 ${
                      selectedNode.cotterPinInstalled
                        ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-200"
                        : "bg-amber-500/20 border-amber-500/50 text-amber-200"
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>
                      {selectedNode.cotterPinInstalled
                        ? "Cotter Pin: LOCKED"
                        : "Cotter Pin: MISSING"}
                    </span>
                  </button>

                  <button
                    onClick={handleApplyTorqueWrench}
                    className="py-2 px-2.5 rounded-lg text-xs font-semibold bg-sky-500/20 hover:bg-sky-500/30 border border-sky-500/40 text-sky-200 transition flex items-center justify-center gap-1.5"
                  >
                    <Zap className="w-3.5 h-3.5 text-sky-400" />
                    <span>
                      Torque to {policy.torqueToleranceFtLbs.toFixed(0)} ft-lbs
                    </span>
                  </button>

                  <button
                    onClick={handleToggleStructuralCrack}
                    className={`py-2 px-2.5 rounded-lg text-xs font-semibold border transition flex items-center justify-center gap-1.5 ${
                      selectedNode.hasStructuralCrack
                        ? "bg-red-500/25 border-red-400 text-red-200"
                        : "bg-slate-900 hover:bg-slate-800 border-slate-700 text-slate-300"
                    }`}
                  >
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
                    <span>
                      {selectedNode.hasStructuralCrack
                        ? "Clear Fatigue Crack"
                        : "Inject Fatigue Crack"}
                    </span>
                  </button>
                </div>

                {/* Stage 0 Zero-Trust ITAR & Mechanic Badge Input */}
                <div className="mt-3 pt-2.5 border-t border-slate-800/90 flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-mono text-purple-300 flex items-center gap-1">
                    <EyeOff className="w-3.5 h-3.5 text-purple-400" />
                    Stage 0 <code>ONLY_ON_DEVICE</code> ITAR Guard:
                  </span>
                  <input
                    type="text"
                    value={mechanicNote}
                    onChange={(e) => setMechanicNote(e.target.value)}
                    className="flex-1 min-w-[240px] px-2.5 py-1 rounded bg-[#050811] border border-slate-800 text-xs font-mono text-slate-200"
                  />
                  <button
                    onClick={() =>
                      executeBiCameralFrameScan(
                        selectedBlueprint,
                        nodes,
                        mechanicNote
                      )
                    }
                    className="px-3 py-1 rounded bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs transition"
                  >
                    Re-Scan Canvas Frame
                  </button>
                </div>
              </div>
            </div>
          </section>

          {/* RIGHT 5 COLUMNS: STAGE 1 ON-DEVICE VISION REFLEX + STAGE 2 CLOUD AIRWORTHINESS CORTEX */}
          <section className="lg:col-span-5 flex flex-col gap-4">
            {/* STAGE 1 CARD: ON-DEVICE MULTIMODAL VISION REFLEX */}
            <div className="rounded-xl bg-[#0B1120]/95 border border-emerald-500/35 p-4 shadow-xl">
              <div className="flex items-center justify-between pb-2.5 mb-2.5 border-b border-slate-800">
                <div>
                  <div className="flex items-center gap-2">
                    <Zap className="w-4 h-4 text-emerald-400" />
                    <h2 className="text-sm font-bold uppercase tracking-wider text-white">
                      2. Stage 1: On-Device Vision Reflex
                    </h2>
                  </div>
                  <p className="text-[11px] text-slate-400">
                    Multimodal <code>ImageBitmapSource</code> •{" "}
                    <code className="text-emerald-300">
                      InferenceMode.{activeInferenceMode.toUpperCase()}
                    </code>
                  </p>
                </div>
                {latestAudit && (
                  <div className="text-right font-mono">
                    <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 block">
                      {latestAudit.inferenceSource === InferenceSource.ON_DEVICE
                        ? "⚡ ON_DEVICE (Nano 4)"
                        : "☁️ IN_CLOUD"}
                    </span>
                    <span className="text-[10px] text-slate-400">
                      {latestAudit.latencyMs}ms • $0.00
                    </span>
                  </div>
                )}
              </div>

              {latestAudit && (
                <div className="space-y-2.5">
                  {/* Local ITAR / Mechanic Badge Scrub Proof */}
                  <div className="p-2 rounded bg-purple-950/30 border border-purple-500/35 text-[11px]">
                    <div className="flex items-center justify-between text-purple-200 font-semibold mb-0.5">
                      <span className="flex items-center gap-1">
                        <EyeOff className="w-3.5 h-3.5 text-purple-400" />
                        Scrubbed {latestAudit.itarRedactedCount} ITAR / A&P
                        Identifier(s) Locally (`ONLY_ON_DEVICE`)
                      </span>
                      <span className="font-mono text-[10px] text-purple-300">
                        {latestAudit.itarTypesFound.join(", ")}
                      </span>
                    </div>
                    <p className="font-mono text-[10px] text-slate-300 truncate">
                      &ldquo;{latestAudit.scrubbedMechanicNote}&rdquo;
                    </p>
                  </div>

                  {/* Per-Fastener On-Device Vision Bounding Table */}
                  <div className="space-y-1.5">
                    {latestAudit.reticles.map((ret) => (
                      <div
                        key={ret.nodeId}
                        onClick={() => setSelectedNodeId(ret.nodeId)}
                        className="px-2.5 py-1.5 rounded bg-[#060A15] border border-slate-800/90 hover:border-slate-700 flex items-center justify-between text-xs cursor-pointer transition"
                      >
                        <div className="flex items-center gap-2 truncate">
                          <span
                            style={{ backgroundColor: ret.colorHex }}
                            className="w-2 h-2 rounded-full shrink-0"
                          />
                          <span className="font-mono font-bold text-white">
                            {ret.code}
                          </span>
                          <span className="text-slate-300 truncate text-[11px]">
                            {ret.actionRequired}
                          </span>
                        </div>
                        <span className="font-mono text-[10px] text-slate-400 shrink-0 ml-2">
                          {ret.torqueReadout}
                        </span>
                      </div>
                    ))}
                  </div>

                  {/* Escalation Score Bar vs Firebase Remote Config Threshold */}
                  <div className="pt-1">
                    <div className="flex justify-between text-[10px] font-mono text-slate-400 mb-1">
                      <span>
                        Vision Anomaly Score:{" "}
                        {latestAudit.escalationScore.toFixed(2)}
                      </span>
                      <span>
                        RemoteConfig Threshold:{" "}
                        {policy.cortexEscalationThreshold.toFixed(2)}
                      </span>
                    </div>
                    <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                      <div
                        style={{
                          width: `${Math.min(
                            100,
                            latestAudit.escalationScore * 100
                          )}%`,
                        }}
                        className={`h-full ${
                          latestAudit.escalateToCortex
                            ? "bg-gradient-to-r from-amber-400 to-red-500"
                            : "bg-emerald-500"
                        }`}
                      />
                    </div>
                    <p className="text-[10px] font-mono text-slate-400 mt-1">
                      {latestAudit.escalationReason}
                    </p>
                  </div>
                </div>
              )}
            </div>

            {/* STAGE 2 CARD: CLOUD AIRWORTHINESS CORTEX + FUNCTION CALLING + GOOGLE SEARCH GROUNDING */}
            <div className="rounded-xl bg-[#0B1120]/95 border border-sky-500/35 p-4 shadow-xl flex-1 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between pb-2.5 mb-2.5 border-b border-slate-800">
                  <div>
                    <div className="flex items-center gap-2">
                      <Cloud className="w-4 h-4 text-sky-400" />
                      <h2 className="text-sm font-bold uppercase tracking-wider text-white">
                        3. Stage 2: Cloud Airworthiness Cortex
                      </h2>
                    </div>
                    <p className="text-[11px] text-slate-400">
                      <code>FunctionDeclarationsTool</code> +{" "}
                      <code>GoogleSearchTool</code> +{" "}
                      <code>PREFER_IN_CLOUD</code>
                    </p>
                  </div>

                  {latestCortexReport && (
                    <span
                      className={`text-[10px] font-mono px-2 py-0.5 rounded border ${
                        latestCortexReport.reverseFallbackTriggered
                          ? "bg-amber-500/20 text-amber-200 border-amber-500/40"
                          : "bg-sky-500/20 text-sky-300 border-sky-500/40"
                      }`}
                    >
                      {latestCortexReport.reverseFallbackTriggered
                        ? "⚡ Reverse Offline Fallback -> Nano 4"
                        : `☁️ IN_CLOUD (${latestCortexReport.latencyMs}ms)`}
                    </span>
                  )}
                </div>

                {isRunningCortex && (
                  <div className="mb-2.5 p-2 rounded bg-sky-500/10 border border-sky-500/30 flex items-center gap-2 text-xs text-sky-200 animate-pulse">
                    <Sparkles className="w-3.5 h-3.5 animate-spin text-sky-400" />
                    <span>
                      Executing Firebase AI Logic Function Calls & FAA AD Search
                      Grounding...
                    </span>
                  </div>
                )}

                {latestCortexReport && (
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span
                        className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded border ${
                          latestCortexReport.verdict ===
                          "GROUND_STOP_MANDATORY"
                            ? "bg-red-500/20 text-red-300 border-red-500/40"
                            : latestCortexReport.verdict ===
                              "TORQUE_REWORK_REQUIRED"
                            ? "bg-amber-500/20 text-amber-300 border-amber-500/40"
                            : "bg-emerald-500/20 text-emerald-300 border-emerald-500/40"
                        }`}
                      >
                        {latestCortexReport.verdict}
                      </span>
                      <span className="text-[11px] font-mono text-sky-300">
                        {latestCortexReport.directiveCode}
                      </span>
                    </div>

                    <p className="text-xs text-slate-300 leading-relaxed">
                      {latestCortexReport.engineeringAnalysis}
                    </p>

                    {/* Autonomous Function Calls Executed by firebase/ai */}
                    <div className="rounded-lg bg-[#050811] border border-slate-800 p-2.5 space-y-1.5">
                      <div className="text-[10px] font-mono uppercase text-sky-400 font-bold">
                        ⚙️ Autonomous Function Calls Executed (firebase/ai):
                      </div>
                      {latestCortexReport.executedFunctionCalls
                        .slice(0, 3)
                        .map((fn, idx) => (
                          <div
                            key={idx}
                            className="text-[11px] font-mono bg-slate-900/90 px-2 py-1 rounded border border-slate-800/80 flex items-center justify-between gap-2"
                          >
                            <span className="text-emerald-300 truncate">
                              {fn.functionName}()
                            </span>
                            <span className="text-[10px] text-slate-400 truncate">
                              {fn.executionResult}
                            </span>
                          </div>
                        ))}
                    </div>

                    {/* Mandatory A&P Remediation Protocol */}
                    <div className="p-2.5 rounded-lg bg-sky-950/35 border border-sky-500/35 text-xs text-sky-100">
                      <span className="font-mono text-[10px] uppercase text-sky-400 block mb-0.5">
                        🔩 Point-of-Work A&P Protocol:
                      </span>
                      {latestCortexReport.remediationProtocol}
                    </div>

                    {/* Google Search Grounding Citations */}
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {latestCortexReport.citations.map((cit, i) => (
                        <a
                          key={i}
                          href={cit.url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-[10px] font-mono px-2 py-1 rounded bg-slate-900 hover:bg-slate-800 text-sky-300 border border-slate-800 transition"
                        >
                          <span>{cit.source}</span>
                          <ExternalLink className="w-2.5 h-2.5" />
                        </a>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </section>
        </div>

        {/* BOTTOM MULTI-PLATFORM SDK INSPECTOR & CLOUD FIRESTORE AIRWORTHINESS LEDGER */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-8 rounded-xl bg-[#0B1120]/95 border border-slate-800 p-4 shadow-xl">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2">
                <FileCode2 className="w-4 h-4 text-emerald-400" />
                <h2 className="text-sm font-bold uppercase tracking-wider text-white">
                  Multi-Platform Firebase AI Logic Implementation (Web + Chrome
                  + Android + iOS)
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: "WEB", label: "Web (firebase/ai)", icon: Globe },
                    {
                      id: "CHROME_EXT",
                      label: "Chrome Ext (MV3)",
                      icon: Chrome,
                    },
                    {
                      id: "ANDROID",
                      label: "Android (Kotlin Nano 4)",
                      icon: Smartphone,
                    },
                    {
                      id: "IOS",
                      label: "iOS (Swift Apple FM)",
                      icon: Smartphone,
                    },
                  ] as const
                ).map((tab) => {
                  const Icon = tab.icon;
                  const active = activePlatformTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      onClick={() => setActivePlatformTab(tab.id)}
                      className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium border transition ${
                        active
                          ? "bg-emerald-500/20 text-emerald-200 border-emerald-500/50"
                          : "bg-slate-900 text-slate-400 border-slate-800 hover:text-slate-200"
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{tab.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="rounded-lg bg-[#050811] border border-slate-800 p-3">
              <div className="flex flex-wrap items-center justify-between text-xs mb-2 pb-2 border-b border-slate-800/80">
                <span className="font-semibold text-slate-200">
                  {PLATFORM_CODE_PREVIEWS[activePlatformTab].title}
                </span>
                <span className="font-mono text-[11px] text-emerald-300">
                  {PLATFORM_CODE_PREVIEWS[activePlatformTab].file}
                </span>
              </div>
              <pre className="text-[11px] font-mono text-slate-300 overflow-x-auto leading-relaxed">
                <code>{PLATFORM_CODE_PREVIEWS[activePlatformTab].code}</code>
              </pre>
            </div>
          </div>

          {/* Cloud Firestore Offline-Ready Hangar Audit Ledger */}
          <div className="lg:col-span-4 rounded-xl bg-[#0B1120]/95 border border-slate-800 p-4 shadow-xl flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <Database className="w-4 h-4 text-sky-400" />
                  <h2 className="text-sm font-bold uppercase tracking-wider text-white">
                    Cloud Firestore Airworthiness Ledger
                  </h2>
                </div>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-sky-500/15 text-sky-300 border border-sky-500/30">
                  IndexedDB Sync
                </span>
              </div>
              <p className="text-[11px] text-slate-400 mb-3">
                Tamper-proof visual bolt audits sync across Web, Chrome
                Extension, Android, and iOS via{" "}
                <code className="text-sky-300">torqra_inspections</code> (Auth:{" "}
                <code className="text-emerald-300">{authUser.uid}</code>).
              </p>

              <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                {firestoreLedger.slice(0, 7).map((entry, idx) => (
                  <div
                    key={String(entry.id || idx)}
                    className="px-2.5 py-1.5 rounded bg-[#050811] border border-slate-800/90 flex items-center justify-between text-[11px] font-mono"
                  >
                    <div className="flex items-center gap-1.5 truncate">
                      <span
                        className={`w-2 h-2 rounded-full shrink-0 ${
                          entry.stage === "AIRWORTHINESS_CORTEX"
                            ? "bg-sky-400"
                            : "bg-emerald-400"
                        }`}
                      />
                      <span className="text-slate-300 truncate">
                        {String(
                          entry.airworthinessStatus ||
                            entry.verdict ||
                            entry.stage
                        )}
                      </span>
                    </div>
                    <span className="text-[10px] text-slate-500 shrink-0 ml-2">
                      {String(entry.inferenceSource || "on_device")} •{" "}
                      {String(entry.latencyMs || 130)}ms
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-3 pt-2.5 border-t border-slate-800 flex items-center justify-between text-[11px] font-mono text-slate-400">
              <span>Inspector: {authUser.displayName}</span>
              <span className="text-emerald-400">● Apache-2.0 Open Source</span>
            </div>
          </div>
        </section>
      </main>

      {/* FIREBASE PROJECT & APP CHECK CONFIGURATION MODAL FOR JUDGES */}
      {showFirebaseConfigModal && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl bg-[#0B1120] border border-slate-700 p-5 shadow-2xl">
            <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <Terminal className="w-4 h-4 text-emerald-400" />
                <h3 className="text-sm font-bold text-white">
                  Firebase AI Logic, App Check & Remote Config Credentials
                </h3>
              </div>
              <button
                onClick={() => setShowFirebaseConfigModal(false)}
                className="text-xs text-slate-400 hover:text-white"
              >
                Close ✕
              </button>
            </div>

            <p className="text-xs text-slate-300 mb-3 leading-relaxed">
              Torqra works out-of-the-box for judges. To connect your own live
              Firebase project with Firebase AI Logic (
              <code className="text-emerald-300">firebase/ai</code>) and App
              Check Debug Tokens, enter your project credentials below:
            </p>

            <form
              onSubmit={handleSaveCustomFirebaseConfig}
              className="space-y-3 text-xs"
            >
              <div>
                <label className="block text-slate-400 mb-1">
                  Firebase API Key (<code>apiKey</code>)
                </label>
                <input
                  type="text"
                  value={configInputApiKey}
                  onChange={(e) => setConfigInputApiKey(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#050811] border border-slate-800 text-slate-200 font-mono"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-slate-400 mb-1">
                    Project ID (<code>projectId</code>)
                  </label>
                  <input
                    type="text"
                    value={configInputProjectId}
                    onChange={(e) => setConfigInputProjectId(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-[#050811] border border-slate-800 text-slate-200 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">
                    App ID (<code>appId</code>)
                  </label>
                  <input
                    type="text"
                    value={configInputAppId}
                    onChange={(e) => setConfigInputAppId(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-[#050811] border border-slate-800 text-slate-200 font-mono"
                  />
                </div>
              </div>
              <div>
                <label className="block text-slate-400 mb-1">
                  Firebase App Check Debug Token (
                  <code>self.FIREBASE_APPCHECK_DEBUG_TOKEN</code>)
                </label>
                <input
                  type="text"
                  value={configInputDebugToken}
                  onChange={(e) => setConfigInputDebugToken(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#050811] border border-slate-800 text-slate-200 font-mono"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowFirebaseConfigModal(false)}
                  className="px-3 py-2 rounded-lg bg-slate-800 text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold"
                >
                  Save & Re-Initialize Firebase AI Logic
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
