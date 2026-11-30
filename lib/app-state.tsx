"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import {
  InferenceMode,
  initializeOnDeviceModel,
  probeOnDeviceHardware,
  type OnDeviceHardwareStatus,
} from "@/lib/firebase-ai";
import {
  DEFAULT_REMOTE_POLICY,
  ensureInspectorSession,
  hasLiveFirebaseCredentials,
  signInWithGoogleFirebase,
  subscribeToHangarBoard,
  switchGoogleAccount,
  syncFirebaseRemoteConfig,
  verifyAppCheckStatus,
  type AppCheckState,
  type InspectorIdentity,
  type LedgerEntry,
  type TorqraRemotePolicy,
} from "@/lib/firebase";
import { TORQRA_BLUEPRINTS } from "@/lib/blueprints";

/**
 * State shared by every app screen and the sidebar: platform status, routing and policy,
 * the signed-in inspector, the assembly being inspected, and the live ledger feed.
 * Booted once per session in the app layout.
 */
export interface AppState {
  cloudConfigured: boolean;
  hardware: OnDeviceHardwareStatus;
  downloadModel: () => Promise<void>;
  appCheck: AppCheckState;
  identity: InspectorIdentity | null;
  setIdentity: (i: InspectorIdentity | null) => void;
  authNote: string;
  setAuthNote: (s: string) => void;
  googleSignIn: () => Promise<void>;
  switchAccount: () => Promise<void>;

  policy: TorqraRemotePolicy;
  setPolicy: React.Dispatch<React.SetStateAction<TorqraRemotePolicy>>;
  requestedMode: InferenceMode;
  setRequestedMode: (m: InferenceMode) => void;
  allowSecondOpinion: boolean;
  setAllowSecondOpinion: (b: boolean) => void;
  enableSearchGrounding: boolean;
  setEnableSearchGrounding: (b: boolean) => void;

  simulatedOffline: boolean;
  setSimulatedOffline: (b: boolean) => void;
  browserOffline: boolean;
  offline: boolean;
  voiceEnabled: boolean;
  setVoiceEnabled: React.Dispatch<React.SetStateAction<boolean>>;

  blueprintId: string;
  setBlueprintId: (id: string) => void;

  /** Latest ledger records from every assembly and device (Firestore or this browser). */
  feed: LedgerEntry[];
  feedError: string | null;
  feedSource: string;
  /** Assemblies whose latest inspection is locked by a defect or mismatch. */
  urgentCount: number;
  /** Records written but not yet acknowledged by the server. */
  pendingCount: number;
  /** Latest inspection or sign-off record per assembly (cortex runs excluded). */
  latestByAssembly: Record<string, LedgerEntry>;

  showConfig: boolean;
  setShowConfig: (b: boolean) => void;
}

const Ctx = createContext<AppState | null>(null);

export function useApp(): AppState {
  const v = useContext(Ctx);
  if (!v) throw new Error("useApp must be used inside <AppStateProvider>");
  return v;
}

function isUrgent(e: LedgerEntry): boolean {
  return e.stage === "VISION_REFLEX" && (e.status === "FLIGHT_RELEASE_LOCKED" || Number(e.mismatchCount) > 0);
}

function recordTime(e: LedgerEntry): number {
  const c = e.createdAt as { toMillis?: () => number } | undefined;
  if (c && typeof c.toMillis === "function") return c.toMillis();
  if (typeof e.createdAtIso === "string") return Date.parse(e.createdAtIso);
  return Number.MAX_SAFE_INTEGER; // pending writes are the newest
}

