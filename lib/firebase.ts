import { initializeApp, getApps, getApp, type FirebaseApp } from "firebase/app";
import {
  initializeAppCheck,
  ReCaptchaEnterpriseProvider,
  getToken as getAppCheckToken,
  type AppCheck,
} from "firebase/app-check";
import {
  getRemoteConfig,
  fetchAndActivate,
  getValue,
  type RemoteConfig,
} from "firebase/remote-config";
import {
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  collection,
  collectionGroup,
  doc,
  setDoc,
  addDoc,
  onSnapshot,
  query,
  orderBy,
  limit,
  serverTimestamp,
  type Firestore,
} from "firebase/firestore";
import {
  getAuth,
  signInAnonymously,
  GoogleAuthProvider,
  signInWithPopup,
  onAuthStateChanged,
  type Auth,
} from "firebase/auth";
import { InferenceMode } from "firebase/ai";

export interface FirebaseRuntimeConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
  recaptchaEnterpriseKey?: string;
  appCheckDebugToken?: string;
}

export interface TorqraRemotePolicy {
  cortexEscalationThreshold: number;
  torqueToleranceFtLbs: number;
  strictItarPrivacyLock: boolean;
  defaultInferenceMode: InferenceMode;
  cloudCortexModel: string;
  minVisionConfidence: number;
  lastSyncedAt: string;
  source: "remote_config_live" | "remote_config_defaults" | "user_override";
}

/** Config comes only from env vars (for a hosted demo) or the in-app settings dialog. No placeholder keys. */
const ENV_FIREBASE_CONFIG: FirebaseRuntimeConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || "",
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || "",
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || "",
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || "",
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || "",
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID || "",
  recaptchaEnterpriseKey: process.env.NEXT_PUBLIC_RECAPTCHA_ENTERPRISE_KEY || "",
  appCheckDebugToken: process.env.NEXT_PUBLIC_APPCHECK_DEBUG_TOKEN || "",
};

export const DEFAULT_REMOTE_POLICY: TorqraRemotePolicy = {
  cortexEscalationThreshold: 0.72,
  torqueToleranceFtLbs: 45.0,
  strictItarPrivacyLock: false,
  defaultInferenceMode: InferenceMode.PREFER_ON_DEVICE,
  cloudCortexModel: "gemini-3-flash-preview",
  minVisionConfidence: 0.6,
  lastSyncedAt: new Date(0).toISOString(),
  source: "remote_config_defaults",
};

const STORAGE_KEY = "torqra_firebase_config";
const LOCAL_LEDGER_KEY = "torqra_local_ledger";

let firebaseAppInstance: FirebaseApp | null = null;
let appCheckInstance: AppCheck | null = null;
let remoteConfigInstance: RemoteConfig | null = null;
let firestoreInstance: Firestore | null = null;
let authInstance: Auth | null = null;

export function getStoredFirebaseConfig(): FirebaseRuntimeConfig {
  if (typeof window !== "undefined") {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.apiKey && parsed.projectId && parsed.appId) {
          return { ...ENV_FIREBASE_CONFIG, ...parsed };
        }
      }
    } catch {
      // Unreadable storage: fall through to env config.
    }
  }
  return ENV_FIREBASE_CONFIG;
}

/** Saves config from the settings dialog. Firebase must re-initialize, so the caller reloads the page. */
export function saveCustomFirebaseConfig(config: Partial<FirebaseRuntimeConfig>): void {
  if (typeof window === "undefined") return;
  const merged = { ...getStoredFirebaseConfig(), ...config };
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
}

export function clearCustomFirebaseConfig(): void {
  if (typeof window !== "undefined") window.localStorage.removeItem(STORAGE_KEY);
}

export function hasLiveFirebaseCredentials(): boolean {
  const cfg = getStoredFirebaseConfig();
  return Boolean(cfg.apiKey && cfg.projectId && cfg.appId);
}

export function getFirebaseApp(): FirebaseApp {
  if (firebaseAppInstance) return firebaseAppInstance;
  if (!hasLiveFirebaseCredentials()) {
    throw new Error("No Firebase project configured");
  }
  firebaseAppInstance = getApps().length ? getApp() : initializeApp(getStoredFirebaseConfig());
  return firebaseAppInstance;
}

// ---------------------------------------------------------------------------
// App Check
// ---------------------------------------------------------------------------

export type AppCheckState =
  | { status: "no_project" }
  | { status: "not_configured" }
  | { status: "active"; mode: "recaptcha_enterprise" | "debug_token"; tokenPreview: string }
  | { status: "error"; message: string };

