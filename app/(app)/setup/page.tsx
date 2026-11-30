"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { InferenceMode } from "@/lib/firebase-ai";
import { useApp } from "@/lib/app-state";
import { Kicker, Tag } from "@/components/ui/Primitives";
import { PlatformCode } from "@/components/PlatformCode";

const MODES: Array<{ mode: InferenceMode; title: string; body: string }> = [
  { mode: InferenceMode.PREFER_ON_DEVICE, title: "Prefer on device", body: "Every frame on Gemini Nano; the cloud only if this device has no model. The default." },
  { mode: InferenceMode.ONLY_ON_DEVICE, title: "Only on device", body: "Nothing leaves the device. Fails closed if there is no on-device model." },
  { mode: InferenceMode.PREFER_IN_CLOUD, title: "Prefer cloud", body: "Cloud first; the SDK falls back to the device when the connection drops." },
  { mode: InferenceMode.ONLY_IN_CLOUD, title: "Only cloud", body: "Every frame to the cloud model. Useful to compare accuracy and latency." },
];

function Section({ n, title, children, aside }: { n: string; title: string; children: ReactNode; aside?: ReactNode }) {
  return (
    <section className="grid gap-6 border-t border-rule py-8 lg:grid-cols-[260px_1fr]">
      <div>
        <Kicker n={n}>{title}</Kicker>
        {aside && <div className="mt-3 text-[13px] leading-relaxed text-dim">{aside}</div>}
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  );
}

function Row({ k, v, children }: { k: string; v?: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule py-3 last:border-b-0">
      <span className="text-[14px] text-fg">{k}</span>
      <span className="flex flex-wrap items-center gap-3 text-[13px] text-dim">
        {v}
        {children}
      </span>
    </div>
  );
}

function Switch({ on, onClick, label }: { on: boolean; onClick: () => void; label: string }) {
  return (
    <button
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={onClick}
      className={`relative h-6 w-11 border transition-colors ${on ? "border-chromate bg-chromate/20" : "border-rule bg-page"}`}
    >
      <span className={`absolute top-1/2 h-4 w-4 -translate-y-1/2 transition-all ${on ? "left-[22px] bg-chromate" : "left-[3px] bg-faint"}`} />
    </button>
  );
}

