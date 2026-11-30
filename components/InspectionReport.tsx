"use client";

import { useEffect } from "react";
import type { CortexAirworthinessReport, VisionReflexFrameAudit } from "@/lib/firebase-ai";
import type { TorqraRemotePolicy } from "@/lib/firebase";
import type {
  ChainVerification,
  HardwareBlueprint,
  InspectorSignature,
  ReleaseStage,
} from "@/lib/inspection-core";
import { InspectorStamp, Tag, initialsOf, type TagTone } from "@/components/ui/Primitives";
import { Portal } from "@/components/ui/Portal";

export interface EvidenceFrame {
  image: string;
  at: string;
  label: string;
  frameHash: string | null;
}

const STATUS: Record<VisionReflexFrameAudit["decision"]["status"], { tone: TagTone; label: string }> = {
  FLIGHT_RELEASE_LOCKED: { tone: "bad", label: "Do not dispatch" },
  CAUTION_TORQUE_DRIFT: { tone: "warn", label: "Rework required" },
  AWAITING_VISUAL_VERIFICATION: { tone: "void", label: "Not visually verified" },
  AIRWORTHY_VERIFIED: { tone: "ok", label: "Rules pass" },
};

function Row({ k, v }: { k: string; v: React.ReactNode }) {
  return (
    <div className="flex gap-3 border-b border-card-rule/70 py-1.5 text-[12px]">
      <div className="cell-k w-40 shrink-0 pt-0.5">{k}</div>
      <div className="min-w-0 flex-1">{v}</div>
    </div>
  );
}

