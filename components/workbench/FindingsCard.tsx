"use client";

import { Tag, type TagTone } from "@/components/ui/Primitives";
import { InferenceSource, type VisionReflexFrameAudit } from "@/lib/firebase-ai";
import type { FastenerIntegrityState, FusedFastenerResult } from "@/lib/inspection-core";

const RESULT: Record<FastenerIntegrityState, { tone: TagTone; label: string }> = {
  VERIFIED_NOMINAL: { tone: "ok", label: "Verified" },
  UNVERIFIED: { tone: "void", label: "Not seen" },
  MISSING_COTTER_PIN: { tone: "warn", label: "No pin" },
  UNDER_TORQUED: { tone: "warn", label: "Torque" },
  MISSING_RETENTION_BOLT: { tone: "bad", label: "No bolt" },
  STRUCTURAL_FRACTURE: { tone: "bad", label: "Crack" },
};

function resultTag(f: FusedFastenerResult) {
  if (f.recordMismatch) return <Tag tone="bad">Mismatch</Tag>;
  const r = RESULT[f.state];
  if (f.state === "VERIFIED_NOMINAL" && f.verification !== "vision") return <Tag tone="void">Telemetry</Tag>;
  return <Tag tone={r.tone}>{r.label}</Tag>;
}

function source(s: InferenceSource | null): string {
  return s === InferenceSource.ON_DEVICE ? "ON_DEVICE" : s === InferenceSource.IN_CLOUD ? "IN_CLOUD" : "no result";
}

/** The findings, as a task card: what the camera saw against what the paperwork says. */
export function FindingsCard(props: {
  audit: VisionReflexFrameAudit | null;
  assemblyShort: string;
  selectedNodeId: string;
  onSelect: (nodeId: string) => void;
}) {
  const { audit } = props;
  return (
    <div className="task-card on-card">
      <div className="grid grid-cols-[1fr_auto_auto] border-b border-card-rule">
        <div className="border-r border-card-rule px-3 py-2">
          <div className="cell-k">Findings</div>
          <div className="text-[13px] font-semibold">Camera against the record</div>
        </div>
        <div className="border-r border-card-rule px-3 py-2">
          <div className="cell-k">Asm</div>
          <div className="font-mono text-[13px]">{props.assemblyShort}</div>
        </div>
        <div className="px-3 py-2">
          <div className="cell-k">Scan</div>
          <div className="font-mono text-[13px]">{audit?.timestamp ?? "—"}</div>
        </div>
      </div>

      {!audit && <p className="px-3 py-6 text-[13px] text-card-dim">Waiting for the first scan…</p>}

      {audit && (
        <>
          <ul key={audit.id}>
            {audit.fused.map((f, idx) => {
              const sel = f.nodeId === props.selectedNodeId;
              return (
                <li key={f.nodeId} className="rise-i" style={{ ["--i" as string]: idx }}>
                  <button
                    onClick={() => props.onSelect(f.nodeId)}
                    aria-current={sel ? "true" : undefined}
                    className={`grid w-full grid-cols-[64px_1fr_auto] items-center gap-x-3 gap-y-0.5 border-b border-card-rule/70 px-3 py-2 text-left ${
                      f.recordMismatch ? "bg-bad-card/10" : sel ? "bg-card-2" : "hover:bg-card-2/70"
                    }`}
                  >
                    <span className="row-span-2 font-mono text-[13px] font-semibold">
                      {f.code}
                    </span>
                    <span className="truncate text-[12.5px]">
                      {f.visionObservation || <span className="italic text-card-dim">not seen by a model</span>}
                    </span>
                    <span className="row-span-2 justify-self-end">{resultTag(f)}</span>
                    <span className="font-mono text-[10.5px] text-card-dim">
                      conf {f.visionConfidence !== null ? `${Math.round(f.visionConfidence * 100)}%` : "—"} · checklist{" "}
                      {f.checklistSignedOff ? "signed" : "open"} · torque {f.torqueReadout.replace(" ft-lbs", "")}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          <div className="px-3 py-2.5 text-[11.5px] text-card-dim">
            <span className="cell-k mr-2">Stage 0</span>
            Redacted {audit.scrub.redactedCount} identifier(s) on this device before any model:{" "}
            <span className="font-mono">{audit.scrub.typesFound.join(", ") || "none"}</span>
          </div>
        </>
      )}
    </div>
  );
}

/** How this frame was read: each model attempt, where it ran, and the escalation decision. */
export function ReadoutPanel({ audit, threshold }: { audit: VisionReflexFrameAudit | null; threshold: number }) {
  return (
    <div className="panel p-4">
      <div className="fig-cap">
        <span>
          <b>Readout</b> · how this frame was read
        </span>
        {audit && <span>{audit.inferenceModeUsed}</span>}
      </div>
      {!audit && <p className="mt-3 text-[13px] text-faint">No scan yet.</p>}
      {audit && (
        <div className="mt-3 space-y-3">
          {audit.modeNote && <p className="font-mono text-[11px] text-warn">{audit.modeNote}</p>}
          <ul className="divide-y divide-rule border border-rule">
            {audit.attempts.map((a, i) => (
              <li key={i} className="grid grid-cols-[1fr_auto] gap-x-3 px-3 py-2 font-mono text-[11.5px]">
                <span className="text-dim">
                  {a.stage === "primary" ? "Primary" : "Cloud second opinion"} · {a.modeRequested} · ran{" "}
                  <span className={a.ok ? "text-ok" : "text-bad"}>{source(a.inferenceSource)}</span>
                  {a.cloudModel && <span className="text-faint"> · {a.cloudModel}</span>}
                </span>
                <span className="text-fg">{a.latencyMs} ms</span>
                {a.fallbackNote && <span className="col-span-2 mt-0.5 truncate text-warn">{a.fallbackNote}</span>}
                {a.error && <span className="col-span-2 mt-0.5 truncate text-bad/90">{a.error}</span>}
              </li>
            ))}
          </ul>
          {audit.visionStatus !== "ok" && (
            <p className="border-l-2 border-warn pl-3 text-[12.5px] text-dim">
              <span className="kicker mr-2 text-warn">Note</span>
              {audit.visionStatus === "no_model"
                ? "No vision model could run here. Telemetry only: the interlock stays locked until a model has looked."
                : audit.visionStatus === "unparseable"
                ? "The model answered, but not with valid fastener JSON. Treated as not visually verified."
                : "The vision call failed. Treated as not visually verified."}
            </p>
          )}
          <div>
            <div className="flex justify-between font-mono text-[10.5px] text-faint">
              <span>Escalation {audit.escalationScore.toFixed(2)}</span>
              <span>Remote Config threshold {threshold.toFixed(2)}</span>
            </div>
            <div className="relative mt-1.5 h-1.5 bg-raised">
              <div
                style={{ width: `${Math.min(100, audit.escalationScore * 100)}%` }}
                className={`h-full ${audit.escalateToCortex ? "bg-warn" : "bg-chromate"}`}
              />
              <div style={{ left: `${threshold * 100}%` }} className="absolute -top-1 h-3.5 w-px bg-fg" />
            </div>
            <p className="mt-1.5 font-mono text-[10.5px] text-faint">{audit.escalationReason}</p>
          </div>
        </div>
      )}
    </div>
  );
}