export function AppStateProvider({ children }: { children: ReactNode }) {
  const [cloudConfigured, setCloudConfigured] = useState(false);
  const [hardware, setHardware] = useState<OnDeviceHardwareStatus>({
    state: "CHECKING",
    downloadProgress: null,
    label: "Checking on-device model…",
  });
  const [appCheck, setAppCheck] = useState<AppCheckState>({ status: "no_project" });
  const [identity, setIdentity] = useState<InspectorIdentity | null>(null);
  const [authNote, setAuthNote] = useState("Not signed in");
  const [policy, setPolicy] = useState<TorqraRemotePolicy>(DEFAULT_REMOTE_POLICY);
  const [requestedMode, setRequestedMode] = useState<InferenceMode>(InferenceMode.PREFER_ON_DEVICE);
  const [allowSecondOpinion, setAllowSecondOpinion] = useState(true);
  const [enableSearchGrounding, setEnableSearchGrounding] = useState(true);
  const [simulatedOffline, setSimulatedOffline] = useState(false);
  const [browserOffline, setBrowserOffline] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(false);
  const [blueprintId, setBlueprintId] = useState(TORQRA_BLUEPRINTS[0].id);
  const [feed, setFeed] = useState<LedgerEntry[]>([]);
  const [feedError, setFeedError] = useState<string | null>(null);
  const [feedSource, setFeedSource] = useState("Connecting…");
  const [showConfig, setShowConfig] = useState(false);

  // Boot: every service reports in as soon as it is ready; none waits on the others.
  useEffect(() => {
    let mounted = true;
    let unsubFeed = () => {};
    const configured = hasLiveFirebaseCredentials();
    setCloudConfigured(configured);
    setBrowserOffline(!navigator.onLine);
    if (!configured) setAuthNote("No Firebase project: records stay in this browser");

    probeOnDeviceHardware().then((hw) => mounted && setHardware(hw));
    verifyAppCheckStatus().then((ac) => mounted && setAppCheck(ac));
    syncFirebaseRemoteConfig().then((rc) => {
      if (!mounted) return;
      setPolicy(rc);
      setRequestedMode(rc.defaultInferenceMode);
    });
    ensureInspectorSession().then((session) => {
      if (!mounted) return;
      if (session.ok) setIdentity(session.identity);
      else if (configured) setAuthNote(`Not signed in: ${session.reason}`);
      setFeedSource(
        configured
          ? session.ok
            ? "Live · Cloud Firestore · all devices"
            : "Not signed in · feed unavailable"
          : "Local · this browser's tabs"
      );
      // The board feed needs a signed-in user when Firestore is in use.
      if (!configured || session.ok) unsubFeed = subscribeToHangarBoard(setFeed, setFeedError);
    });

    const on = () => setBrowserOffline(false);
    const off = () => setBrowserOffline(true);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => {
      mounted = false;
      unsubFeed();
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
    };
  }, []);

  const downloadModel = useCallback(async () => {
    const now = await probeOnDeviceHardware();
    if (now.state !== "DOWNLOADABLE" && now.state !== "DOWNLOADING") {
      setHardware(now);
      return;
    }
    setHardware((h) => ({ ...h, state: "DOWNLOADING", downloadProgress: 0 }));
    try {
      await initializeOnDeviceModel((pct) => setHardware((h) => ({ ...h, downloadProgress: pct })));
    } catch {
      // The status below reflects whatever Chrome reports after the attempt.
    }
    setHardware(await probeOnDeviceHardware());
  }, []);

  const googleSignIn = useCallback(async () => {
    try {
      setIdentity(await signInWithGoogleFirebase());
    } catch (e) {
      setAuthNote(`Google sign-in failed: ${e instanceof Error ? e.message : String(e)}`);
    }
  }, []);

  const switchAccount = useCallback(async () => {
    try {
      setIdentity(await switchGoogleAccount());
    } catch (e) {
      setAuthNote(`Account switch failed: ${e instanceof Error ? e.message : String(e)}`);
    }
  }, []);

  const { urgentCount, pendingCount, latestByAssembly } = useMemo(() => {
    const latest = new Map<string, LedgerEntry>();
    for (const e of feed) {
      const id = String(e.blueprintId ?? "");
      if (!id || e.stage === "AIRWORTHINESS_CORTEX") continue;
      const prev = latest.get(id);
      if (!prev || recordTime(e) > recordTime(prev) || (recordTime(e) === recordTime(prev) && Number(e.seq) > Number(prev.seq)))
        latest.set(id, e);
    }
    return {
      urgentCount: Array.from(latest.values()).filter(isUrgent).length,
      pendingCount: feed.filter((e) => e.pendingSync).length,
      latestByAssembly: Object.fromEntries(latest),
    };
  }, [feed]);

  const value: AppState = {
    cloudConfigured,
    hardware,
    downloadModel,
    appCheck,
    identity,
    setIdentity,
    authNote,
    setAuthNote,
    googleSignIn,
    switchAccount,
    policy,
    setPolicy,
    requestedMode,
    setRequestedMode,
    allowSecondOpinion,
    setAllowSecondOpinion,
    enableSearchGrounding,
    setEnableSearchGrounding,
    simulatedOffline,
    setSimulatedOffline,
    browserOffline,
    offline: simulatedOffline || browserOffline,
    voiceEnabled,
    setVoiceEnabled,
    blueprintId,
    setBlueprintId,
    feed,
    feedError,
    feedSource,
    urgentCount,
    pendingCount,
    latestByAssembly,
    showConfig,
    setShowConfig,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