/** Initializes App Check once, if a reCAPTCHA Enterprise site key is configured. */
export function initFirebaseAppCheck(): AppCheck | null {
  if (typeof window === "undefined" || !hasLiveFirebaseCredentials()) return null;
  if (appCheckInstance) return appCheckInstance;
  const config = getStoredFirebaseConfig();
  if (!config.recaptchaEnterpriseKey) return null;

  if (config.appCheckDebugToken) {
    (self as unknown as { FIREBASE_APPCHECK_DEBUG_TOKEN?: boolean | string }).FIREBASE_APPCHECK_DEBUG_TOKEN =
      config.appCheckDebugToken === "true" ? true : config.appCheckDebugToken;
  }
  try {
    appCheckInstance = initializeAppCheck(getFirebaseApp(), {
      provider: new ReCaptchaEnterpriseProvider(config.recaptchaEnterpriseKey),
      isTokenAutoRefreshEnabled: true,
    });
  } catch {
    appCheckInstance = null;
  }
  return appCheckInstance;
}

export async function verifyAppCheckStatus(): Promise<AppCheckState> {
  if (!hasLiveFirebaseCredentials()) return { status: "no_project" };
  const appCheck = initFirebaseAppCheck();
  if (!appCheck) return { status: "not_configured" };
  try {
    const tokenResult = await getAppCheckToken(appCheck, false);
    return {
      status: "active",
      mode: getStoredFirebaseConfig().appCheckDebugToken ? "debug_token" : "recaptcha_enterprise",
      tokenPreview: `${tokenResult.token.slice(0, 10)}…`,
    };
  } catch (e) {
    return { status: "error", message: e instanceof Error ? e.message : String(e) };
  }
}

// ---------------------------------------------------------------------------
// Remote Config
// ---------------------------------------------------------------------------

const VALID_MODES: InferenceMode[] = [
  InferenceMode.PREFER_ON_DEVICE,
  InferenceMode.ONLY_ON_DEVICE,
  InferenceMode.PREFER_IN_CLOUD,
  InferenceMode.ONLY_IN_CLOUD,
];

export async function syncFirebaseRemoteConfig(): Promise<TorqraRemotePolicy> {
  if (typeof window === "undefined" || !hasLiveFirebaseCredentials()) {
    return { ...DEFAULT_REMOTE_POLICY };
  }
  try {
    if (!remoteConfigInstance) {
      remoteConfigInstance = getRemoteConfig(getFirebaseApp());
      remoteConfigInstance.settings.minimumFetchIntervalMillis = 30000;
      remoteConfigInstance.defaultConfig = {
        cortex_escalation_threshold: DEFAULT_REMOTE_POLICY.cortexEscalationThreshold,
        torque_tolerance_ft_lbs: DEFAULT_REMOTE_POLICY.torqueToleranceFtLbs,
        strict_itar_privacy_lock: DEFAULT_REMOTE_POLICY.strictItarPrivacyLock,
        default_inference_mode: DEFAULT_REMOTE_POLICY.defaultInferenceMode,
        cloud_cortex_model: DEFAULT_REMOTE_POLICY.cloudCortexModel,
        min_vision_confidence: DEFAULT_REMOTE_POLICY.minVisionConfidence,
      };
    }
    await fetchAndActivate(remoteConfigInstance);
    const rc = remoteConfigInstance;
    const modeStr = getValue(rc, "default_inference_mode").asString() as InferenceMode;
    const fetched = getValue(rc, "torque_tolerance_ft_lbs").getSource() === "remote";
    return {
      cortexEscalationThreshold:
        getValue(rc, "cortex_escalation_threshold").asNumber() ||
        DEFAULT_REMOTE_POLICY.cortexEscalationThreshold,
      torqueToleranceFtLbs:
        getValue(rc, "torque_tolerance_ft_lbs").asNumber() || DEFAULT_REMOTE_POLICY.torqueToleranceFtLbs,
      strictItarPrivacyLock: getValue(rc, "strict_itar_privacy_lock").asBoolean(),
      defaultInferenceMode: VALID_MODES.includes(modeStr) ? modeStr : InferenceMode.PREFER_ON_DEVICE,
      cloudCortexModel:
        getValue(rc, "cloud_cortex_model").asString() || DEFAULT_REMOTE_POLICY.cloudCortexModel,
      minVisionConfidence:
        getValue(rc, "min_vision_confidence").asNumber() || DEFAULT_REMOTE_POLICY.minVisionConfidence,
      lastSyncedAt: new Date().toISOString(),
      source: fetched ? "remote_config_live" : "remote_config_defaults",
    };
  } catch {
    return { ...DEFAULT_REMOTE_POLICY };
  }
}

// ---------------------------------------------------------------------------
// Firestore ledger (offline-first)
// ---------------------------------------------------------------------------

