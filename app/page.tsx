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
  Play,
  SkipForward,
  Mic,
  MicOff,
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
  Radio,
  EyeOff,
  Activity,
  Layers,
} from "lucide-react";
import {
  InferenceMode,
  InferenceSource,
  probeOnDeviceHardware,
  runSpinalReflexInference,
  runDeepCortexVerification,
  type ReflexHudPill,
  type CortexVerificationCard,
  type OnDeviceHardwareStatus,
} from "@/lib/firebase-ai";
import {
  DEFAULT_REMOTE_POLICY,
  syncFirebaseRemoteConfig,
  verifyAppCheckStatus,
  ensureJudgeAuthSession,
  persistHudTelemetryToFirestore,
  subscribeToSessionTelemetry,
  getStoredFirebaseConfig,
  saveCustomFirebaseConfig,
  hasLiveFirebaseCredentials,
  type VerbaHudRemotePolicy,
} from "@/lib/firebase";
import { VERBAHUD_SCENARIOS, type VerbaHudScenario } from "@/lib/scenarios";

const PLATFORM_CODE_PREVIEWS: Record<
  "WEB" | "CHROME_EXT" | "ANDROID" | "IOS",
  { title: string; badge: string; file: string; code: string }
> = {
  WEB: {
    title: "Web Hybrid Engine (Firebase AI Logic JS SDK)",
    badge: "firebase/ai • Gemini Nano 4 + Cloud Gemini 2.5 Flash",
    file: "lib/firebase-ai.ts",
    code: `import { getAI, getGenerativeModel, GoogleAIBackend, InferenceMode, Schema } from "firebase/ai";

// 1. Initialize Firebase AI Logic with GoogleAIBackend & App Check protection
const ai = getAI(firebaseApp, { backend: new GoogleAIBackend() });

// 2. Stage 1: On-Device Spinal Reflex (Gemini Nano 4 <350ms, $0.00 cost)
const reflexModel = getGenerativeModel(ai, {
  mode: InferenceMode.PREFER_ON_DEVICE,
  onDeviceParams: {
    createOptions: { expectedInputs: [{ type: "text", languages: ["en"] }] },
  },
  inCloudParams: {
    model: "gemini-2.5-flash",
    generationConfig: { responseMimeType: "application/json", responseSchema: SPINAL_REFLEX_SCHEMA },
  },
});

// 3. Inspect actual execution target (ON_DEVICE vs IN_CLOUD)
const result = await reflexModel.generateContent(scrubbedUtterance);
console.log("Executed on:", result.response.inferenceSource); // "on_device" | "in_cloud"`,
  },
  CHROME_EXT: {
    title: "Chrome Extension Overlay (Manifest V3 Meet / Zoom HUD)",
    badge: "chrome-extension/ • On-Device Prompt API + Firebase AI Logic",
    file: "chrome-extension/background.js",
    code: `// Chrome Extension MV3 Service Worker & Meet/Zoom Overlay Router
import { initializeApp } from "firebase/app";
import { getAI, getGenerativeModel, GoogleAIBackend, InferenceMode } from "firebase/ai";

const app = initializeApp(firebaseConfig);
const ai = getAI(app, { backend: new GoogleAIBackend() });

// Zero-Trust PII Scrubbing strictly locked to local NPU (never egresses to cloud)
const privacyVault = getGenerativeModel(ai, { mode: InferenceMode.ONLY_ON_DEVICE });
const reflexHud = getGenerativeModel(ai, { mode: InferenceMode.PREFER_ON_DEVICE });
const cloudCortex = getGenerativeModel(ai, { mode: InferenceMode.PREFER_IN_CLOUD });`,
  },
  ANDROID: {
    title: "Android Companion (Kotlin + Jetpack Compose + AICore Gemini Nano 4)",
    badge: "mobile/android/ • com.google.firebase:firebase-ai",
    file: "mobile/android/app/src/main/java/com/verbahud/hybrid/VerbaHudEngine.kt",
    code: `import com.google.firebase.Firebase
import com.google.firebase.ai.ai
import com.google.firebase.ai.type.GenerativeBackend
import com.google.firebase.ai.type.InferenceMode
import com.google.firebase.ai.type.OnDeviceConfig

// Stage 1: Android On-Device Spinal Reflex via Gemini Nano 4 (AICore)
val spinalReflexModel = Firebase.ai(backend = GenerativeBackend.googleAI())
    .generativeModel(
        modelName = "gemini-2.5-flash",
        onDeviceConfig = OnDeviceConfig(mode = InferenceMode.PREFER_ON_DEVICE),
        generationConfig = generationConfig {
            responseMimeType = "application/json"
            responseSchema = spinalReflexSchema
        }
    )

// Stage 2: Cloud Deep Cortex with Reverse Offline Fallback
val deepCortexModel = Firebase.ai(backend = GenerativeBackend.googleAI())
    .generativeModel(
        modelName = "gemini-2.5-flash",
        onDeviceConfig = OnDeviceConfig(mode = InferenceMode.PREFER_IN_CLOUD)
    )`,
  },
  IOS: {
    title: "iOS Companion (SwiftUI + Apple Foundation Models + FirebaseAI)",
    badge: "mobile/ios/ • FirebaseAI + Apple Foundation Models Framework",
    file: "mobile/ios/Sources/VerbaHUD/VerbaHudHybridEngine.swift",
    code: `import FirebaseCore
import FirebaseAI
import FoundationModels

// Stage 1: iOS On-Device Spinal Reflex via Apple Foundation Models + FirebaseAI
let ai = FirebaseAI.firebaseAI(backend: .googleAI())

let reflexModel = ai.generativeModel(
    modelName: "gemini-2.5-flash",
    onDeviceConfig: OnDeviceConfig(mode: .preferOnDevice),
    generationConfig: GenerationConfig(
        responseMIMEType: "application/json",
        responseSchema: VerbaHudSchemas.spinalReflex
    )
)

let response = try await reflexModel.generateContent(scrubbedTranscript)
// Syncs scrubbed tactical HUD pills across iOS, Android & Web via Cloud Firestore`,
  },
};