export function InspectionReport(props: {
  blueprint: HardwareBlueprint;
  audit: VisionReflexFrameAudit;
  cortex: CortexAirworthinessReport | null;
  signatures: InspectorSignature[];
  stage: ReleaseStage;
  requiredSignatures: number;
  chain: ChainVerification | null;
  evidence: { defect: EvidenceFrame | null; release: EvidenceFrame | null };
  policy: TorqraRemotePolicy;
  onClose: () => void;
}) {
  const { blueprint, audit, cortex, signatures, policy, chain, evidence } = props;
  const now = new Date();

  useEffect(() => {
    const cleanup = () => document.body.classList.remove("printing-report");
    window.addEventListener("afterprint", cleanup);
    return () => {
      window.removeEventListener("afterprint", cleanup);
      cleanup();
    };
  }, []);

  const print = () => {
    document.body.classList.add("printing-report");
    window.print();
  };

  return (
    <Portal>
    <div className="fixed inset-0 z-50 overflow-y-auto overscroll-contain bg-black/80 p-2 pb-[calc(1rem+env(safe-area-inset-bottom))] backdrop-blur-sm sm:p-4 print:static print:bg-white print:p-0">
      <div className="mx-auto mb-3 flex max-w-4xl justify-end gap-2 print:hidden">
        <button onClick={print} className="btn-primary btn-sm">
Print / save as PDF
        </button>
        <button onClick={props.onClose} className="btn btn-sm bg-page">
Close
        </button>
      </div>

      <article id="torqra-report" className="task-card on-card mx-auto max-w-4xl pb-8 pr-8 pt-0 font-sans shadow-2xl print:max-w-none print:shadow-none">
        <header className="grid grid-cols-[1fr_auto_auto] border-b border-card-rule">
          <div className="border-r border-card-rule px-4 py-3">
            <div className="cell-k">Torqra inspection record</div>
            <div className="text-[17px] font-semibold">{blueprint.title}</div>
            <div className="font-mono text-[11px] text-card-dim">
              {blueprint.airframeOrSystem} · {blueprint.directiveCode}
            </div>
          </div>
          <div className="border-r border-card-rule px-4 py-3 font-mono text-[11px]">
            <div className="cell-k">Record</div>
            <div>{audit.id}</div>
          </div>
          <div className="px-4 py-3 font-mono text-[11px]">
            <div className="cell-k">Generated</div>
            <div>{now.toLocaleString()}</div>
            <div className="text-card-dim">scan {audit.timestamp}</div>
          </div>
        </header>

        <section className="mt-5 flex flex-wrap items-start gap-6 px-4">
          <div className="pl-7 pt-1">
            <Tag tone={props.stage === "RELEASED" ? "ok" : STATUS[audit.decision.status].tone} size="lg" strung>
              {props.stage === "RELEASED" ? "Released" : STATUS[audit.decision.status].label}
            </Tag>
          </div>
          <div className="min-w-0 flex-1">
          <div className="text-[12.5px]">
            {audit.decision.verifiedCount}/{audit.decision.totalCount} fasteners visually verified ·{" "}
            {audit.decision.mismatchCount} record mismatch(es) · {blueprint.directiveCode}
          </div>
          {audit.decision.reasons.length > 0 && (
            <ul className="mt-1 space-y-0.5 font-mono text-[11px] text-card-dim">
              {audit.decision.reasons.map((r) => (
                <li key={r}>— {r}</li>
              ))}
            </ul>
          )}
          </div>
        </section>

        <section className="mt-6 grid grid-cols-[1.1fr_1fr] gap-5 px-4">
          <div>
            <h2 className="cell-k mb-2 border-b border-card-rule pb-1">Frame the model saw</h2>
            {audit.imagePreview ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={audit.imagePreview} alt="Inspected frame" className="w-full border border-card-rule" />
            ) : (
              <div className="border border-card-rule p-6 text-[12px]">No frame captured.</div>
            )}
            <div className="mt-1 text-[11px] text-card-dim">
              Source: {audit.source === "camera" ? "live camera" : "simulated assembly"}
              {audit.frameHash && (
                <span className="block break-all font-mono text-[10px]">SHA-256 {audit.frameHash}</span>
              )}
            </div>
          </div>
          <div>
            <h2 className="cell-k mb-2 border-b border-card-rule pb-1">How it was inspected</h2>
            <Row k="Inference mode" v={<span className="font-mono">{audit.inferenceModeUsed}</span>} />
            {audit.modeNote && <Row k="Mode note" v={audit.modeNote} />}
            {audit.attempts.map((a, i) => (
              <Row
                key={i}
                k={a.stage === "primary" ? "Model call" : "Cloud second opinion"}
                v={
                  <span className="font-mono text-[11px]">
                    {a.modeRequested} · ran {a.inferenceSource ?? "nowhere"}
                    {a.cloudModel ? ` (${a.cloudModel})` : ""} · {a.latencyMs} ms
                    {a.fallbackNote ? ` · ${a.fallbackNote}` : ""}
                    {a.error ? ` · ${a.error}` : ""}
                  </span>
                }
              />
            ))}
            <Row k="Torque spec" v={`${policy.torqueToleranceFtLbs} ft-lbs (${policy.source.replace(/_/g, " ")})`} />
            <Row k="Min. vision confidence" v={policy.minVisionConfidence} />
            <Row k="ITAR lock" v={policy.strictItarPrivacyLock ? "ON (all on device)" : "off"} />
            <Row k="Redacted before AI" v={`${audit.scrub.redactedCount} identifier(s): ${audit.scrub.typesFound.join(", ") || "none"}`} />
          </div>
        </section>

        <section className="mt-6 px-4">
          <h2 className="cell-k mb-2 border-b border-card-rule pb-1">Fasteners</h2>
          <table className="w-full border-collapse text-[11.5px]">
            <thead>
              <tr className="border-b border-card-ink text-left">
                <th className="py-1 pr-2">Code</th>
                <th className="py-1 pr-2">Result</th>
                <th className="py-1 pr-2">Camera saw</th>
                <th className="py-1 pr-2">Confidence</th>
                <th className="py-1 pr-2">Checklist</th>
                <th className="py-1 pr-2">Torque log</th>
                <th className="py-1">Action</th>
              </tr>
            </thead>
            <tbody>
              {audit.fused.map((f) => (
                <tr key={f.code} className={`border-b border-card-rule/70 align-top ${f.recordMismatch ? "bg-bad-card/10" : ""}`}>
                  <td className="py-1 pr-2 font-mono font-bold whitespace-nowrap">{f.code}</td>
                  <td className="py-1 pr-2">
                    {f.state.replace(/_/g, " ")}
                    {f.recordMismatch && <div className="font-bold text-bad-card">RECORD MISMATCH</div>}
                  </td>
                  <td className="py-1 pr-2">{f.visionObservation || <span className="text-card-dim">not seen</span>}</td>
                  <td className="py-1 pr-2 font-mono">
                    {f.visionConfidence !== null ? `${Math.round(f.visionConfidence * 100)}%` : "—"}
                  </td>
                  <td className="py-1 pr-2">{f.checklistSignedOff ? "signed off" : "open"}</td>
                  <td className="py-1 pr-2 font-mono whitespace-nowrap">{f.torqueReadout}</td>
                  <td className="py-1">{f.actionRequired}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        {cortex && cortex.parentAuditId === audit.id && (
          <section className="mt-6 px-4">
            <h2 className="cell-k mb-2 border-b border-card-rule pb-1">Cloud cortex</h2>
            <Row k="Verdict" v={cortex.verdict.replace(/_/g, " ")} />
            <Row k="Ran" v={`${cortex.inferenceSource ?? "no model"} · ${cortex.latencyMs} ms · ${cortex.headline}`} />
            {cortex.analysisText && <Row k="Model analysis (advisory)" v={cortex.analysisText} />}
            {cortex.toolCalls.length > 0 && (
              <Row
                k="Tool calls"
                v={cortex.toolCalls.map((t) => `${t.name}${t.accepted ? "" : " (refused)"}`).join(", ")}
              />
            )}
            {cortex.grounding && cortex.grounding.citations.length > 0 && (
              <Row
                k="Sources (Google Search)"
                v={
                  <ul className="list-disc pl-4">
                    {cortex.grounding.citations.map((c) => (
                      <li key={c.uri} className="break-all">
                        {c.title} — {c.uri}
                      </li>
                    ))}
                  </ul>
                }
              />
            )}
          </section>
        )}

        {cortex && cortex.remediationSteps.length > 0 && cortex.parentAuditId === audit.id && (
          <section className="mt-6 px-4">
            <h2 className="cell-k mb-2 border-b border-card-rule pb-1">Rework steps</h2>
            <ol className="list-decimal pl-5 text-[12px]">
              {cortex.remediationSteps.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ol>
          </section>
        )}

        {(evidence.defect || evidence.release) && (
          <section className="mt-6 break-inside-avoid px-4">
            <h2 className="cell-k mb-2 border-b border-card-rule pb-1">Before / after evidence</h2>
            <div className="grid grid-cols-2 gap-4">
              {[evidence.defect, evidence.release].map((e, i) => (
                <figure key={i} className="text-[11px]">
                  <figcaption className="mb-1 font-semibold">
                    {i === 0 ? "Defect found" : "At release"}
                    {e ? ` — ${e.at}` : ""}
                  </figcaption>
                  {e ? (
                    <>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={e.image} alt={i === 0 ? "Frame when the defect was found" : "Frame at release"} className="w-full border border-card-rule" />
                      <div className="mt-0.5">{e.label}</div>
                      {e.frameHash && <div className="break-all font-mono text-[9.5px] text-card-dim">SHA-256 {e.frameHash}</div>}
                    </>
                  ) : (
                    <div className="border border-dashed border-card-rule p-6 text-card-dim">
                      {i === 0 ? "No defect was recorded in this session." : "Not released yet."}
                    </div>
                  )}
                </figure>
              ))}
            </div>
          </section>
        )}

        <section className="mx-4 mt-6 break-inside-avoid border border-card-rule p-3 text-[12px]">
          <div className="cell-k mb-2">Record integrity</div>
          {chain ? (
            chain.ok ? (
              <div>
                <span className="font-semibold text-ok-card">Chain verified:</span> {chain.count} record(s) in this
                session, each linked to the previous one by SHA-256. Head{" "}
                <span className="break-all font-mono text-[10px]">{chain.headHash}</span>
              </div>
            ) : (
              <div className="font-semibold text-bad-card">
                CHAIN BROKEN at record {chain.brokenAtSeq}: {chain.reason}
              </div>
            )
          ) : (
            <div className="text-card-dim">No records written yet.</div>
          )}
        </section>

        <section className="mx-4 mt-6 grid break-inside-avoid grid-cols-2 gap-6 border-t border-card-ink pt-4">
          <div>
            <div className="cell-k mb-2">
              Release signatures ({signatures.length}/{props.requiredSignatures})
            </div>
            {signatures.length === 0 && (
              <div className="text-[12px] font-semibold text-bad-card">NOT SIGNED — not released</div>
            )}
            {signatures.map((s, i) => (
              <div key={`${s.name}-${s.signedAt}`} className="mt-3 flex items-start gap-4 text-[12px]">
                <InspectorStamp
                  label={i === 0 ? "INSP" : "RII"}
                  initials={initialsOf(s.name)}
                  date={new Date(s.signedAt).toLocaleDateString(undefined, { day: "2-digit", month: "short" }).toUpperCase()}
                  className="shrink-0"
                />
                <div className="min-w-0">
                <div className="text-[10px] uppercase text-card-dim">
                  {i === 0 ? "Inspector" : "Independent inspector"}
                </div>
                <div className="text-base font-semibold">{s.name}</div>
                <div>
                  {s.provider}
                  {s.uid ? ` · uid ${s.uid}` : ""}
                </div>
                <div>Signed {new Date(s.signedAt).toLocaleString()}</div>
                {s.frameHash && <div className="break-all font-mono text-[9.5px] text-card-dim">Viewed frame SHA-256 {s.frameHash}</div>}
                </div>
              </div>
            ))}
            {props.stage === "AWAITING_INDEPENDENT_SIGNATURE" && (
              <div className="mt-1 text-[12px] font-semibold text-bad-card">
                Awaiting independent second inspector — not released
              </div>
            )}
            {props.stage === "RELEASED" && <div className="mt-1 text-[12px] font-bold text-ok-card">RELEASED</div>}
          </div>
          <div className="text-[10.5px] text-card-dim">
            Hackathon prototype, not yet certified for use on aircraft. Part numbers, torque values and directive references are illustrative and are not
            maintenance data. AI findings are advisory; the release decision comes from deterministic rules and the
            signing inspector.
          </div>
        </section>
      </article>
    </div>
    </Portal>
  );
}
