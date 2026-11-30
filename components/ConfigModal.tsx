"use client";

import { useState } from "react";
import {
  clearCustomFirebaseConfig,
  getStoredFirebaseConfig,
  saveCustomFirebaseConfig,
} from "@/lib/firebase";
import { Portal } from "@/components/ui/Portal";

const FIELDS = [
  { key: "apiKey", label: "API key (apiKey)" },
  { key: "projectId", label: "Project ID (projectId)" },
  { key: "appId", label: "App ID (appId)" },
  { key: "messagingSenderId", label: "Sender ID (messagingSenderId, optional)" },
  { key: "recaptchaEnterpriseKey", label: "reCAPTCHA Enterprise site key (App Check, optional)" },
  { key: "appCheckDebugToken", label: "App Check debug token (optional; 'true' to generate one)" },
] as const;

type FieldKey = (typeof FIELDS)[number]["key"];

export function ConfigModal({ onClose }: { onClose: () => void }) {
  const [values, setValues] = useState<Record<FieldKey, string>>(() => {
    const c = getStoredFirebaseConfig();
    return {
      apiKey: c.apiKey,
      projectId: c.projectId,
      appId: c.appId,
      messagingSenderId: c.messagingSenderId,
      recaptchaEnterpriseKey: c.recaptchaEnterpriseKey || "",
      appCheckDebugToken: c.appCheckDebugToken || "",
    };
  });

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    const projectId = values.projectId.trim();
    saveCustomFirebaseConfig({
      apiKey: values.apiKey.trim(),
      projectId,
      appId: values.appId.trim(),
      messagingSenderId: values.messagingSenderId.trim(),
      authDomain: `${projectId}.firebaseapp.com`,
      storageBucket: `${projectId}.firebasestorage.app`,
      recaptchaEnterpriseKey: values.recaptchaEnterpriseKey.trim(),
      appCheckDebugToken: values.appCheckDebugToken.trim(),
    });
    // Firebase services bind to the app at first use, so a reload is the clean way to switch.
    window.location.reload();
  };

  return (
    <Portal>
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 backdrop-blur-sm sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label="Connect a Firebase project">
      <div className="sheet frame w-full max-w-lg bg-panel p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="fig-cap">
              <span>
                <b>Setup</b> · connection
              </span>
            </div>
            <h3 className="display mt-2 text-[24px]">Connect a Firebase project</h3>
          </div>
          <button onClick={onClose} className="text-[13px] text-faint hover:text-fg" aria-label="Close">
            Close
          </button>
        </div>
        <p className="mt-3 text-[13px] leading-relaxed text-dim">
          Without a project, Torqra still runs Chrome&apos;s on-device model, but cloud second opinions, the cortex, Remote
          Config and the synced ledger are off. Values stay in this browser. For a hosted demo, set the{" "}
          <code className="font-mono text-[12px] text-chromate">NEXT_PUBLIC_FIREBASE_*</code> env vars instead.
        </p>
        <form onSubmit={save} className="mt-5 space-y-3">
          {FIELDS.map((f) => (
            <label key={f.key} className="block">
              <span className="kicker mb-1 block">{f.label}</span>
              <input
                type="text"
                value={values[f.key]}
                onChange={(e) => setValues((v) => ({ ...v, [f.key]: e.target.value }))}
                className="w-full border border-rule bg-page px-3 py-2 font-mono text-[12.5px] text-fg focus:border-chromate focus:outline-none"
              />
            </label>
          ))}
          <div className="flex items-center justify-between gap-2 pt-3">
            <button
              type="button"
              onClick={() => {
                clearCustomFirebaseConfig();
                window.location.reload();
              }}
              className="btn btn-sm"
            >
              Clear saved config
            </button>
            <button type="submit" className="btn-primary btn-sm">
              Save &amp; reload
            </button>
          </div>
        </form>
      </div>
    </div>
    </Portal>
  );
}