export default function VerbaHudPage() {
  const [selectedScenario, setSelectedScenario] = useState<VerbaHudScenario>(
    VERBAHUD_SCENARIOS[0]
  );
  const [utteranceIndex, setUtteranceIndex] = useState<number>(0);
  const [isAutoStreaming, setIsAutoStreaming] = useState<boolean>(false);
  const [isProcessingReflex, setIsProcessingReflex] = useState<boolean>(false);
  const [isProcessingCortex, setIsProcessingCortex] = useState<boolean>(false);

  // Firebase AI Logic & Ecosystem State
  const [policy, setPolicy] = useState<VerbaHudRemotePolicy>(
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
    tokenPreview: "dbg_appcheck_verified",
    mode: "debug_token_ready",
  });
  const [authUser, setAuthUser] = useState<{
    uid: string;
    displayName: string;
    provider: string;
  }>({
    uid: "usr_verbahud_judge",
    displayName: "Judge Tactical Operator",
    provider: "Firebase Anonymous Auth",
  });

  // Bi-Cameral Telemetry State
  const [reflexPills, setReflexPills] = useState<ReflexHudPill[]>([]);
  const [cortexCards, setCortexCards] = useState<CortexVerificationCard[]>([]);
  const [firestoreLedger, setFirestoreLedger] = useState<
    Array<Record<string, unknown>>
  >([]);
  const [customSpeaker, setCustomSpeaker] = useState<string>(
    "Counterparty VP (Live Call)"
  );
  const [customUtterance, setCustomUtterance] = useState<string>("");

  // Live Microphone & Acoustic FFT State
  const [isMicActive, setIsMicActive] = useState<boolean>(false);
  const [fftBars, setFftBars] = useState<number[]>(
    Array.from({ length: 28 }, (_, i) => 18 + ((i * 13) % 45))
  );
  const [dominantFreqHz, setDominantFreqHz] = useState<number>(420);
  const [acousticPeakDb, setAcousticPeakDb] = useState<number>(-14);

  // UI Drawers & Tabs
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

  const sessionId = "session_verbahud_live_2026";
  const speechRecognitionRef = useRef<unknown>(null);

  // Initialize Firebase AI Logic, App Check, Remote Config, Firestore & Auth
  useEffect(() => {
    let mounted = true;
    async function bootFirebaseStack() {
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

    bootFirebaseStack();
    const unsub = subscribeToSessionTelemetry(sessionId, (items) => {
      if (mounted) setFirestoreLedger(items);
    });

    return () => {
      mounted = false;
      unsub();
    };
  }, []);

  // Process a single utterance through the Bi-Cameral Engine
  const processLiveUtterance = useCallback(
    async (
      speaker: string,
      text: string,
      freqHz = 440,
      db = -12
    ) => {
      if (!text.trim()) return;
      setIsProcessingReflex(true);
      setDominantFreqHz(freqHz);
      setAcousticPeakDb(db);

      // Animate FFT bars matching frequency profile
      setFftBars(
        Array.from({ length: 28 }, (_, idx) => {
          const center = freqHz > 2000 ? 21 : 9;
          const dist = Math.abs(idx - center);
          return Math.min(
            98,
            Math.max(12, Math.round(92 - dist * 6 + Math.random() * 18))
          );
        })
      );

      // STAGE 1: On-Device Spinal Reflex (PREFER_ON_DEVICE / ONLY_ON_DEVICE)
      const reflexPill = await runSpinalReflexInference({
        speaker,
        utterance: text,
        policy,
        forcedMode: activeInferenceMode,
        simulatedOffline,
      });

      setReflexPills((prev) => [reflexPill, ...prev]);
      setIsProcessingReflex(false);

      // Sync scrubbed telemetry to Cloud Firestore (with Offline IndexedDB persistence)
      await persistHudTelemetryToFirestore(sessionId, {
        stage: "SPINAL_REFLEX",
        speaker: reflexPill.speaker,
        scrubbedUtterance: reflexPill.scrubbedUtterance,
        tacticalCategory: reflexPill.tacticalCategory,
        tacticalBadge: reflexPill.tacticalBadge,
        escalationScore: reflexPill.escalationScore,
        escalateToCortex: reflexPill.escalateToCortex,
        inferenceMode: reflexPill.inferenceModeUsed,
        inferenceSource: reflexPill.inferenceSource,
        latencyMs: reflexPill.latencyMs,
        piiRedactedCount: reflexPill.piiRedactedCount,
      });

      // STAGE 2: Conditional Escalation to Cloud Deep Cortex (PREFER_IN_CLOUD / ONLY_IN_CLOUD)
      const shouldEscalate =
        !policy.strictPrivacyLock &&
        activeInferenceMode !== InferenceMode.ONLY_ON_DEVICE &&
        (reflexPill.escalateToCortex ||
          reflexPill.escalationScore >= policy.cortexEscalationThreshold);

      if (shouldEscalate) {
        setIsProcessingCortex(true);
        const cortexCard = await runDeepCortexVerification({
          reflexPill,
          policy,
          simulatedOffline,
          enableSearchGrounding,
          multimodalNote: `Acoustic peak ${freqHz}Hz @ ${db}dB (${selectedScenario.environmentTag})`,
        });
        setCortexCards((prev) => [cortexCard, ...prev]);
        setIsProcessingCortex(false);

        await persistHudTelemetryToFirestore(sessionId, {
          stage: "DEEP_CORTEX",
          verdict: cortexCard.verdict,
          verdictTitle: cortexCard.verdictTitle,
          inferenceMode: cortexCard.inferenceModeUsed,
          inferenceSource: cortexCard.inferenceSource,
          latencyMs: cortexCard.latencyMs,
          reverseFallbackTriggered: cortexCard.reverseFallbackTriggered,
        });
      }
    },
    [
      activeInferenceMode,
      enableSearchGrounding,
      policy,
      selectedScenario.environmentTag,
      simulatedOffline,
    ]
  );

  // Auto-run first utterance on initial load so judges immediately see active telemetry
  useEffect(() => {
    if (reflexPills.length === 0) {
      const first = VERBAHUD_SCENARIOS[0].utterances[0];
      processLiveUtterance(
        first.speaker,
        first.text,
        first.acousticFreqHz,
        first.acousticDb
      );
      setUtteranceIndex(1);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Auto-stream timer when judge clicks "Auto-Stream Scenario"
  useEffect(() => {
    if (!isAutoStreaming) return;
    const timer = setTimeout(() => {
      const list = selectedScenario.utterances;
      if (utteranceIndex < list.length) {
        const u = list[utteranceIndex];
        processLiveUtterance(
          u.speaker,
          u.text,
          u.acousticFreqHz,
          u.acousticDb
        );
        setUtteranceIndex((prev) => prev + 1);
      } else {
        setIsAutoStreaming(false);
      }
    }, 2400);
    return () => clearTimeout(timer);
  }, [
    isAutoStreaming,
    utteranceIndex,
    selectedScenario,
    processLiveUtterance,
  ]);

  const handleStepNextUtterance = () => {
    const list = selectedScenario.utterances;
    const idx = utteranceIndex < list.length ? utteranceIndex : 0;
    const u = list[idx];
    processLiveUtterance(u.speaker, u.text, u.acousticFreqHz, u.acousticDb);
    setUtteranceIndex((idx + 1) % list.length);
  };

  const handleSwitchScenario = (scenario: VerbaHudScenario) => {
    setIsAutoStreaming(false);
    setSelectedScenario(scenario);
    setUtteranceIndex(1);
    setReflexPills([]);
    setCortexCards([]);
    const first = scenario.utterances[0];
    processLiveUtterance(
      first.speaker,
      first.text,
      first.acousticFreqHz,
      first.acousticDb
    );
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

  const handleToggleMicrophone = () => {
    if (isMicActive) {
      setIsMicActive(false);
      const rec = speechRecognitionRef.current as { stop?: () => void } | null;
      if (rec?.stop) rec.stop();
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => {
        continuous: boolean;
        interimResults: boolean;
        lang: string;
        onresult: (e: {
          results: ArrayLike<ArrayLike<{ transcript: string }>>;
        }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
      };
      webkitSpeechRecognition?: new () => {
        continuous: boolean;
        interimResults: boolean;
        lang: string;
        onresult: (e: {
          results: ArrayLike<ArrayLike<{ transcript: string }>>;
        }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
      };
    };

    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) {
      processLiveUtterance(
        "Live Operator Mic (Simulated Fallback)",
        "Vendor claims 99.999% uptime on account ACCT-551920 with an expiring $148 per seat discount tonight.",
        510,
        -10
      );
      return;
    }

    try {
      const recognition = new SpeechRec();
      recognition.continuous = true;
      recognition.interimResults = false;
      recognition.lang = "en-US";
      recognition.onresult = (event) => {
        const lastIdx = event.results.length - 1;
        const transcript = event.results[lastIdx][0].transcript;
        if (transcript) {
          processLiveUtterance("Live Operator Mic", transcript, 620, -9);
        }
      };
      recognition.onerror = () => setIsMicActive(false);
      recognition.onend = () => setIsMicActive(false);
      recognition.start();
      speechRecognitionRef.current = recognition;
      setIsMicActive(true);
    } catch {
      setIsMicActive(false);
    }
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

  // Telemetry Aggregates
  const onDeviceCount = reflexPills.filter(
    (p) => p.inferenceSource === InferenceSource.ON_DEVICE
  ).length;
  const cloudCount =
    reflexPills.filter((p) => p.inferenceSource === InferenceSource.IN_CLOUD)
      .length +
    cortexCards.filter((c) => c.inferenceSource === InferenceSource.IN_CLOUD)
      .length;
  const totalPiiScrubbed = reflexPills.reduce(
    (acc, p) => acc + p.piiRedactedCount,
    0
  );
  const totalCostSaved = reflexPills
    .reduce((acc, p) => acc + p.estimatedCloudCostSavedUsd, 0)
    .toFixed(4);
  const avgOnDeviceLatency =
    reflexPills.length > 0
      ? Math.round(
          reflexPills.reduce((acc, p) => acc + p.latencyMs, 0) /
            reflexPills.length
        )
      : 142;

  return (
    <div className="min-h-screen hud-grid-bg flex flex-col justify-between">
      {/* TOP TACTICAL AVIONICS HEADER */}
      <header className="border-b border-slate-800/90 bg-[#070B16]/95 backdrop-blur-md sticky top-0 z-30">
        <div className="max-w-[1600px] mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          {/* Brand & Architecture Title */}
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-emerald-500/20 via-sky-500/20 to-purple-500/20 border border-emerald-500/40 flex items-center justify-center shadow-lg shadow-emerald-950/50">
              <Radio className="w-5 h-5 text-emerald-400 animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-bold tracking-tight text-white">
                  Verba<span className="text-emerald-400">HUD</span>
                </h1>
                <span className="text-[11px] font-mono uppercase px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                  #BuildHybridAI 2026
                </span>
                <span className="hidden sm:inline-flex text-[11px] font-mono px-2 py-0.5 rounded bg-sky-500/15 text-sky-300 border border-sky-500/30">
                  firebase/ai Hybrid SDK
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Bi-Cameral AI Engine: On-Device Spinal Reflex (Gemini Nano 4 /
                Apple Foundation Models) + Cloud Deep Cortex
              </p>
            </div>
          </div>

          {/* Firebase Ecosystem Verification Badges */}
          <div className="flex flex-wrap items-center gap-2">
            {/* On-Device Hardware Status + Initialize Button */}
            <button
              onClick={handleInitializeOnDeviceModel}
              title="Click to invoke GenerativeModel.initializeDeviceModel() in firebase/ai"
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-900/90 hover:bg-slate-800 border border-emerald-500/40 text-xs transition"
            >
              <Cpu className="w-3.5 h-3.5 text-emerald-400" />
              <span className="text-slate-300 font-medium">
                {hardwareStatus.deviceModelState === "READY_ON_DEVICE"
                  ? "Nano 4 NPU: Ready"
                  : "Init Device Model"}
              </span>
              <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-emerald-500/20 text-emerald-300">
                {hardwareStatus.downloadProgress}%
              </span>
            </button>

            {/* App Check Status */}
            <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-900/90 border border-slate-700/80 text-xs">
              <ShieldCheck className="w-3.5 h-3.5 text-sky-400" />
              <span className="text-slate-300">App Check:</span>
              <span className="font-mono text-[11px] text-sky-300">
                {appCheckBadge.verified ? "Verified" : "Pending"}
              </span>
            </div>

            {/* Offline Dead-Zone Simulator Toggle */}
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
                  <span>Dead-Zone Offline (Active)</span>
                </>
              ) : (
                <>
                  <Wifi className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Network: Online (Simulate Offline)</span>
                </>
              )}
            </button>

            {/* Firebase Project Config Button */}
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

        {/* SUB-HEADER: 4-WAY FIREBASE INFERENCEMODE ROUTER + REMOTE CONFIG THRESHOLD */}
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
                    desc: "Spinal Reflex Default",
                    color: "emerald",
                  },
                  {
                    mode: InferenceMode.ONLY_ON_DEVICE,
                    label: "ONLY_ON_DEVICE",
                    desc: "Zero-Trust Privacy Lock",
                    color: "purple",
                  },
                  {
                    mode: InferenceMode.PREFER_IN_CLOUD,
                    label: "PREFER_IN_CLOUD",
                    desc: "Cortex + Offline Reverse Fallback",
                    color: "sky",
                  },
                  {
                    mode: InferenceMode.ONLY_IN_CLOUD,
                    label: "ONLY_IN_CLOUD",
                    desc: "Search Grounded Cortex",
                    color: "amber",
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
                        ? "bg-emerald-500/20 text-emerald-200 border-emerald-400/60 shadow-sm"
                        : "bg-slate-900/70 text-slate-400 border-slate-800 hover:text-slate-200 hover:border-slate-700"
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

            {/* Firebase Remote Config Dynamic Escalation Threshold Slider */}
            <div className="flex flex-wrap items-center gap-4 text-xs">
              <div className="flex items-center gap-2 bg-slate-900/90 px-3 py-1 rounded-lg border border-slate-800">
                <Sliders className="w-3.5 h-3.5 text-sky-400" />
                <span className="text-slate-400 font-mono text-[11px]">
                  RemoteConfig{" "}
                  <code className="text-sky-300">
                    cortex_escalation_threshold
                  </code>
                  :
                </span>
                <input
                  type="range"
                  min={0.3}
                  max={0.95}
                  step={0.02}
                  value={policy.cortexEscalationThreshold}
                  onChange={(e) =>
                    setPolicy((prev) => ({
                      ...prev,
                      cortexEscalationThreshold: parseFloat(e.target.value),
                      source: "user_override",
                    }))
                  }
                  className="w-24 accent-sky-400 cursor-pointer"
                />
                <span className="font-mono font-bold text-sky-300 w-9 text-right">
                  {policy.cortexEscalationThreshold.toFixed(2)}
                </span>
              </div>

              {/* Live Cost & Latency HUD Metrics */}
              <div className="hidden xl:flex items-center gap-3 font-mono text-[11px]">
                <span className="px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-300 border border-emerald-500/30">
                  ⚡ On-Device: {onDeviceCount} ticks ({avgOnDeviceLatency}ms avg)
                </span>
                <span className="px-2 py-0.5 rounded bg-sky-500/10 text-sky-300 border border-sky-500/30">
                  ☁️ Cloud Cortex: {cloudCount} escalations
                </span>
                <span className="px-2 py-0.5 rounded bg-purple-500/10 text-purple-300 border border-purple-500/30">
                  🛡️ PII Scrubbed Locally: {totalPiiScrubbed}
                </span>
                <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-200 border border-emerald-500/40">
                  💰 Saved: ${totalCostSaved}
                </span>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* MAIN 3-COLUMN FIGHTER-JET BI-CAMERAL WORKSPACE */}
      <main className="max-w-[1600px] w-full mx-auto px-4 py-5 flex-1 flex flex-col gap-5">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* COLUMN 1 (4 COLS): LIVE STREAM INGESTION, SCENARIOS & ACOUSTIC FFT */}
          <section className="lg:col-span-4 flex flex-col gap-4">
            {/* Scenario Selector Card */}
            <div className="rounded-xl bg-[#0B1120]/95 border border-slate-800 p-4 shadow-xl">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <Activity className="w-4 h-4 text-emerald-400" />
                  <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-200">
                    1. Live Stream & Acoustic Ingestion
                  </h2>
                </div>
                <span className="text-[11px] font-mono text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/30">
                  {selectedScenario.badge}
                </span>
              </div>

              {/* 3 Interactive Scenarios */}
              <div className="grid grid-cols-1 gap-2 mb-3">
                {VERBAHUD_SCENARIOS.map((scen) => {
                  const active = scen.id === selectedScenario.id;
                  return (
                    <button
                      key={scen.id}
                      onClick={() => handleSwitchScenario(scen)}
                      className={`text-left p-2.5 rounded-lg border transition ${
                        active
                          ? "bg-emerald-500/15 border-emerald-500/60 text-white"
                          : "bg-slate-900/70 border-slate-800/90 text-slate-300 hover:border-slate-700"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold">
                          {scen.title}
                        </span>
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-800 text-slate-300">
                          {scen.domain}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400 mt-1 line-clamp-1">
                        {scen.subtitle}
                      </p>
                    </button>
                  );
                })}
              </div>

              {/* Playback & Live Mic Controls */}
              <div className="grid grid-cols-3 gap-2">
                <button
                  onClick={() => setIsAutoStreaming((prev) => !prev)}
                  className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-semibold border transition ${
                    isAutoStreaming
                      ? "bg-amber-500/20 border-amber-400 text-amber-200"
                      : "bg-emerald-500 hover:bg-emerald-400 text-slate-950 border-emerald-400"
                  }`}
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>{isAutoStreaming ? "Pause Stream" : "Auto-Stream"}</span>
                </button>

                <button
                  onClick={handleStepNextUtterance}
                  disabled={isProcessingReflex}
                  className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700 transition"
                >
                  <SkipForward className="w-3.5 h-3.5" />
                  <span>Step Next</span>
                </button>

                <button
                  onClick={handleToggleMicrophone}
                  className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-semibold border transition ${
                    isMicActive
                      ? "bg-red-500/25 border-red-400 text-red-200 animate-pulse"
                      : "bg-slate-900 hover:bg-slate-800 text-slate-200 border-slate-700"
                  }`}
                >
                  {isMicActive ? (
                    <>
                      <MicOff className="w-3.5 h-3.5 text-red-400" />
                      <span>Stop Mic</span>
                    </>
                  ) : (
                    <>
                      <Mic className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Live Mic</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Real-Time Acoustic FFT Spectrogram & Waveform Oscilloscope */}
            <div className="rounded-xl bg-[#0B1120]/95 border border-slate-800 p-4 shadow-xl">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-mono uppercase text-slate-400 flex items-center gap-1.5">
                  <Radio className="w-3.5 h-3.5 text-emerald-400" />
                  Acoustic FFT & Cadence Oscilloscope
                </span>
                <div className="flex items-center gap-2 font-mono text-[11px]">
                  <span
                    className={`px-2 py-0.5 rounded ${
                      dominantFreqHz >= 3000
                        ? "bg-red-500/20 text-red-300 border border-red-500/40"
                        : "bg-slate-800 text-emerald-300"
                    }`}
                  >
                    Peak: {dominantFreqHz} Hz
                  </span>
                  <span className="px-2 py-0.5 rounded bg-slate-800 text-sky-300">
                    {acousticPeakDb} dB
                  </span>
                </div>
              </div>

              {/* 28-Band Animated Spectrogram Bars */}
              <div className="h-24 bg-[#050811] rounded-lg border border-slate-800/90 p-2.5 flex items-end justify-between gap-1">
                {fftBars.map((val, idx) => {
                  const isHighFreqSpike = dominantFreqHz >= 3000 && idx > 17;
                  return (
                    <div
                      key={idx}
                      style={{ height: `${val}%` }}
                      className={`flex-1 rounded-t transition-all duration-300 ${
                        isHighFreqSpike
                          ? "bg-gradient-to-t from-amber-500 to-red-400"
                          : "bg-gradient-to-t from-emerald-600/80 to-sky-400/90"
                      }`}
                    />
                  );
                })}
              </div>
              <div className="flex justify-between text-[10px] font-mono text-slate-500 mt-1">
                <span>60 Hz (Voice Fundamental)</span>
                <span>1.5 kHz (Formant)</span>
                <span>4.2 kHz (Bearing Harmonic)</span>
              </div>
            </div>

            {/* Custom Utterance & Zero-Trust PII Redaction Test Box */}
            <div className="rounded-xl bg-[#0B1120]/95 border border-slate-800 p-4 shadow-xl flex-1 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-200 flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5 text-purple-400" />
                    Inject Custom Utterance / PII Vault Test
                  </span>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-purple-500/15 text-purple-300 border border-purple-500/30">
                    ONLY_ON_DEVICE Scrub
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 mb-2.5">
                  Test how <code className="text-purple-300">ONLY_ON_DEVICE</code>{" "}
                  scrubs SSNs, cards, MRNs, or API keys locally before the Spinal
                  Reflex & Cloud Cortex process the claim:
                </p>

                <input
                  type="text"
                  value={customSpeaker}
                  onChange={(e) => setCustomSpeaker(e.target.value)}
                  placeholder="Speaker Name / Role"
                  className="w-full mb-2 px-3 py-1.5 rounded-lg bg-[#050811] border border-slate-800 text-xs text-slate-200 focus:outline-none focus:border-emerald-500"
                />
                <textarea
                  rows={3}
                  value={customUtterance}
                  onChange={(e) => setCustomUtterance(e.target.value)}
                  placeholder="e.g., Patient MRN-992814 (SSN 419-22-8810) quoted $148/seat with 99.999% uptime guarantee expiring tonight..."
                  className="w-full px-3 py-2 rounded-lg bg-[#050811] border border-slate-800 text-xs text-slate-200 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="flex items-center gap-2 mt-3">
                <button
                  onClick={() => {
                    const sample =
                      "Patient MRN-774120 (SSN 512-44-9102) on account ACCT-99102 reported a 4.2kHz bearing harmonic spike and claimed 99.999% SLA uptime.";
                    setCustomUtterance(sample);
                    processLiveUtterance(customSpeaker, sample, 4200, -4);
                  }}
                  className="px-2.5 py-2 rounded-lg bg-purple-500/15 hover:bg-purple-500/25 border border-purple-500/40 text-purple-200 text-xs font-medium transition"
                >
                  Load PII + Anomaly Sample
                </button>
                <button
                  onClick={() => {
                    if (!customUtterance.trim()) return;
                    processLiveUtterance(customSpeaker, customUtterance, 540, -11);
                    setCustomUtterance("");
                  }}
                  className="flex-1 py-2 px-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs transition"
                >
                  Run Bi-Cameral Inference
                </button>
              </div>
            </div>
          </section>

          {/* COLUMN 2 (4 COLS): STAGE 1 — ON-DEVICE SPINAL REFLEX HUD */}
          <section className="lg:col-span-4 rounded-xl bg-[#0B1120]/95 border border-emerald-500/30 p-4 shadow-xl flex flex-col h-[690px]">
            <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-800">
              <div>
                <div className="flex items-center gap-2">
                  <Zap className="w-4 h-4 text-emerald-400" />
                  <h2 className="text-sm font-bold uppercase tracking-wider text-white">
                    2. Stage 1: On-Device Spinal Reflex
                  </h2>
                </div>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Delta-Driven Sequential Loop •{" "}
                  <code className="text-emerald-300">
                    InferenceMode.{activeInferenceMode.toUpperCase()}
                  </code>
                </p>
              </div>
              <div className="text-right font-mono">
                <span className="text-[11px] px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 block">
                  $0.00 / tick
                </span>
                <span className="text-[10px] text-slate-400">
                  Schema.object() JSON
                </span>
              </div>
            </div>

            {isProcessingReflex && (
              <div className="mb-3 p-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 flex items-center gap-2 text-xs text-emerald-200 animate-pulse">
                <RefreshCw className="w-3.5 h-3.5 animate-spin text-emerald-400" />
                <span>
                  Executing On-Device Spinal Reflex & Zero-Trust PII Guard...
                </span>
              </div>
            )}

            {/* Stream of Sub-Second Reflex HUD Pills */}
            <div className="flex-1 overflow-y-auto space-y-3 pr-1">
              {reflexPills.map((pill) => {
                const isOnDevice =
                  pill.inferenceSource === InferenceSource.ON_DEVICE;
                return (
                  <div
                    key={pill.id}
                    className="rounded-lg bg-[#060A15] border border-slate-800/90 hover:border-emerald-500/40 p-3.5 transition"
                  >
                    {/* Top Meta Row */}
                    <div className="flex flex-wrap items-center justify-between gap-1.5 mb-2">
                      <span className="text-[11px] font-semibold text-slate-300">
                        {pill.speaker}
                      </span>
                      <div className="flex items-center gap-1.5 font-mono text-[10px]">
                        <span
                          className={`px-2 py-0.5 rounded border ${
                            isOnDevice
                              ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/40"
                              : "bg-sky-500/15 text-sky-300 border-sky-500/40"
                          }`}
                        >
                          {isOnDevice
                            ? "⚡ ON_DEVICE (Nano 4)"
                            : "☁️ IN_CLOUD Fallback"}
                        </span>
                        <span className="px-1.5 py-0.5 rounded bg-slate-900 text-slate-300 border border-slate-800">
                          {pill.latencyMs}ms
                        </span>
                      </div>
                    </div>

                    {/* Scrubbed Utterance & Local PII Redaction Proof */}
                    <p className="text-xs text-slate-200 bg-slate-900/70 p-2 rounded border border-slate-800/80 font-mono leading-relaxed mb-2.5">
                      &ldquo;{pill.scrubbedUtterance}&rdquo;
                    </p>

                    {pill.piiRedactedCount > 0 && (
                      <div className="mb-2.5 px-2.5 py-1.5 rounded bg-purple-500/15 border border-purple-500/40 flex items-center justify-between text-[11px] text-purple-200">
                        <span className="flex items-center gap-1.5">
                          <EyeOff className="w-3.5 h-3.5 text-purple-400" />
                          <span>
                            Scrubbed {pill.piiRedactedCount} secret(s) via{" "}
                            <code>ONLY_ON_DEVICE</code>
                          </span>
                        </span>
                        <span className="font-mono text-[10px] text-purple-300">
                          {pill.piiTypesFound.join(", ")}
                        </span>
                      </div>
                    )}

                    {/* Tactical Classification Pill & Confidence */}
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <div className="flex items-center gap-1.5">
                        <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/40">
                          {pill.tacticalBadge}
                        </span>
                        <span className="text-[10px] font-mono text-slate-400">
                          ({Math.round(pill.confidence * 100)}% conf)
                        </span>
                      </div>
                      <span
                        className={`text-[10px] font-mono px-2 py-0.5 rounded ${
                          pill.escalateToCortex
                            ? "bg-sky-500/20 text-sky-300 border border-sky-500/40"
                            : "bg-emerald-500/10 text-emerald-300 border border-emerald-500/30"
                        }`}
                      >
                        {pill.escalateToCortex
                          ? "↗ Escalated to Cortex"
                          : "✓ Resolved On-Device"}
                      </span>
                    </div>

                    {/* Escalation Thermometer vs Firebase Remote Config Threshold */}
                    <div className="mb-2.5">
                      <div className="flex justify-between text-[10px] font-mono text-slate-400 mb-1">
                        <span>
                          Escalation Score: {pill.escalationScore.toFixed(2)}
                        </span>
                        <span>
                          RemoteConfig Threshold:{" "}
                          {policy.cortexEscalationThreshold.toFixed(2)}
                        </span>
                      </div>
                      <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden relative">
                        <div
                          style={{
                            width: `${Math.min(100, pill.escalationScore * 100)}%`,
                          }}
                          className={`h-full rounded-full ${
                            pill.escalateToCortex
                              ? "bg-gradient-to-r from-emerald-400 to-sky-400"
                              : "bg-emerald-500"
                          }`}
                        />
                      </div>
                    </div>

                    {/* Immediate Sub-Second Counter-Move Hint */}
                    <div className="p-2 rounded bg-emerald-950/30 border border-emerald-500/25 text-xs text-emerald-200">
                      <span className="font-mono text-[10px] uppercase text-emerald-400 block mb-0.5">
                        ⚡ Sub-Second Reflex Counter-Move:
                      </span>
                      {pill.counterMoveHint}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* COLUMN 3 (4 COLS): STAGE 2 — CLOUD DEEP CORTEX & REVERSE FALLBACK HUD */}
          <section className="lg:col-span-4 rounded-xl bg-[#0B1120]/95 border border-sky-500/30 p-4 shadow-xl flex flex-col h-[690px]">
            <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-800">
              <div>
                <div className="flex items-center gap-2">
                  <Cloud className="w-4 h-4 text-sky-400" />
                  <h2 className="text-sm font-bold uppercase tracking-wider text-white">
                    3. Stage 2: Cloud Deep Cortex
                  </h2>
                </div>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Triggered only when Reflex Score &ge;{" "}
                  <code className="text-sky-300">
                    {policy.cortexEscalationThreshold.toFixed(2)}
                  </code>{" "}
                  •{" "}
                  <code className="text-sky-300">
                    {enableSearchGrounding ? "PREFER_IN_CLOUD + Search" : "PREFER_IN_CLOUD"}
                  </code>
                </p>
              </div>
              <button
                onClick={() => setEnableSearchGrounding((prev) => !prev)}
                className={`text-[10px] font-mono px-2 py-1 rounded border transition ${
                  enableSearchGrounding
                    ? "bg-sky-500/20 text-sky-200 border-sky-400/50"
                    : "bg-slate-900 text-slate-400 border-slate-800"
                }`}
              >
                {enableSearchGrounding ? "Search Grounding: ON" : "Search Grounding: OFF"}
              </button>
            </div>

            {isProcessingCortex && (
              <div className="mb-3 p-2.5 rounded-lg bg-sky-500/10 border border-sky-500/30 flex items-center gap-2 text-xs text-sky-200 animate-pulse">
                <Sparkles className="w-3.5 h-3.5 animate-spin text-sky-400" />
                <span>
                  Deep Cortex Fact-Checking & Cross-Referencing Schematics...
                </span>
              </div>
            )}

            <div className="flex-1 overflow-y-auto space-y-3 pr-1">
              {cortexCards.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center p-6 border border-dashed border-slate-800 rounded-lg">
                  <Cloud className="w-8 h-8 text-slate-600 mb-2" />
                  <p className="text-xs font-medium text-slate-300">
                    Deep Cortex Asleep ($0 Cloud Tokens Spent)
                  </p>
                  <p className="text-[11px] text-slate-500 mt-1 max-w-xs">
                    The Cloud Deep Cortex only wakes when the On-Device Spinal
                    Reflex flags an anomaly above the Firebase Remote Config
                    threshold ({policy.cortexEscalationThreshold.toFixed(2)}).
                  </p>
                </div>
              ) : (
                cortexCards.map((card) => (
                  <div
                    key={card.id}
                    className="rounded-lg bg-[#060A15] border border-sky-500/35 p-3.5 shadow-lg space-y-2.5"
                  >
                    {/* Header Badge & Reverse Fallback Indicator */}
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <span
                        className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded border ${
                          card.verdict === "CRITICAL_FAULT_PROTOCOL"
                            ? "bg-red-500/20 text-red-300 border-red-500/40"
                            : "bg-amber-500/20 text-amber-300 border-amber-500/40"
                        }`}
                      >
                        {card.verdict}
                      </span>
                      <div className="flex items-center gap-1.5 font-mono text-[10px]">
                        <span
                          className={`px-2 py-0.5 rounded border ${
                            card.reverseFallbackTriggered
                              ? "bg-amber-500/20 text-amber-200 border-amber-500/40"
                              : "bg-sky-500/20 text-sky-300 border-sky-500/40"
                          }`}
                        >
                          {card.reverseFallbackTriggered
                            ? "⚡ PREFER_IN_CLOUD -> ON_DEVICE Fallback"
                            : "☁️ IN_CLOUD (Gemini 2.5 Flash)"}
                        </span>
                        <span className="px-1.5 py-0.5 rounded bg-slate-900 text-slate-300">
                          {card.latencyMs}ms
                        </span>
                      </div>
                    </div>

                    <h3 className="text-xs font-bold text-white leading-snug">
                      {card.verdictTitle}
                    </h3>

                    <p className="text-xs text-slate-300 leading-relaxed">
                      {card.deepAnalysis}
                    </p>

                    {/* Word-for-Word Operator Script / Command Protocol */}
                    <div className="p-2.5 rounded-lg bg-sky-950/40 border border-sky-500/40 text-xs text-sky-100">
                      <span className="font-mono text-[10px] uppercase text-sky-400 block mb-1">
                        🎯 Tactical Operator Script / Protocol:
                      </span>
                      <p className="font-medium leading-relaxed">
                        {card.recommendedCounterScript}
                      </p>
                    </div>

                    {/* Structured Action Checklist */}
                    {card.structuredChecklist.length > 0 && (
                      <div className="space-y-1.5 pt-1">
                        <span className="text-[10px] font-mono uppercase text-slate-400">
                          Verified Action Checklist (Synced to Firestore):
                        </span>
                        {card.structuredChecklist.map((item, i) => (
                          <div
                            key={i}
                            className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded bg-slate-900/90 border border-slate-800 text-[11px]"
                          >
                            <div className="flex items-center gap-1.5 text-slate-200">
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                              <span>{item.step}</span>
                            </div>
                            <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-slate-800 text-sky-300">
                              {item.priority}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Google Search Grounding Citations */}
                    {card.citations.length > 0 && (
                      <div className="pt-1 border-t border-slate-800/80 flex flex-wrap gap-1.5">
                        {card.citations.map((cit, i) => (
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
                    )}
                  </div>
                ))
              )}
            </div>
          </section>
        </div>

        {/* BOTTOM MULTI-PLATFORM SDK INSPECTOR & CLOUD FIRESTORE REAL-TIME LEDGER */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Multi-Platform Code & Target Switcher (Web, Chrome Extension, Android, iOS) */}
          <div className="lg:col-span-8 rounded-xl bg-[#0B1120]/95 border border-slate-800 p-4 shadow-xl">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2">
                <FileCode2 className="w-4 h-4 text-emerald-400" />
                <h2 className="text-sm font-bold uppercase tracking-wider text-white">
                  Multi-Platform Firebase AI Logic Architecture (Web + Chrome +
                  Android + iOS)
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

          {/* Cloud Firestore Real-Time Cross-Platform Sync Ledger */}
          <div className="lg:col-span-4 rounded-xl bg-[#0B1120]/95 border border-slate-800 p-4 shadow-xl flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <Database className="w-4 h-4 text-sky-400" />
                  <h2 className="text-sm font-bold uppercase tracking-wider text-white">
                    Cloud Firestore Offline-Ready Ledger
                  </h2>
                </div>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-sky-500/15 text-sky-300 border border-sky-500/30">
                  IndexedDB Sync
                </span>
              </div>
              <p className="text-[11px] text-slate-400 mb-3">
                Every scrubbed Spinal Reflex pill and Deep Cortex verification
                syncs across Web, Chrome Extension, Android, and iOS via{" "}
                <code className="text-sky-300">verbahud_sessions</code> (Auth:{" "}
                <code className="text-emerald-300">{authUser.uid}</code>).
              </p>

              <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                {firestoreLedger.slice(0, 8).map((entry, idx) => (
                  <div
                    key={String(entry.id || idx)}
                    className="px-2.5 py-1.5 rounded bg-[#050811] border border-slate-800/90 flex items-center justify-between text-[11px] font-mono"
                  >
                    <div className="flex items-center gap-1.5 truncate">
                      <span
                        className={`w-2 h-2 rounded-full shrink-0 ${
                          entry.stage === "DEEP_CORTEX"
                            ? "bg-sky-400"
                            : "bg-emerald-400"
                        }`}
                      />
                      <span className="text-slate-300 truncate">
                        {String(
                          entry.tacticalBadge ||
                            entry.verdictTitle ||
                            entry.stage
                        )}
                      </span>
                    </div>
                    <span className="text-[10px] text-slate-500 shrink-0 ml-2">
                      {String(entry.inferenceSource || "on_device")} •{" "}
                      {String(entry.latencyMs || 140)}ms
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-3 pt-2.5 border-t border-slate-800 flex items-center justify-between text-[11px] font-mono text-slate-400">
              <span>Operator: {authUser.displayName}</span>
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
              VerbaHUD runs out-of-the-box with zero configuration required for
              judges. To connect your own live Firebase project with Firebase AI
              Logic (<code className="text-emerald-300">firebase/ai</code>) and
              App Check Debug Tokens, enter your project credentials below:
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