export default function SetupPage() {
  const app = useApp();
  const { policy, setPolicy } = app;
  const hw = app.hardware;
  const hwTone = hw.state === "AVAILABLE" ? "ok" : hw.state === "DOWNLOADABLE" || hw.state === "DOWNLOADING" ? "warn" : "void";
  const ac = app.appCheck;

  return (
    <div className="mx-auto max-w-[1280px]">
      <Kicker>Setup</Kicker>
      <h1 className="display mt-2 text-[36px]">Routing &amp; policy</h1>
      <p className="mt-2 max-w-2xl text-[14.5px] text-dim">
        Where each answer is allowed to run, and the rules it is judged by. Remote Config sets these for the whole fleet;
        changes here override them for this session only.
      </p>

      <div className="mt-8">
        <Section n="01" title="Connection" aside="Without a project, Torqra runs only Chrome's on-device model and keeps records in this browser.">
          <div className="border border-rule px-4">
            <Row k="Firebase project" v={<Tag tone={app.cloudConfigured ? "ok" : "void"}>{app.cloudConfigured ? "Connected" : "Not connected"}</Tag>}>
              <button onClick={() => app.setShowConfig(true)} className="btn btn-sm">
                {app.cloudConfigured ? "Change" : "Connect"}
              </button>
            </Row>
            <Row
              k="App Check"
              v={
                ac.status === "active"
                  ? `Active · ${ac.mode === "debug_token" ? "debug token" : "reCAPTCHA Enterprise"}`
                  : ac.status === "error"
                  ? `Error: ${ac.message}`
                  : ac.status === "not_configured"
                  ? "Not configured"
                  : "No project"
              }
            />
            <Row k="Inspector" v={app.identity ? `${app.identity.displayName} · ${app.identity.provider}` : app.authNote}>
              {app.cloudConfigured && app.identity?.isAnonymous && (
                <button onClick={app.googleSignIn} className="btn btn-sm">
                  Sign in with Google
                </button>
              )}
            </Row>
            <Row k="Record feed" v={app.feedSource} />
          </div>
        </Section>

        <Section n="02" title="On-device model" aside="Chrome's built-in Gemini Nano with image input. Downloads once; then inspections work with no signal.">
          <div className="border border-rule px-4">
            <Row k={hw.label} v={<Tag tone={hwTone}>{hw.state.replace(/_/g, " ").toLowerCase()}</Tag>}>
              {(hw.state === "DOWNLOADABLE" || hw.state === "DOWNLOADING") && (
                <button onClick={app.downloadModel} className="btn-primary btn-sm">
                  {hw.state === "DOWNLOADING" ? `Downloading ${hw.downloadProgress ?? 0}%` : "Download Gemini Nano"}
                </button>
              )}
              {hw.state !== "DOWNLOADABLE" && hw.state !== "DOWNLOADING" && (
                <button onClick={app.downloadModel} className="btn btn-sm">
                  Re-check
                </button>
              )}
            </Row>
            {(hw.state === "NO_PROMPT_API" || hw.state === "UNAVAILABLE") && (
              <p className="py-3 text-[13px] leading-relaxed text-dim">
                Needs desktop Chrome 139 or later with <code className="font-mono text-chromate">chrome://flags/#prompt-api-for-gemini-nano-multimodal-input</code>{" "}
                enabled, and a device that meets Chrome&apos;s on-device model requirements.
              </p>
            )}
          </div>
        </Section>

        <Section n="03" title="Inference routing" aside="Which model reads each frame. Every scan shows where it actually ran.">
          <div className="grid border-l border-t border-rule sm:grid-cols-2" role="radiogroup" aria-label="Inference mode">
            {MODES.map((m) => {
              const on = app.requestedMode === m.mode;
              return (
                <button
                  key={m.mode}
                  role="radio"
                  aria-checked={on}
                  onClick={() => app.setRequestedMode(m.mode)}
                  className={`relative border-b border-r border-rule p-4 text-left transition-colors ${on ? "bg-panel" : "hover:bg-panel/60"}`}
                >
                  {on && <span className="absolute inset-y-0 left-0 w-[3px] bg-chromate" />}
                  <code className={`font-mono text-[11.5px] ${on ? "text-chromate" : "text-faint"}`}>{m.mode.toUpperCase()}</code>
                  <div className="mt-1 text-[15px] text-fg">{m.title}</div>
                  <p className="mt-1 text-[13px] text-dim">{m.body}</p>
                </button>
              );
            })}
          </div>
          <div className="mt-4 border border-rule px-4">
            <Row k="Cloud second opinion when the device is unsure">
              <Switch on={app.allowSecondOpinion} onClick={() => app.setAllowSecondOpinion(!app.allowSecondOpinion)} label="Cloud second opinion" />
            </Row>
            <Row k="Ground the directive with Google Search">
              <Switch on={app.enableSearchGrounding} onClick={() => app.setEnableSearchGrounding(!app.enableSearchGrounding)} label="Search grounding" />
            </Row>
          </div>
        </Section>

        <Section
          n="04"
          title="Policy"
          aside={
            <>
              From Remote Config ({policy.source === "remote_config_live" ? "live" : policy.source === "user_override" ? "overridden here" : "defaults"}).
              Torque values are illustrative, not maintenance data.
            </>
          }
        >
          <div className="border border-rule px-4">
            <Row k="Torque spec" v={<span className="font-mono text-fg">{policy.torqueToleranceFtLbs.toFixed(0)} ft-lbs</span>}>
              <input
                type="range"
                min={25}
                max={60}
                step={1}
                value={policy.torqueToleranceFtLbs}
                onChange={(e) => setPolicy((p) => ({ ...p, torqueToleranceFtLbs: parseFloat(e.target.value), source: "user_override" }))}
                className="w-40 accent-[rgb(var(--chromate-rgb))]"
                aria-label="Torque spec"
              />
            </Row>
            <Row k="Escalation threshold" v={<span className="font-mono text-fg">{policy.cortexEscalationThreshold.toFixed(2)}</span>} />
            <Row k="Minimum vision confidence" v={<span className="font-mono text-fg">{policy.minVisionConfidence.toFixed(2)}</span>} />
            <Row k="Cloud model" v={<code className="font-mono text-fg">{policy.cloudCortexModel}</code>} />
            <Row k="ITAR lock: every call on device">
              <Switch
                on={policy.strictItarPrivacyLock}
                onClick={() => setPolicy((p) => ({ ...p, strictItarPrivacyLock: !p.strictItarPrivacyLock, source: "user_override" }))}
                label="ITAR lock"
              />
            </Row>
          </div>
        </Section>

        <Section n="05" title="Field conditions" aside="For demonstrating the hybrid split. Real offline is detected automatically.">
          <div className="border border-rule px-4">
            <Row k="Simulate a bay with no signal" v={app.browserOffline ? "Browser is offline (real)" : undefined}>
              <Switch on={app.simulatedOffline} onClick={() => app.setSimulatedOffline(!app.simulatedOffline)} label="Simulate offline" />
            </Row>
            <Row k="Hands-free: spoken results and voice commands">
              <Switch on={app.voiceEnabled} onClick={() => app.setVoiceEnabled((v) => !v)} label="Hands-free" />
            </Row>
            <Row k="Lead-inspector alerts">
              <Link href="/board" className="btn btn-sm">
                Open the hangar board
              </Link>
            </Row>
          </div>
        </Section>

        <Section n="06" title="Implementation" aside="The same hybrid pattern on each platform.">
          <PlatformCode />
        </Section>
      </div>
    </div>
  );
}
