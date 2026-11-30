"use client";

import { useEffect, useState } from "react";
import { InspectorStamp, Tag, initialsOf, type TagTone } from "@/components/ui/Primitives";
import type {
  ChainVerification,
  InspectorSignature,
  InterlockDecision,
  ReleaseStage,
} from "@/lib/inspection-core";

export interface AiLockState {
  reason: string;
  fasteners: string[];
  at: string;
}

function verdict(
  decision: InterlockDecision | null,
  aiLock: AiLockState | null,
  stage: ReleaseStage,
  signatures: number,
  required: number
): { tone: TagTone; label: string; sub: string } {
  if (!decision) return { tone: "void", label: "Not inspected", sub: "Waiting for the first scan" };
  if (!decision.locked && aiLock) return { tone: "bad", label: "Locked by cortex", sub: "An inspector must review the model's lock" };
  switch (decision.status) {
    case "FLIGHT_RELEASE_LOCKED":
      return {
        tone: "bad",
        label: "Do not dispatch",
        sub: decision.mismatchCount > 0 ? "Checklist says done, camera says no" : "Missing hardware or a crack",
      };
    case "CAUTION_TORQUE_DRIFT":
      return { tone: "warn", label: "Rework required", sub: "Torque or cotter pin out of spec" };
    case "AWAITING_VISUAL_VERIFICATION":
      return { tone: "void", label: "Not verified", sub: "No confident visual check yet" };
  }
  if (stage === "RELEASED") return { tone: "ok", label: "Released", sub: `Signed by ${required} inspectors` };
  if (stage === "AWAITING_INDEPENDENT_SIGNATURE")
    return { tone: "warn", label: `${signatures} of ${required} signed`, sub: "Awaiting an independent inspector" };
  return { tone: "warn", label: "Awaiting signatures", sub: `Rules pass · ${required} inspectors must sign` };
}

