"use client";

import { Tag, type TagTone } from "@/components/ui/Primitives";
import { InferenceSource, type CortexAirworthinessReport } from "@/lib/firebase-ai";
import { SearchEntryPoint } from "./SearchEntryPoint";

const VERDICT: Record<CortexAirworthinessReport["verdict"], { tone: TagTone; label: string }> = {
  GROUND_STOP_MANDATORY: { tone: "bad", label: "Ground stop" },
  REWORK_REQUIRED: { tone: "warn", label: "Rework" },
  VISUAL_REINSPECTION_REQUIRED: { tone: "void", label: "Re-inspect" },
  RELEASE_PERMITTED: { tone: "ok", label: "Release permitted" },
};

export function CortexPanel(props: {
  report: CortexAirworthinessReport | null;
  isRunning: boolean;
  canRun: boolean;
  onRun: () => void;
  enableSearchGrounding: boolean;
  onToggleGrounding: () => void;
}) {
  const { report } = props;
  return (
    <section className="frame p-5 lg:p-6" aria-label="Cloud cortex">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="fig-cap">
            <span>
              <b>Stage 2</b> · Cloud cortex
            </span>
          </div>
          <h2 className="display mt-2 text-[26px]">Wakes only on a defect or a doubt.</h2>
          <p className="mt-1 max-w-2xl text-[13.5px] text-dim">
            Function calling and Google Search grounding in the cloud. <code className="font-mono text-[12px] text-chromate">PREFER_IN_CLOUD</code>{" "}
            falls back to the on-device model when the bay loses signal. A model can lock the interlock; it can never unlock it.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <label className="flex cursor-pointer items-center gap-2 font-mono text-[11px] text-dim">
            <input type="checkbox" checked={props.enableSearchGrounding} onChange={props.onToggleGrounding} className="accent-[rgb(var(--chromate-rgb))]" />
            Search grounding
          </label>
          <button onClick={props.onRun} disabled={!props.canRun || props.isRunning} className="btn btn-sm disabled:opacity-40">
            {props.isRunning ? "Running…" : "Ask the cortex now"}
          </button>
        </div>
      </div>

      {!report && !props.isRunning && (
        <p className="mt-5 border-t border-rule pt-4 text-[13px] text-faint">Not woken: nothing has crossed the escalation threshold.</p>
      )}
      {props.isRunning && <p className="mt-5 border-t border-rule pt-4 font-mono text-[12px] text-chromate">Grounding the directive and running tool calls…</p>}

      {report && (
        <div className="mt-5 grid gap-6 border-t border-rule pt-5 lg:grid-cols-[1.1fr_1fr]">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-3">
              <Tag tone={VERDICT[report.verdict].tone}>{VERDICT[report.verdict].label}</Tag>
              <span className="font-mono text-[11px] text-faint">
                {report.inferenceSource === InferenceSource.IN_CLOUD
                  ? "IN_CLOUD"
                  : report.inferenceSource === InferenceSource.ON_DEVICE
                  ? "ON_DEVICE fallback"
                  : "no model"}{" "}
                · {report.latencyMs} ms measured
              </span>
            </div>
            <p className="text-[13.5px] text-dim">{report.headline}</p>
            {report.fallbackNote && <p className="font-mono text-[11.5px] text-warn">{report.fallbackNote}</p>}
            {report.error && <p className="font-mono text-[11.5px] text-bad">Error: {report.error}</p>}
            {report.analysisText && (
              <div className="border-l-2 border-chromate pl-4">
                <div className="kicker mb-1">Model analysis · advisory</div>
                <p className="whitespace-pre-wrap text-[14px] leading-relaxed text-fg">{report.analysisText}</p>
              </div>
            )}
            {report.remediationSteps.length > 0 && (
              <div>
                <div className="kicker mb-2">Rework steps · rule-based</div>
                <ol className="space-y-1.5">
                  {report.remediationSteps.map((s, i) => (
                    <li key={s} className="grid grid-cols-[28px_1fr] text-[13.5px] text-dim">
                      <span className="font-mono text-faint">{i + 1}.</span>
                      {s}
                    </li>
                  ))}
                </ol>
              </div>
            )}
          </div>

          <div className="space-y-4">
            {report.toolCalls.length > 0 && (
              <div>
                <div className="kicker mb-2">Tool calls · requested by the model, run by the app</div>
                <ul className="divide-y divide-rule border border-rule">
                  {report.toolCalls.map((t, i) => (
                    <li key={i}>
                      <details>
                        <summary className="flex cursor-pointer items-center gap-2 px-3 py-2 font-mono text-[12px]">
                          <span className={t.accepted ? "text-fg" : "text-bad"}>{t.name}()</span>
                          <span className={`ml-auto font-mono text-[10px] uppercase tracking-[0.14em] ${t.accepted ? "text-ok" : "text-bad"}`}>
                            {t.accepted ? "ran" : "refused"}
                          </span>
                        </summary>
                        <pre className="whitespace-pre-wrap break-words px-3 pb-3 font-mono text-[10.5px] text-faint">
                          args {JSON.stringify(t.args)}
                          {"\n"}result {JSON.stringify(t.result)}
                        </pre>
                      </details>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {report.grounding && (
              <div>
                <div className="kicker mb-2 flex items-center gap-1.5">
Grounded with Google Search · {report.grounding.latencyMs} ms
                </div>
                {report.grounding.summary && <p className="text-[13px] leading-relaxed text-dim">{report.grounding.summary}</p>}
                <ul className="mt-2 space-y-1">
                  {report.grounding.citations.map((c) => (
                    <li key={c.uri}>
                      <a href={c.uri} target="_blank" rel="noreferrer" className="inline-flex max-w-full items-center gap-1.5 font-mono text-[11.5px] text-chromate hover:underline">
                        <span className="truncate">{c.title}</span>
                      </a>
                    </li>
                  ))}
                  {report.grounding.citations.length === 0 && <li className="text-[12px] text-faint">No web sources returned.</li>}
                </ul>
                {report.grounding.searchEntryPointHtml && <SearchEntryPoint html={report.grounding.searchEntryPointHtml} />}
              </div>
            )}
            {report.groundingError && <p className="font-mono text-[11px] text-warn">Search grounding · {report.groundingError}</p>}
          </div>
        </div>
      )}
    </section>
  );
}