export function getTorqraFirestore(): Firestore | null {
  if (typeof window === "undefined" || !hasLiveFirebaseCredentials()) return null;
  if (firestoreInstance) return firestoreInstance;
  try {
    firestoreInstance = initializeFirestore(getFirebaseApp(), {
      localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
    });
  } catch {
    firestoreInstance = null;
  }
  return firestoreInstance;
}

export type LedgerSyncStatus = "synced" | "queued_offline" | "local_only" | "error";

export interface LedgerWriteResult {
  status: LedgerSyncStatus;
  docId: string;
  detail?: string;
}

export interface LedgerEntry {
  id: string;
  pendingSync: boolean;
  localOnly: boolean;
  [key: string]: unknown;
}

function writeLocalLedger(sessionId: string, payload: Record<string, unknown>): string {
  const localId = `local_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  try {
    const existing = JSON.parse(window.localStorage.getItem(LOCAL_LEDGER_KEY) || "[]");
    const updated = [
      { id: localId, sessionId, ...payload, createdAtIso: new Date().toISOString() },
      ...existing,
    ].slice(0, 40);
    window.localStorage.setItem(LOCAL_LEDGER_KEY, JSON.stringify(updated));
    window.dispatchEvent(new CustomEvent("torqra-local-ledger"));
  } catch {
    // Storage full or blocked; the write is simply not kept.
  }
  return localId;
}

/**
 * Appends an audit record. With Firestore, the write lands in the local IndexedDB cache
 * immediately and syncs when the network returns; we report which of those actually happened.
 */
export async function persistInspectionAuditToFirestore(
  sessionId: string,
  payload: Record<string, unknown>
): Promise<LedgerWriteResult> {
  if (typeof window === "undefined") return { status: "error", docId: "" };
  const db = getTorqraFirestore();
  const uid = authInstance?.currentUser?.uid;
  if (!db || !uid) {
    return { status: "local_only", docId: writeLocalLedger(sessionId, payload) };
  }
  try {
    const write = addDoc(collection(db, "torqra_inspections", sessionId, "frame_audits"), {
      ...payload,
      inspectorUid: uid,
      createdAt: serverTimestamp(),
    });
    const timeout = new Promise<"timeout">((r) => setTimeout(() => r("timeout"), 2500));
    const outcome = await Promise.race([write, timeout]);
    if (outcome === "timeout") {
      // Still queued in the offline cache; Firestore will retry on its own.
      write.catch(() => {});
      return { status: "queued_offline", docId: "pending" };
    }
    return { status: "synced", docId: outcome.id };
  } catch (e) {
    return { status: "error", docId: "", detail: e instanceof Error ? e.message : String(e) };
  }
}

function readLocalLedger(): LedgerEntry[] {
  try {
    const items = JSON.parse(window.localStorage.getItem(LOCAL_LEDGER_KEY) || "[]");
    return items.map((i: Record<string, unknown>) => ({ ...i, pendingSync: false, localOnly: true }));
  } catch {
    return [];
  }
}

/** Local ledger (no Firebase project). Also updates across tabs of this browser via the storage event. */
function subscribeToLocalLedger(onUpdate: (items: LedgerEntry[]) => void): () => void {
  const load = () => onUpdate(readLocalLedger());
  const onStorage = (e: StorageEvent) => {
    if (e.key === LOCAL_LEDGER_KEY) load();
  };
  load();
  window.addEventListener("torqra-local-ledger", load);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener("torqra-local-ledger", load);
    window.removeEventListener("storage", onStorage);
  };
}

/**
 * Hangar board feed: the latest records from every assembly and every device
 * (collection-group query over all frame_audits), live.
 */
export function subscribeToHangarBoard(
  onUpdate: (items: LedgerEntry[]) => void,
  onError?: (message: string) => void
): () => void {
  if (typeof window === "undefined") return () => {};
  const db = getTorqraFirestore();
  if (!db) return subscribeToLocalLedger(onUpdate);
  const q = query(collectionGroup(db, "frame_audits"), orderBy("createdAt", "desc"), limit(100));
  return onSnapshot(
    q,
    { includeMetadataChanges: true },
    (snapshot) =>
      onUpdate(
        snapshot.docs.map((d) => ({
          id: d.id,
          ...d.data(),
          pendingSync: d.metadata.hasPendingWrites,
          localOnly: false,
        }))
      ),
    (e) => onError?.(e.message)
  );
}

/**
 * Optional true push for lead inspectors (Firebase Cloud Messaging). Registers this browser's
 * token under lead_inspectors/{uid}; the Cloud Function in functions/ sends to these tokens when
 * a record mismatch is written. Needs NEXT_PUBLIC_FIREBASE_VAPID_KEY and the function deployed
 * (Blaze plan). Without them, the board's in-browser alerts still work.
 */
export async function registerLeadInspectorPush(): Promise<{ ok: boolean; detail: string }> {
  const vapidKey = process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY;
  if (!hasLiveFirebaseCredentials()) return { ok: false, detail: "No Firebase project" };
  if (!vapidKey) return { ok: false, detail: "Push not configured (no VAPID key); using in-browser alerts" };
  const uid = authInstance?.currentUser?.uid;
  const db = getTorqraFirestore();
  if (!uid || !db) return { ok: false, detail: "Not signed in" };
  try {
    const { getMessaging, getToken, isSupported } = await import("firebase/messaging");
    if (!(await isSupported())) return { ok: false, detail: "This browser does not support push" };
    const cfg = getStoredFirebaseConfig();
    const params = new URLSearchParams({
      apiKey: cfg.apiKey,
      projectId: cfg.projectId,
      appId: cfg.appId,
      messagingSenderId: cfg.messagingSenderId,
    });
    const registration = await navigator.serviceWorker.register(`/firebase-messaging-sw.js?${params}`);
    const token = await getToken(getMessaging(getFirebaseApp()), { vapidKey, serviceWorkerRegistration: registration });
    await setDoc(doc(db, "lead_inspectors", uid), { token, updatedAt: serverTimestamp() });
    return { ok: true, detail: "Push alerts registered for this browser" };
  } catch (e) {
    return { ok: false, detail: e instanceof Error ? e.message : String(e) };
  }
}

export function subscribeToInspectionLedger(
  sessionId: string,
  onUpdate: (items: LedgerEntry[]) => void
): () => void {
  if (typeof window === "undefined") return () => {};

  const db = getTorqraFirestore();
  if (!db) {
    return subscribeToLocalLedger((items) => onUpdate(items.filter((i) => i.sessionId === sessionId)));
  }

  const q = query(
    collection(db, "torqra_inspections", sessionId, "frame_audits"),
    orderBy("createdAt", "desc"),
    limit(25)
  );
  return onSnapshot(
    q,
    { includeMetadataChanges: true },
    (snapshot) => {
      onUpdate(
        snapshot.docs.map((d) => ({
          id: d.id,
          ...d.data(),
          pendingSync: d.metadata.hasPendingWrites,
          localOnly: false,
        }))
      );
    },
    () => {}
  );
}

// ---------------------------------------------------------------------------
// Auth
// ---------------------------------------------------------------------------

export interface InspectorIdentity {
  uid: string;
  isAnonymous: boolean;
  displayName: string;
  provider: string;
}

function toIdentity(user: NonNullable<Auth["currentUser"]>): InspectorIdentity {
  return {
    uid: user.uid,
    isAnonymous: user.isAnonymous,
    displayName: user.displayName || (user.isAnonymous ? "Anonymous inspector" : "Inspector"),
    provider: user.isAnonymous ? "Firebase Anonymous Auth" : "Google",
  };
}

/** Signs in anonymously if needed. Returns null when no Firebase project is configured or sign-in fails. */
export async function ensureInspectorSession(): Promise<
  { ok: true; identity: InspectorIdentity } | { ok: false; reason: string }
> {
  if (typeof window === "undefined" || !hasLiveFirebaseCredentials()) {
    return { ok: false, reason: "No Firebase project configured" };
  }
  try {
    authInstance = authInstance || getAuth(getFirebaseApp());
    await new Promise<void>((resolve) => {
      const unsub = onAuthStateChanged(authInstance as Auth, () => {
        unsub();
        resolve();
      });
    });
    if (authInstance.currentUser) return { ok: true, identity: toIdentity(authInstance.currentUser) };
    const cred = await signInAnonymously(authInstance);
    return { ok: true, identity: toIdentity(cred.user) };
  } catch (e) {
    return { ok: false, reason: e instanceof Error ? e.message : String(e) };
  }
}

export async function signInWithGoogleFirebase(): Promise<InspectorIdentity> {
  authInstance = authInstance || getAuth(getFirebaseApp());
  const provider = new GoogleAuthProvider();
  // Always show the account chooser: two inspectors may share one hangar tablet.
  provider.setCustomParameters({ prompt: "select_account" });
  const res = await signInWithPopup(authInstance, provider);
  return toIdentity(res.user);
}

/** Lets a second inspector sign in on the same device: sign out, then choose another Google account. */
export async function switchGoogleAccount(): Promise<InspectorIdentity> {
  authInstance = authInstance || getAuth(getFirebaseApp());
  await authInstance.signOut();
  return signInWithGoogleFirebase();
}