export function DecisionStrip(props: {
  decision: InterlockDecision | null;
  aiLock: AiLockState | null;
  stage: ReleaseStage;
  signatures: InspectorSignature[];
  requiredSignatures: number;
  command: string;
  stats: Array<[string, string]>;
  chain: ChainVerification | null;
  isCameraMode: boolean;
  canReport: boolean;
  /** Set while a model is reading a frame; queued means a change is waiting for the next read. */
  scan?: ScanProgress | null;
  onSign: () => void;
  onClearAiLock: () => void;
  onFixAll: () => void;
  onReset: () => void;
  onReport: () => void;
}) {
  const { decision, aiLock } = props;
  const v = verdict(decision, aiLock, props.stage, props.signatures.length, props.requiredSignatures);
  const rulesPass = Boolean(decision && !decision.locked);
  const canSign = rulesPass && !aiLock && props.stage !== "RELEASED";

  return (
    <section aria-label="Decision" className="panel">
      <div className="grid gap-5 p-5 md:grid-cols-[auto_1fr] md:items-center 2xl:grid-cols-[auto_1fr_auto] 2xl:p-6">
        <div className="pl-7">
          {/* re-mounts when the verdict changes, so the tag thumps down */}
          <span key={v.label} className="thunk inline-block">
            <Tag tone={v.tone} size="lg" strung>
              {v.label}
            </Tag>
          </span>
        </div>

        <div className="min-w-0">
          <div className="text-[17px] text-fg">{v.sub}</div>
          <p className="mt-1 text-[13.5px] text-dim">{props.command}</p>
          {props.scan && <ScanStatus {...props.scan} />}
          {decision && decision.reasons.length > 0 && (
            <ul className="mt-2 space-y-0.5 font-mono text-[11.5px] text-faint">
              {decision.reasons.slice(0, 3).map((r) => (
                <li key={r}>— {r}</li>
              ))}
            </ul>
          )}
          {aiLock && (
            <p className="mt-2 flex flex-wrap items-center gap-2 text-[12.5px] text-dim">
Cortex locked at {aiLock.at}: {aiLock.reason}
              {rulesPass && (
                <button onClick={props.onClearAiLock} className="btn btn-sm">
                  Reviewed: clear model lock
                </button>
              )}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 md:col-span-2 2xl:col-span-1 2xl:justify-end">
          {props.signatures.map((s, i) => (
            <InspectorStamp
              key={s.signedAt}
              dark
              label={i === 0 ? "INSP" : "RII"}
              initials={initialsOf(s.name)}
              date={new Date(s.signedAt).toLocaleDateString(undefined, { day: "2-digit", month: "short" }).toUpperCase()}
              className="press mr-1 scale-[0.82]"
            />
          ))}
          {canSign && (
            <button onClick={props.onSign} className="btn-primary btn-sm">
              {props.stage === "AWAITING_INDEPENDENT_SIGNATURE" ? "Independent inspector: sign" : "Sign release"}
            </button>
          )}
          {!props.isCameraMode && (
            <>
              <button onClick={props.onFixAll} className="btn btn-sm" title="Simulation: install, pin and torque every fastener">
Install &amp; torque all
              </button>
              <button onClick={props.onReset} className="btn btn-sm" title="Simulation: back to the incident state">
Reset
              </button>
            </>
          )}
          <button onClick={props.onReport} disabled={!props.canReport} className="btn btn-sm disabled:opacity-40">
Report
          </button>
        </div>
      </div>

      <dl className="grid grid-cols-2 border-t border-rule sm:grid-cols-4 xl:grid-cols-7">
        {props.stats.map(([k, val]) => (
          <div key={k} className="border-b border-r border-rule px-4 py-3 last:border-r-0 xl:border-b-0">
            <dt className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-faint">{k}</dt>
            <dd className="mt-1 truncate text-[17px] text-fg">{val}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export interface ScanProgress {
  startedAt: number;
  queued: boolean;
  /** Current stage, from the AI layer; null until the first stage is known. */
  stage: "device" | "cloud" | "second_opinion" | null;
  stageAt: number;
  /** Typical duration of each stage in this session (median), used to pace the bar. */
  deviceMs: number;
  cloudMs: number;
  /** Whether a defect or doubt can send the frame to the cloud for a second opinion. */
  willAskCloud: boolean;
}

/**
 * Staged progress while a model reads the frame, so a slow on-device read never looks like a
 * dead button. Each stage fills against how long that stage took earlier this session and holds
 * at 92% until the answer lands: an estimate, never a promise.
 */
function ScanStatus(p: ScanProgress) {
  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNowMs(Date.now()), 200);
    return () => clearInterval(t);
  }, []);
  const total = Math.max(0, Math.floor((nowMs - p.startedAt) / 1000));
  const stage = p.stage ?? "device";
  const steps: Array<{ key: ScanProgress["stage"]; label: string }> =
    stage === "cloud"
      ? [{ key: "cloud", label: "Reading in the cloud" }]
      : [
          { key: "device", label: "Reading on this device" },
          ...(p.willAskCloud ? [{ key: "second_opinion" as const, label: "Cloud second opinion, on a defect or doubt" }] : []),
        ];
  const idx = Math.max(0, steps.findIndex((s) => s.key === stage));
  const expected = stage === "device" ? p.deviceMs : p.cloudMs;
  const stagePct = Math.min(92, ((nowMs - p.stageAt) / Math.max(1500, expected)) * 100);

  return (
    <div role="status" aria-live="polite" className="mt-3 max-w-xl">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 font-mono text-[11.5px]">
        <span className="text-chromate">
          {steps.length > 1 ? `${idx + 1} of ${steps.length} · ` : ""}
          {steps[idx]?.label ?? "Reading the frame"}
        </span>
        <span className="text-dim">{total} s</span>
      </div>
      <div className="mt-1.5 flex gap-1" aria-hidden>
        {steps.map((s, i) => (
          <div key={s.key} className="h-[3px] flex-1 overflow-hidden bg-rule">
            <div
              className="h-full bg-chromate transition-[width] duration-200 ease-linear"
              style={{ width: `${i < idx ? 100 : i === idx ? stagePct : 0}%` }}
            />
          </div>
        ))}
      </div>
      <p className="mt-1.5 font-mono text-[10.5px] text-faint">
        {p.queued
          ? "Your change is queued: the frame is read again as soon as this read finishes."
          : stage === "device" && total >= 6
          ? "On-device models can take 20 s or more on a laptop. Nothing leaves this machine during this step."
          : stage === "second_opinion"
          ? "The on-device answer found a defect or was unsure, so a stronger cloud model is checking the same frame."
          : "\u00a0"}
      </p>
    </div>
  );
}
